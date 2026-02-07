// =============================================================
// src/db/schema.js — Database Schema (Table Definitions)
// =============================================================
// LESSON: This is where you DEFINE your tables using Drizzle's
// schema builder. Think of it as a blueprint. Drizzle Kit reads
// this file and generates SQL migration files automatically.
//
// Key concepts here:
//   - pgTable()        → creates a table definition
//   - serial("id")     → auto-incrementing integer primary key
//   - text()           → TEXT column
//   - varchar(n)       → VARCHAR(n) column
//   - timestamp()      → TIMESTAMP column
//   - references()     → FOREIGN KEY — links two tables
//   - primaryKey()     → composite or single primary key
//   - notNull()        → column cannot be NULL
//   - defaultNow()     → auto-sets to current timestamp
//   - unique()         → no two rows can have the same value
// =============================================================

import { pgTable, serial, text, varchar, timestamp, references, primaryKey, boolean } from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────
// USERS TABLE
// ─────────────────────────────────────────────
// Stores registered users.
// role: 'user' | 'admin' — used for Role-Based Access Control (RBAC)
// password: stored as a bcrypt HASH, never plaintext!
export const users = pgTable("users", {
  id:        serial("id").primaryKey(),                          // auto-increment PK
  email:     text("email").notNull().unique(),                   // unique email
  password:  text("password").notNull(),                         // bcrypt hash
  name:      varchar("name", { length: 100 }).notNull(),
  role:      varchar("role", { length: 20 }).notNull().default("user"), // 'user' or 'admin'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─────────────────────────────────────────────
// POSTS TABLE
// ─────────────────────────────────────────────
// Stores blog posts. Each post belongs to ONE user.
// references(users.id) → FOREIGN KEY. If you delete the user,
// the post is automatically deleted too (CASCADE).
export const posts = pgTable("posts", {
  id:        serial("id").primaryKey(),
  title:     varchar("title", { length: 200 }).notNull(),
  content:   text("content").notNull(),
  published: boolean("published").notNull().default(false),     // draft vs published
  userId:   serial("user_id").references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─────────────────────────────────────────────
// REFRESH TOKENS TABLE
// ─────────────────────────────────────────────
// LESSON: JWT access tokens expire quickly (15 min).
// Refresh tokens live longer (7 days) and are stored in the DB
// so we can REVOKE them (logout). This is called "token rotation".
// When a refresh token is used, we DELETE the old one and issue a new one.
export const refreshTokens = pgTable("refresh_tokens", {
  id:        serial("id").primaryKey(),
  userId:   serial("user_id").references(() => users.id, { onDelete: "cascade" }),
  token:     text("token").notNull().unique(),                  // the actual JWT refresh token string
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
