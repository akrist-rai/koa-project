// =============================================================
// src/middleware/rateLimitMiddleware.js — Brute-Force Protection
// =============================================================
// LESSON: Without rate limiting, an attacker can spam your login
// endpoint thousands of times per second trying passwords.
//
// Rate limiting says: "You can only make X requests per Y seconds.
// After that, you're blocked for Z seconds."
//
// We use rate-limiter-flexible which supports:
//   - Per-IP limiting (blocks the attacker's IP)
//   - Different limits for different routes
//   - Custom error responses
//
// In production you'd use Redis as the store so it works across
// multiple server instances. Here we use in-memory for simplicity.
// =============================================================

import { RateLimiterMemory } from "rate-limiter-flexible";
import { errorResponse } from "../utils/response.js";

// ─────────────────────────────────────────────
// LOGIN RATE LIMITER
// ─────────────────────────────────────────────
// Allow max 5 login attempts per 15 seconds per IP.
// If exceeded, block for 60 seconds.
const loginLimiter = new RateLimiterMemory({
  points:   5,     // 5 attempts allowed
  duration: 15,    // per 15 seconds
  blockDuration: 60, // if exceeded, block for 60 seconds
});

// ─────────────────────────────────────────────
// GENERAL API RATE LIMITER
// ─────────────────────────────────────────────
// More generous — 100 requests per 60 seconds.
// Prevents someone from hammering your API.
const apiLimiter = new RateLimiterMemory({
  points:   100,
  duration: 60,
});

// ─────────────────────────────────────────────
// MIDDLEWARE FACTORY
// ─────────────────────────────────────────────
// Takes a limiter instance and returns an Express middleware.
// This is a "higher-order function" — a function that returns a function.
function createRateLimitMiddleware(limiter) {
  return async (req, res, next) => {
    try {
      // consume() uses 1 "point" for this IP. If points run out, it throws.
      await limiter.consume(req.ip);
      next(); // Still have points left — continue
    } catch (rejectedReason) {
      // Rate limit exceeded!
      const retrySecs = Math.round(rejectedReason.msBeforeNext / 1000) || 1;
      res.setHeader("Retry-After", retrySecs); // Tell client when to retry
      return errorResponse(res, 429, `Too many requests. Try again in ${retrySecs} seconds.`);
    }
  };
}

// Export pre-built middleware instances for easy use:
//   router.post("/login", loginRateLimit, loginHandler);
//   router.use(apiRateLimit);  // applies to all routes
export const loginRateLimit = createRateLimitMiddleware(loginLimiter);
export const apiRateLimit   = createRateLimitMiddleware(apiLimiter);
