// =============================================================
// src/db/migrate.js — Run Migrations
// =============================================================
// LESSON: Migrations are SQL files that change your DB schema.
// Drizzle Kit generates them from schema.js.
//
// Workflow:
//   1. Edit schema.js (add/change a table)
//   2. Run: npx drizzle-kit generate  → creates a migration file
//   3. Run: node src/db/migrate.js    → applies it to your DB
//
// This file connects to Postgres and runs any pending migrations.
// =============================================================

import { migrate } from "drizzle-orm/pg-core/migrator";
import pg from "pg";
import { drizzle } from "drizzle-orm/pg-core";
import path from "path";

// LESSON: Bun reads .env natively — no dotenv.
// Bun provides import.meta.dirname natively — no fileURLToPath.
const __dirname = import.meta.dirname;

async function runMigrations() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const db = drizzle(pool);

  console.log("🔄 Running migrations...");

  try {
    await migrate(db, {
      migrationsFolder: path.resolve(__dirname, "migrations"),
    });
    console.log("✅ Migrations completed successfully!");
  } catch (err) {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  } finally {
    await pool.end(); // Close the connection when done
  }
}

runMigrations();
