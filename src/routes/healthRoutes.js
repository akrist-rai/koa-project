// =============================================================
// src/routes/healthRoutes.js — Server Health Check
// =============================================================
// LESSON: Health check endpoints let you (and monitoring tools
// like Heroku, AWS, Kubernetes) know if your server is alive
// and functioning. They typically check:
//   - Is the server responding?
//   - Can it reach the database?
//   - How long has it been running (uptime)?
//
// This file now uses the ctx pattern instead of (req, res).
// =============================================================

import { Router } from "express";
import db from "../db/db.js";
import { ctxHandler } from "../middleware/errorHandler.js";

const router  = Router();
const startedAt = new Date(); // Track when the server started

// ─────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────
// LESSON: ctxHandler wraps the function so it receives ctx instead of (req, res).
router.get("/", ctxHandler(async (ctx) => {
  try {
    // Test DB connectivity with a simple query
    const dbAlive = await db.execute("SELECT 1");

    const now = new Date();
    const uptimeMs = now - startedAt;

    // Format uptime into hours:minutes:seconds
    const hours   = Math.floor(uptimeMs / 3600000);
    const minutes = Math.floor((uptimeMs % 3600000) / 60000);
    const seconds = Math.floor((uptimeMs % 60000) / 1000);

    // ctx.success() is a helper method added by contextMiddleware
    ctx.success({
      status:    "healthy",
      timestamp: now.toISOString(),
      uptime:    `${hours}h ${minutes}m ${seconds}s`,
      database:  dbAlive ? "connected" : "disconnected",
      runtime:   {
        // process.versions.bun exists when running under Bun, undefined under Node.
        // This is how you detect which runtime you're actually on.
        bun:     process.versions.bun || null,
        node:    process.version,
        env:     process.env.NODE_ENV || "development",
        pid:     process.pid,
      },
    });

  } catch (err) {
    // Server is alive but DB is down
    ctx.status(503).json({
      success:   false,
      status:    "unhealthy",
      database:  "disconnected",
      error:     "Database connection failed",
    });
  }
}));

export default router;
