// =============================================================
// src/middleware/validationMiddleware.js — Input Validation
// =============================================================
// LESSON: NEVER trust what the user sends. Always validate
// input BEFORE it touches your database or business logic.
//
// express-validator gives you a chain of checks:
//   body("email").isEmail().normalizeEmail()
//   → Check that the "email" field in req.body is a valid email,
//     then normalize it (lowercase, trim whitespace).
//
// validationResult(req) collects all errors from the chains.
// If there are errors → return 400 with details.
//
// This pattern keeps validation logic OUT of your route handlers,
// making routes clean and focused.
// =============================================================

import { validationResult } from "express-validator";
import { badRequest } from "../utils/response.js";

// ─────────────────────────────────────────────
// VALIDATION RESULT CHECKER
// ─────────────────────────────────────────────
// Put this AFTER your validation chains in the route.
// It collects all validation errors and returns them as one response.
//
// Usage:
//   router.post("/register",
//     [body("email").isEmail(), body("name").notEmpty()],  // validation chains
//     checkValidation,                                      // this middleware
//     registerHandler                                       // your route handler
//   );
export function checkValidation(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    // Format errors into a readable array
    const errorDetails = errors.array().map(err => ({
      field:   err.path,    // which field failed (e.g., "email")
      message: err.msg,     // what went wrong (e.g., "Must be a valid email")
    }));

    return badRequest(res, {
      message: "Validation failed",
      errors:  errorDetails,
    });
  }

  // All validations passed — continue to the route handler
  next();
}
