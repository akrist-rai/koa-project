// =============================================================
// src/db/db.js — Database Connection
// =============================================================
// LESSON: This is the SINGLE file that creates the Drizzle
// database client. Every other file imports from HERE.
//
// Drizzle connects to Supabase's underlying Postgres using
// the standard pg (node-postgres) driver. Supabase is just
// a managed Postgres — Drizzle doesn't know or care about
// Supabase specifically. It just sees a Postgres URL.
// =============================================================

import { drizzle } from "drizzle-orm/pg-core";
import pg from "pg";

// LESSON: No dotenv import needed. Bun reads .env automatically.

// --- pg Pool ---
// A "pool" keeps multiple connections open so your app doesn't
// create a new DB connection on every single query (expensive!).
// min: keep at least 2 connections open
// max: never open more than 10 at once
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  min: 2,
  max: 10,
});

// --- Drizzle Client ---
// drizzle() wraps your pg pool and gives you a typed query builder.
// You'll use `db` everywhere to run queries.
const db = drizzle(pool);

export default db;
