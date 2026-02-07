// =============================================================
// src/middleware/roleMiddleware.js — Role-Based Access Control
// =============================================================
// LESSON: Authentication (WHO are you?) and Authorization (WHAT
// can you do?) are two different things!
//
//   - authMiddleware  → "Are you logged in?" (Authentication)
//   - roleMiddleware  → "Are you ALLOWED to do this?" (Authorization)
//
// This middleware checks if req.user.role (set by authMiddleware)
// matches one of the allowed roles for a route.
//
// IMPORTANT: roleMiddleware must ALWAYS come AFTER authMiddleware
// because it depends on req.user being set.
//
// Usage:
//   router.delete("/posts/:id",
//     authMiddleware,            // First: verify token
//     roleMiddleware("admin"),   // Then: check role
//     deletePostHandler          // Finally: run the handler
//   );
// =============================================================

import { forbidden } from "../utils/response.js";

// Returns a middleware function that checks if the user has one of the allowed roles.
// ...allowedRoles uses rest parameters so you can pass multiple: roleMiddleware("admin", "moderator")
export default function roleMiddleware(...allowedRoles) {
  return (req, res, next) => {
    // req.user is set by authMiddleware (must run first!)
    const userRole = req.user?.role;

    if (!userRole) {
      // This shouldn't happen if authMiddleware ran first, but just in case:
      return forbidden(res, "No role found. Authentication required.");
    }

    // Check if the user's role is in the list of allowed roles
    if (!allowedRoles.includes(userRole)) {
      return forbidden(res, `Access denied. Required role: ${allowedRoles.join(" or ")}. Your role: ${userRole}`);
    }

    // Role check passed — continue
    next();
  };
}
