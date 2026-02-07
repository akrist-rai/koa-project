// =============================================================
// src/utils/jwt.js — JWT Token Utilities
// =============================================================
// LESSON: JSON Web Tokens (JWT) are self-contained tokens that
// prove who a user is — WITHOUT hitting the database every time.
//
// A JWT has 3 parts (separated by dots):
//   header.payload.signature
//   eyJhbGci.eyJ1c2VyIjoiamluIn0.abc123
//
//   - Header:    { alg: "HS256", typ: "JWT" }
//   - Payload:   { userId: 1, role: "admin", exp: ... }  ← YOUR DATA
//   - Signature: HMAC(header + payload, SECRET)  ← proves it's real
//
// KEY CONCEPTS:
//   - ACCESS TOKEN:  Short-lived (15 min). Sent with every API request.
//                    If stolen, attacker only has 15 min.
//   - REFRESH TOKEN: Long-lived (7 days). Stored in DB so it can be
//                    revoked. Used ONLY to get a new access token.
//   - TOKEN ROTATION: Each time refresh is used, old refresh token
//                     is deleted and a new one is issued.
// =============================================================

import jwt from "jsonwebtoken";

// LESSON: No dotenv needed. Bun populates process.env from .env automatically.

const ACCESS_SECRET  = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRY  = process.env.JWT_ACCESS_EXPIRES_IN  || "15m";
const REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRES_IN || "7d";

// ─────────────────────────────────────────────
// GENERATE ACCESS TOKEN
// ─────────────────────────────────────────────
// Signs a token with the user's id and role.
// The token expires after ACCESS_EXPIRY (default 15 min).
export function generateAccessToken(userId, role) {
  return jwt.sign(
    { userId, role },          // payload — what's inside the token
    ACCESS_SECRET,              // secret — used to sign (and later verify)
    { expiresIn: ACCESS_EXPIRY } // options
  );
}

// ─────────────────────────────────────────────
// GENERATE REFRESH TOKEN
// ─────────────────────────────────────────────
// Longer-lived. We store this in the DB so we can revoke it on logout.
export function generateRefreshToken(userId) {
  return jwt.sign(
    { userId },                 // only userId — no role (refresh tokens are simpler)
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRY }
  );
}

// ─────────────────────────────────────────────
// VERIFY ACCESS TOKEN
// ─────────────────────────────────────────────
// Returns the decoded payload if valid, throws if expired/tampered.
// This is what your authMiddleware calls on every protected request.
export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, ACCESS_SECRET);
    // Returns: { userId: 1, role: "admin", iat: ..., exp: ... }
  } catch (err) {
    // Possible errors: TokenExpiredError, JsonWebTokenError
    throw new Error(err.name === "TokenExpiredError"
      ? "Access token expired"
      : "Invalid access token"
    );
  }
}

// ─────────────────────────────────────────────
// VERIFY REFRESH TOKEN
// ─────────────────────────────────────────────
export function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, REFRESH_SECRET);
  } catch (err) {
    throw new Error(err.name === "TokenExpiredError"
      ? "Refresh token expired"
      : "Invalid refresh token"
    );
  }
}

// ─────────────────────────────────────────────
// PARSE TOKEN FROM REQUEST
// ─────────────────────────────────────────────
// Tokens can arrive in two ways:
//   1. Authorization header: "Bearer eyJ..."
//   2. Cookie: req.cookies.accessToken
// This function checks both.
export function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.split(" ")[1]; // Remove "Bearer " prefix
  }
  // Fallback to cookie
  return req.cookies?.accessToken || null;
}
