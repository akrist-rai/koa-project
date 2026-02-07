// =============================================================
// src/routes/postRoutes.js — Posts CRUD Routes
// =============================================================
// LESSON: Full CRUD (Create, Read, Update, Delete) with:
//   - Drizzle ORM queries (select, insert, update, delete)
//   - Auth protection (only logged-in users)
//   - Role-based access (only admins can delete any post)
//   - Ownership checks (users can only edit their own posts)
//   - Input validation
//   - Pagination (limit + offset)
//
// Drizzle ORM patterns you'll see:
//   db.select().from(posts)                        → SELECT * FROM posts
//   db.select().from(posts).where(eq(posts.id, 1)) → SELECT * WHERE id = 1
//   db.insert(posts).values({...}).returning()     → INSERT ... RETURNING *
//   db.update(posts).set({...}).where(...)         → UPDATE ... SET ... WHERE ...
//   db.delete(posts).where(...)                    → DELETE ... WHERE ...
// =============================================================

import { Router } from "express";
import { body, query } from "express-validator";
import { eq, and, desc, sql } from "drizzle-orm";

import db from "../db/db.js";
import { posts, users } from "../db/schema.js";
import { successResponse, createdResponse, badRequest, notFound, forbidden } from "../utils/response.js";
import { checkValidation } from "../middleware/validationMiddleware.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();

// ─────────────────────────────────────────────
// GET ALL POSTS (public, with pagination)
// ─────────────────────────────────────────────
// LESSON: Pagination prevents sending thousands of rows at once.
// limit = how many to return, offset = how many to skip.
//   Page 1: limit=10, offset=0  (rows 1-10)
//   Page 2: limit=10, offset=10 (rows 11-20)
router.get("/", [
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be 1-50"),
  query("offset").optional().isInt({ min: 0 }).withMessage("Offset must be >= 0"),
], checkValidation, asyncHandler(async (req, res) => {
  const limit  = parseInt(req.query.limit)  || 10;
  const offset = parseInt(req.query.offset) || 0;

  // Get posts with author info (JOIN)
  // LESSON: .leftJoin() is how you combine data from two tables.
  // Here we join users so each post includes the author's name.
  const allPosts = await db
    .select({
      id:        posts.id,
      title:     posts.title,
      content:   posts.content,
      published: posts.published,
      createdAt: posts.createdAt,
      author:    users.name,          // from the joined users table
      authorId:  posts.userId,
    })
    .from(posts)
    .leftJoin(users, eq(posts.userId, users.id))
    .where(eq(posts.published, true))  // only published posts for public
    .orderBy(desc(posts.createdAt))    // newest first
    .limit(limit)
    .offset(offset);

  // Get total count for pagination info
  const [countResult] = await db
    .select({ count: sql`count(*)::int` })
    .from(posts)
    .where(eq(posts.published, true));

  return successResponse(res, {
    posts: allPosts,
    pagination: {
      total:   countResult.count,
      limit,
      offset,
      hasMore: offset + limit < countResult.count,
    },
  });
}));

// ─────────────────────────────────────────────
// GET SINGLE POST
// ─────────────────────────────────────────────
router.get("/:id", asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [post] = await db
    .select({
      id:        posts.id,
      title:     posts.title,
      content:   posts.content,
      published: posts.published,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
      author:    users.name,
      authorId:  posts.userId,
    })
    .from(posts)
    .leftJoin(users, eq(posts.userId, users.id))
    .where(eq(posts.id, parseInt(id)));

  if (!post) {
    return notFound(res, "Post not found");
  }

  return successResponse(res, post);
}));

// ─────────────────────────────────────────────
// CREATE POST (protected — logged in users only)
// ─────────────────────────────────────────────
router.post("/", authMiddleware, [
  body("title").trim().notEmpty().isLength({ max: 200 }).withMessage("Title is required (max 200 chars)"),
  body("content").trim().notEmpty().withMessage("Content is required"),
  body("published").optional().isBoolean().withMessage("Published must be true or false"),
], checkValidation, asyncHandler(async (req, res) => {
  const { title, content, published } = req.body;

  const [newPost] = await db
    .insert(posts)
    .values({
      title,
      content,
      published: published || false,
      userId:   req.user.userId,     // from authMiddleware
    })
    .returning();

  return createdResponse(res, newPost);
}));

// ─────────────────────────────────────────────
// UPDATE POST (owner or admin)
// ─────────────────────────────────────────────
// LESSON: Ownership check. Users can only edit THEIR posts.
// Admins can edit any post. This is a common pattern.
router.put("/:id", authMiddleware, [
  body("title").optional().trim().notEmpty().isLength({ max: 200 }),
  body("content").optional().trim().notEmpty(),
  body("published").optional().isBoolean(),
], checkValidation, asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Find the post
  const [post] = await db.select().from(posts).where(eq(posts.id, parseInt(id)));

  if (!post) {
    return notFound(res, "Post not found");
  }

  // Ownership check: must be the author OR an admin
  if (post.userId !== req.user.userId && req.user.role !== "admin") {
    return forbidden(res, "You can only edit your own posts");
  }

  // Build the update object — only include fields that were sent
  const updates = {};
  if (req.body.title     !== undefined) updates.title     = req.body.title;
  if (req.body.content   !== undefined) updates.content   = req.body.content;
  if (req.body.published !== undefined) updates.published = req.body.published;
  updates.updatedAt = new Date();

  const [updated] = await db
    .update(posts)
    .set(updates)
    .where(eq(posts.id, parseInt(id)))
    .returning();

  return successResponse(res, updated, "Post updated");
}));

// ─────────────────────────────────────────────
// DELETE POST (owner or admin)
// ─────────────────────────────────────────────
router.delete("/:id", authMiddleware, asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [post] = await db.select().from(posts).where(eq(posts.id, parseInt(id)));

  if (!post) {
    return notFound(res, "Post not found");
  }

  // Ownership check
  if (post.userId !== req.user.userId && req.user.role !== "admin") {
    return forbidden(res, "You can only delete your own posts");
  }

  await db.delete(posts).where(eq(posts.id, parseInt(id)));

  return successResponse(res, null, "Post deleted");
}));

// ─────────────────────────────────────────────
// ADMIN: GET ALL POSTS (including drafts)
// ─────────────────────────────────────────────
// LESSON: authMiddleware + roleMiddleware chained together.
// Only admins can see unpublished posts.
router.get("/admin/all", authMiddleware, roleMiddleware("admin"), asyncHandler(async (req, res) => {
  const allPosts = await db
    .select({
      id:        posts.id,
      title:     posts.title,
      content:   posts.content,
      published: posts.published,
      createdAt: posts.createdAt,
      author:    users.name,
      authorId:  posts.userId,
    })
    .from(posts)
    .leftJoin(users, eq(posts.userId, users.id))
    .orderBy(desc(posts.createdAt));

  return successResponse(res, allPosts);
}));

export default router;
