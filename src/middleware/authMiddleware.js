// =============================================================
// src/middleware/authMiddleware.js — JWT Authentication
// =============================================================
// LESSON: This middleware runs BEFORE your route handlers on
// protected routes. It:
//   1. Extracts the JWT from the request
//   2. Verifies it hasn't been tampered with or expired
//   3. Attaches the decoded user info to req.user
//   4. Calls next() so the route handler runs
//
// If anything fails → returns 401 Unauthorized immediately.
//
// Usage in routes:
//   router.get("/dashboard", authMiddleware, (req, res) => {
//     console.log(req.user); // { userId: 1, role: "admin" }
//   });
// =============================================================

import { extractToken, verifyAccessToken } from "../utils/jwt.js";
import { unauthorized } from "../utils/response.js";

export default function authMiddleware(req, res, next) {
  try {
    // Step 1: Pull the token out of the Authorization header or cookie
    const token = extractToken(req);

    if (!token) {
      // No token found at all — user isn't trying to authenticate
      return unauthorized(res, "No token provided. Please log in.");
    }

    // Step 2: Verify the token. This throws if it's bad or expired.
    const decoded = verifyAccessToken(token);
    // decoded = { userId: 1, role: "admin", iat: 1234, exp: 5678 }

    // Step 3: Attach to the request so downstream middleware/routes can use it
    // Now any route after this can do: req.user.userId, req.user.role
    req.user = decoded;

    // Step 4: Continue to the next middleware or route handler
    next();

  } catch (err) {
    // Token was invalid, expired, or malformed
    return unauthorized(res, err.message);
  }
}
