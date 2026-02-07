// =============================================================
// src/middleware/errorHandler.js — Global Error Handling
// =============================================================
// LESSON: Every Express app needs a "catch-all" error handler.
// If ANY route or middleware throws an error and nobody catches it,
// it bubbles up here.
//
// THREE things this file teaches:
//
// 1. asyncHandler — A wrapper for async route handlers.
//    Without it, if an async function throws, Express DOESN'T catch it
//    and your server crashes silently. asyncHandler fixes that.
//
// 2. ctxHandler — A wrapper that gives route handlers a unified "ctx" object
//    instead of separate (req, res) parameters. Makes code cleaner.
//
// 3. errorHandlerMiddleware — The global error handler.
//    Express knows this is an error handler because it has FOUR
//    parameters: (err, req, res, next). Always keep it LAST.
// =============================================================

import { serverError } from "../utils/response.js";

// ─────────────────────────────────────────────
// ASYNC HANDLER WRAPPER
// ─────────────────────────────────────────────
// LESSON: Express doesn't handle rejected promises from async
// route handlers automatically (in Express 4.x).
//
// BAD (crashes if db query fails):
//   router.get("/users", async (req, res) => {
//     const users = await db.select().from(users); // throws!
//   });
//
// GOOD (errors go to errorHandlerMiddleware):
//   router.get("/users", asyncHandler(async (req, res) => {
//     const users = await db.select().from(users);
//   }));
//
// asyncHandler catches the error and passes it to next(err).
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
  // If fn() throws or returns a rejected promise, .catch(next) sends the error
  // to Express's error handling chain → which ends at errorHandlerMiddleware.
};

// ─────────────────────────────────────────────
// CONTEXT HANDLER WRAPPER
// ─────────────────────────────────────────────
// LESSON: This wrapper converts Express's (req, res, next) signature
// into a cleaner (ctx, next) signature. ctx is built by contextMiddleware.
//
// Usage:
//   router.get("/users", ctxHandler(async (ctx) => {
//     ctx.success(await db.select().from(users));
//   }));
//
// This is cleaner than: router.get("/users", async (req, res) => { ... })
// because ctx bundles request + response + helper methods in one object.
export const ctxHandler = (fn) => async (req, res, next) => {
  try {
    // ctx was attached to req by contextMiddleware
    await fn(req.ctx, next);
  } catch (err) {
    next(err); // Pass errors to errorHandlerMiddleware
  }
};

// ─────────────────────────────────────────────
// GLOBAL ERROR HANDLER MIDDLEWARE
// ─────────────────────────────────────────────
// MUST have exactly 4 parameters for Express to recognize it as an error handler.
// MUST be registered LAST (after all routes) in app.js.
export function errorHandlerMiddleware(err, req, res, next) {
  // Log the full error on the server (for debugging)
  console.error("🔴 Unhandled Error:", err);

  // Determine the status code
  const statusCode = err.statusCode || err.status || 500;

  // In production, don't send internal error details to the client
  const message = process.env.NODE_ENV === "production"
    ? "Something went wrong"
    : err.message || "Internal server error";

  // Send the standardized error response
  return serverError(res, message);
}
