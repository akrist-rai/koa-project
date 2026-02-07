// =============================================================
// drizzle.config.js
// =============================================================
// LESSON: Drizzle Kit uses this file to know WHERE your schema
// lives and WHERE to output migrations. It reads DATABASE_URL
// from .env to connect to your actual Postgres database.
//
// WHY dotenv is still here: this file is NOT run by Bun.
// It is loaded by `npx drizzle-kit generate` — which is Node.
// Every other file in the project dropped dotenv because Bun
// reads .env natively. This is the one exception.
// =============================================================

import { defineConfig } from "drizzle-kit";
import dotenv from "dotenv";
dotenv.config();

export default defineConfig({
  schema: "./src/db/schema.js",        // Where your tables are defined
  out: "./src/db/migrations",           // Where migration files go
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,      // Pulled from .env
  },
});
