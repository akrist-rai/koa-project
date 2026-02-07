// =============================================================
// src/utils/response.js — Standardized API Responses
// =============================================================
// LESSON: Every API should return responses in a CONSISTENT
// format. This makes the frontend simpler, debugging easier,
// and your API predictable.
//
// Pattern:
//   Success: { success: true,  data: {...},  message: "..." }
//   Error:   { success: false, error: "...", code: 400 }
// =============================================================

// ─── SUCCESS (200 OK) ────────────────────────────────────────
export function successResponse(res, data, message = "Success", statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

// ─── CREATED (201) ───────────────────────────────────────────
export function createdResponse(res, data, message = "Created successfully") {
  return successResponse(res, data, message, 201);
}

// ─── ERROR RESPONSE ──────────────────────────────────────────
// LESSON: Never expose internal error details (stack traces)
// to the client in production. Only show safe messages.
export function errorResponse(res, statusCode, message) {
  return res.status(statusCode).json({
    success: false,
    error: message,
    code: statusCode,
  });
}

// Common error shortcuts:
export const badRequest   = (res, msg) => errorResponse(res, 400, msg || "Bad request");
export const unauthorized = (res, msg) => errorResponse(res, 401, msg || "Unauthorized");
export const forbidden    = (res, msg) => errorResponse(res, 403, msg || "Forbidden");
export const notFound     = (res, msg) => errorResponse(res, 404, msg || "Not found");
export const serverError  = (res, msg) => errorResponse(res, 500, msg || "Internal server error");
