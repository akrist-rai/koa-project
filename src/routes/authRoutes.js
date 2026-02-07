// =============================================================
// src/routes/authRoutes.js — Authentication Routes
// =============================================================
// LESSON: This file handles the full auth lifecycle:
//   POST /auth/register  → Create account (hash password, store user)
//   POST /auth/login     → Verify credentials, issue tokens
//   POST /auth/refresh   → Swap old refresh token for new tokens
//   POST /auth/logout    → Revoke refresh token
//   GET  /auth/me        → Get current user info (protected)
//
// KEY SECURITY CONCEPTS:
//   - Passwords are HASHED with bcrypt before storage
//   - We NEVER return passwords in responses
//   - Refresh tokens are stored in DB so they can be revoked
//   - Token rotation: each refresh deletes the old refresh token
// =============================================================

import { Router } from "express";
import { body } from "express-validator";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";

import db from "../db/db.js";
import { users, refreshTokens } from "../db/schema.js";
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from "../utils/jwt.js";
import { successResponse, createdResponse, badRequest, unauthorized, serverError } from "../utils/response.js";
import { checkValidation } from "../middleware/validationMiddleware.js";
import { loginRateLimit } from "../middleware/rateLimitMiddleware.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();

// ─────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────
// Validation chains run first, then checkValidation, then the handler.
router.post("/register", [
  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("Must be a valid email"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters"),
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required"),
], checkValidation, asyncHandler(async (req, res) => {
  const { email, password, name } = req.body;

  // 1. Check if email already exists
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  if (existing.length > 0) {
    return badRequest(res, "Email already registered");
  }

  // 2. Hash the password
  // LESSON: bcrypt.hash() adds a random "salt" to each hash.
  // Same password → different hash each time. This prevents
  // attackers from using "rainbow tables" (pre-computed hashes).
  // The number (10) is the "salt rounds" — higher = slower but safer.
  const hashedPassword = await bcrypt.hash(password, 10);

  // 3. Insert user into database
  const [newUser] = await db
    .insert(users)
    .values({
      email,
      password: hashedPassword,  // NEVER store plaintext!
      name,
      role: "user",              // default role
    })
    .returning({ id: users.id, email: users.email, name: users.name, role: users.role });

  // 4. Generate tokens
  const accessToken  = generateAccessToken(newUser.id, newUser.role);
  const refreshToken = generateRefreshToken(newUser.id);

  // 5. Store refresh token in DB (so we can revoke it on logout)
  await db.insert(refreshTokens).values({
    userId:   newUser.id,
    token:     refreshToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
  });

  // 6. Send response (NEVER include password!)
  return createdResponse(res, {
    user:         { id: newUser.id, email: newUser.email, name: newUser.name, role: newUser.role },
    accessToken,
    refreshToken,
  });
}));

// ─────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────
// loginRateLimit runs first to prevent brute-force attacks.
router.post("/login", loginRateLimit, [
  body("email").isEmail().normalizeEmail().withMessage("Must be a valid email"),
  body("password").notEmpty().withMessage("Password is required"),
], checkValidation, asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // 1. Find user by email
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email));

  if (!user) {
    // LESSON: Return the SAME error message for "email not found"
    // and "wrong password". Otherwise an attacker can enumerate
    // which emails exist in your system.
    return unauthorized(res, "Invalid email or password");
  }

  // 2. Compare the provided password with the stored hash
  // bcrypt.compare() hashes the input and checks if it matches
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    return unauthorized(res, "Invalid email or password");
  }

  // 3. Generate tokens
  const accessToken  = generateAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken(user.id);

  // 4. Store refresh token
  await db.insert(refreshTokens).values({
    userId:   user.id,
    token:     refreshToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return successResponse(res, {
    user:         { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken,
    refreshToken,
  });
}));

// ─────────────────────────────────────────────
// REFRESH TOKEN
// ─────────────────────────────────────────────
// LESSON: TOKEN ROTATION.
// When the access token expires, the client sends the refresh token here.
// We verify it exists in the DB (not revoked), verify the JWT signature,
// then DELETE the old refresh token and issue a brand new pair.
// This way, if a refresh token is stolen, it's only usable once.
router.post("/refresh", asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return badRequest(res, "Refresh token required");
  }

  // 1. Verify the refresh token's JWT signature and expiry
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    return unauthorized(res, "Invalid or expired refresh token");
  }

  // 2. Check if this refresh token exists in the DB (hasn't been revoked)
  const [storedToken] = await db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.token, refreshToken));

  if (!storedToken) {
    // Token was already used or revoked — possible token theft!
    return unauthorized(res, "Refresh token revoked");
  }

  // 3. Get the user's current role (it might have changed)
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, decoded.userId));

  if (!user) {
    return unauthorized(res, "User not found");
  }

  // 4. DELETE the old refresh token (rotation!)
  await db
    .delete(refreshTokens)
    .where(eq(refreshTokens.token, refreshToken));

  // 5. Issue new tokens
  const newAccessToken  = generateAccessToken(user.id, user.role);
  const newRefreshToken = generateRefreshToken(user.id);

  // 6. Store the new refresh token
  await db.insert(refreshTokens).values({
    userId:   user.id,
    token:     newRefreshToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return successResponse(res, {
    accessToken:  newAccessToken,
    refreshToken: newRefreshToken,
  });
}));

// ─────────────────────────────────────────────
// LOGOUT
// ─────────────────────────────────────────────
// Revokes the refresh token by deleting it from the DB.
// The access token will expire naturally (15 min).
router.post("/logout", authMiddleware, asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (refreshToken) {
    // Delete the refresh token from the DB — it can't be used again
    await db
      .delete(refreshTokens)
      .where(eq(refreshTokens.token, refreshToken));
  }

  return successResponse(res, null, "Logged out successfully");
}));

// ─────────────────────────────────────────────
// GET CURRENT USER (protected)
// ─────────────────────────────────────────────
router.get("/me", authMiddleware, asyncHandler(async (req, res) => {
  // req.user was set by authMiddleware: { userId, role }
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, req.user.userId));

  if (!user) {
    return unauthorized(res, "User not found");
  }

  return successResponse(res, user);
}));

export default router;
