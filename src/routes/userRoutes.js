// =============================================================
// src/routes/userRoutes.js — User Management (Admin)
// =============================================================
// LESSON: Admin-only routes for managing users.
// Every route here requires: authMiddleware → roleMiddleware("admin")
//
// Also teaches:
//   - Excluding sensitive fields from responses (passwords)
//   - Updating roles at runtime
//   - Drizzle's ne() (not equal), asc/desc ordering
// =============================================================

import { Router } from "express";
import { body, param } from "express-validator";
import { eq, ne } from "drizzle-orm";

import db from "../db/db.js";
import { users } from "../db/schema.js";
import { successResponse, badRequest, notFound } from "../utils/response.js";
import { checkValidation } from "../middleware/validationMiddleware.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();

// ─────────────────────────────────────────────
// GET ALL USERS (admin only)
// ─────────────────────────────────────────────
router.get("/", authMiddleware, roleMiddleware("admin"), asyncHandler(async (req, res) => {
  // Select specific columns — NEVER select password!
  const allUsers = await db
    .select({
      id:        users.id,
      email:     users.email,
      name:      users.name,
      role:      users.role,
      createdAt: users.createdAt,
    })
    .from(users);

  return successResponse(res, allUsers);
}));

// ─────────────────────────────────────────────
// GET SINGLE USER (admin only)
// ─────────────────────────────────────────────
router.get("/:id", authMiddleware, roleMiddleware("admin"), [
  param("id").isInt().withMessage("ID must be an integer"),
], checkValidation, asyncHandler(async (req, res) => {
  const [user] = await db
    .select({
      id:        users.id,
      email:     users.email,
      name:      users.name,
      role:      users.role,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, parseInt(req.params.id)));

  if (!user) {
    return notFound(res, "User not found");
  }

  return successResponse(res, user);
}));

// ─────────────────────────────────────────────
// UPDATE USER ROLE (admin only)
// ─────────────────────────────────────────────
// LESSON: Role updates are sensitive. Only admins can do this.
// Also prevents an admin from demoting themselves (safety check).
router.patch("/:id/role", authMiddleware, roleMiddleware("admin"), [
  param("id").isInt().withMessage("ID must be an integer"),
  body("role").isIn(["user", "admin"]).withMessage("Role must be 'user' or 'admin'"),
], checkValidation, asyncHandler(async (req, res) => {
  const userId = parseInt(req.params.id);

  // Safety: don't let admin change their own role (prevents lockout)
  if (userId === req.user.userId) {
    return badRequest(res, "You cannot change your own role");
  }

  const [user] = await db.select().from(users).where(eq(users.id, userId));

  if (!user) {
    return notFound(res, "User not found");
  }

  const [updated] = await db
    .update(users)
    .set({
      role: req.body.role,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({ id: users.id, email: users.email, name: users.name, role: users.role });

  return successResponse(res, updated, `Role updated to '${req.body.role}'`);
}));

// ─────────────────────────────────────────────
// DELETE USER (admin only)
// ─────────────────────────────────────────────
// CASCADE: Deleting a user also deletes their posts and refresh tokens
// (because of onDelete: "cascade" in the schema).
router.delete("/:id", authMiddleware, roleMiddleware("admin"), [
  param("id").isInt().withMessage("ID must be an integer"),
], checkValidation, asyncHandler(async (req, res) => {
  const userId = parseInt(req.params.id);

  // Don't allow deleting yourself
  if (userId === req.user.userId) {
    return badRequest(res, "You cannot delete your own account");
  }

  const [user] = await db.select().from(users).where(eq(users.id, userId));

  if (!user) {
    return notFound(res, "User not found");
  }

  await db.delete(users).where(eq(users.id, userId));

  return successResponse(res, null, "User deleted");
}));

export default router;
