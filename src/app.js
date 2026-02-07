// =============================================================
// src/app.js — THE MAIN APP FILE
// =============================================================
// LESSON: This is where EVERYTHING comes together.
// The ORDER of middleware here is critical. Think of it as
// a pipeline — every request flows through top to bottom.
//
// Request Pipeline (13 middleware in order):
//   1. helmet           → Security headers
//   2. morgan           → HTTP logging
//   3. cors             → Cross-origin control
//   4. express.json()   → Parse JSON bodies
//   5. express.urlencoded() → Parse form bodies
//   6. cookieParser     → Parse cookies
//   7. contextMiddleware → Wrap req/res into ctx
//   8. securityMiddleware → IP blocking, size limits
//   9. apiRateLimit     → Brute-force protection
//   10. [routes]        → Your actual route handlers
//   11. 404 catch       → Unknown routes
//   12. errorHandler    → Global error catcher
//
// Each middleware either:
//   - Modifies the request/response (helmet adds headers, contextMiddleware adds ctx)
//   - Logs something (morgan)
//   - Stops the request (rate limiter blocks, auth rejects)
//   - Passes to the next middleware (calls next())
// =============================================================

import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";

// Import our custom middleware
import contextMiddleware from "./middleware/contextMiddleware.js";
import securityMiddleware from "./middleware/securityMiddleware.js";
import { apiRateLimit } from "./middleware/rateLimitMiddleware.js";
import { errorHandlerMiddleware } from "./middleware/errorHandler.js";
import { notFound } from "./utils/response.js";

// Import routes
import authRoutes   from "./routes/authRoutes.js";
import postRoutes   from "./routes/postRoutes.js";
import userRoutes   from "./routes/userRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";

// ─────────────────────────────────────────────
// SETUP
// ─────────────────────────────────────────────
// LESSON: Bun reads .env automatically — no dotenv import needed.
// Bun also provides import.meta.dirname natively — no fileURLToPath hack.

const app  = express();
const PORT = process.env.PORT || 3000;

// import.meta.dirname → the directory of THIS file (src/)
// In Node you'd need: path.dirname(fileURLToPath(import.meta.url))
const __dirname = import.meta.dirname;

// ═══════════════════════════════════════════════
// MIDDLEWARE PIPELINE (ORDER MATTERS!)
// ═══════════════════════════════════════════════

// 1. HELMET — Security headers (always first)
//    Sets: X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security, etc.
app.use(helmet());

// 2. MORGAN — HTTP request logging
//    'dev' format: colored, concise. 'combined' format: full Apache-style logs.
//    LESSON: In production, you might log to a file or a service (Datadog, etc.)
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

// 3. CORS — Cross-Origin Resource Sharing
//    LESSON: In production, set origin to your frontend's actual domain.
//    credentials: true is required when sending cookies cross-origin.
app.use(cors({
  origin:      process.env.NODE_ENV === "production" ? process.env.FRONTEND_URL : "*",
  credentials: true,
  methods:     ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// 4. BODY PARSERS — Parse incoming request bodies
//    express.json()      → parses application/json
//    express.urlencoded()→ parses application/x-www-form-urlencoded (HTML forms)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5. COOKIE PARSER — Parse cookies from request headers
app.use(cookieParser());

// 6. CONTEXT WRAPPER — Wrap req/res into a unified ctx object
//    LESSON: This gives route handlers a cleaner API.
//    Instead of (req, res), handlers use (ctx) where ctx contains
//    everything: ctx.body, ctx.query, ctx.json(), ctx.success(), etc.
app.use(contextMiddleware);

// 7. CUSTOM SECURITY MIDDLEWARE — Additional security checks
//    LESSON: helmet() gives basic headers. This adds:
//      - IP blacklisting
//      - Request size limits
//      - Suspicious header detection
//      - Custom security headers (Permissions-Policy, Referrer-Policy)
app.use(securityMiddleware);

// 8. RATE LIMITER — Protect all API routes from spam
//    LESSON: Apply globally, but you can also apply specific limiters
//    to individual routes (like loginRateLimit on the login route).
app.use("/api", apiRateLimit);

// ═══════════════════════════════════════════════
// STATIC FILES
// ═══════════════════════════════════════════════
// Serve the frontend from the /public folder
app.use(express.static(path.join(__dirname, "..", "public")));

// ═══════════════════════════════════════════════
// API ROUTES
// ═══════════════════════════════════════════════
// LESSON: Route mounting. Each router handles its own sub-paths.
//   /api/auth/*    → authRoutes   (register, login, refresh, logout, me)
//   /api/posts/*   → postRoutes   (CRUD for blog posts)
//   /api/users/*   → userRoutes   (admin user management)
//   /api/health    → healthRoutes (server health check)
app.use("/api/auth",   authRoutes);
app.use("/api/posts",  postRoutes);
app.use("/api/users",  userRoutes);
app.use("/api/health", healthRoutes);

// ═══════════════════════════════════════════════
// SPA FALLBACK — Serve index.html for any unmatched route
// ═══════════════════════════════════════════════
// This lets the frontend router handle 404s for page routes
// while still letting /api/* routes 404 properly.
app.get("*", (req, res) => {
  if (!req.path.startsWith("/api")) {
    res.sendFile(path.join(__dirname, "..", "public", "index.html"));
  } else {
    // Unknown API route
    return notFound(res, `Route ${req.method} ${req.path} not found`);
  }
});

// ═══════════════════════════════════════════════
// ERROR HANDLER (MUST BE LAST!)
// ═══════════════════════════════════════════════
// LESSON: Express identifies this as an error handler because it
// has EXACTLY 4 parameters: (err, req, res, next).
// Any error thrown or passed to next(err) ends up here.
app.use(errorHandlerMiddleware);

// ═══════════════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║          🚀  FULLSTACK LEARNING APP                  ║
╠══════════════════════════════════════════════════════╣
║                                                      ║
║   Runtime:  Bun ${(process.versions.bun || "?").padEnd(38)}║
║   Server:   http://localhost:${PORT}                    ║
║   Health:   http://localhost:${PORT}/api/health         ║
║                                                      ║
║   📚 What's running:                                 ║
║     ✓ Helmet           — Security headers            ║
║     ✓ Morgan           — HTTP logging                ║
║     ✓ CORS             — Cross-origin control        ║
║     ✓ Body Parsers     — JSON + URL encoded          ║
║     ✓ Cookie Parser    — Cookie reading              ║
║     ✓ Context Wrapper  — ctx object for handlers     ║
║     ✓ Security Layer   — IP blocking, size limits    ║
║     ✓ Rate Limiter     — Brute-force protection      ║
║     ✓ JWT Auth         — Token authentication        ║
║     ✓ RBAC             — Role-based access control   ║
║     ✓ Drizzle ORM      — Type-safe database queries  ║
║     ✓ Validation       — Input sanitization          ║
║     ✓ Error Handler    — Global error catching       ║
║                                                      ║
║   💡 Open the browser and use the interactive UI!    ║
╚══════════════════════════════════════════════════════╝
  `);
});

export default app;
