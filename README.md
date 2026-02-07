# 🏗️ Fullstack Learning Lab (Bun + Express + ctx Pattern)

A **production-pattern** Express.js app running on **Bun**, built to teach you every major backend concept — all in one project, with heavy comments explaining *why* everything works the way it does.

**NEW:** This project now uses a unified `ctx` object instead of separate `(req, res)` parameters. See [MIGRATION-GUIDE.md](./MIGRATION-GUIDE.md) for conversion patterns.

---

## 📚 What You'll Master (22 Concepts)

| # | Concept | File(s) | What It Teaches |
|---|---------|---------|-----------------| 
| 1 | **helmet** | `app.js` | Security headers (XSS, clickjacking protection) |
| 2 | **morgan** | `app.js` | HTTP request logging |
| 3 | **cors** | `app.js` | Cross-origin resource sharing |
| 4 | **body parsers** | `app.js` | JSON + form data parsing |
| 5 | **cookieParser** | `app.js` | Reading cookies from requests |
| 6 | **Context Pattern** | `contextMiddleware.js` | Unified ctx object (cleaner than req/res) |
| 7 | **Custom Security** | `securityMiddleware.js` | IP blocking, size limits, suspicious headers |
| 8 | **rate-limiter** | `rateLimitMiddleware.js` | Brute-force attack prevention |
| 9 | **express-validator** | `validationMiddleware.js` | Input validation & sanitization |
| 10 | **bcrypt** | `authRoutes.js` | Password hashing with salt rounds |
| 11 | **JWT** | `jwt.js`, `authMiddleware.js` | Token signing, verification, extraction |
| 12 | **Token Rotation** | `authRoutes.js` (refresh) | Refresh token lifecycle & revocation |
| 13 | **RBAC** | `roleMiddleware.js` | Role-Based Access Control (user/admin) |
| 14 | **Drizzle ORM** | `schema.js`, all routes | Type-safe SELECT/INSERT/UPDATE/DELETE + JOINs |
| 15 | **Supabase** | `db.js` | Connecting to managed Postgres |
| 16 | **Migrations** | `migrate.js`, `drizzle.config.js` | Schema versioning |
| 17 | **Async Error Handling** | `errorHandler.js` | ctxHandler + asyncHandler wrappers |
| 18 | **Ownership Checks** | `postRoutes.js` | "Can only edit your own posts" pattern |
| 19 | **Pagination** | `postRoutes.js` (GET /) | limit/offset with total count |
| 20 | **Consistent API Responses** | `contextMiddleware.js` | ctx.success(), ctx.error() helpers |
| 21 | **Health Checks** | `healthRoutes.js` | Server + DB liveness + runtime detection |
| 22 | **Bun Runtime** | All files | Native .env loading, import.meta.dirname, bun --watch |

---

## 📁 Project Structure

```
fullstack-learn/
├── .env.example            ← Copy to .env, fill in secrets
├── .gitignore
├── package.json            ← Bun scripts (not npm)
├── drizzle.config.js       ← Drizzle Kit config (still uses dotenv for Node)
│
├── public/
│   └── index.html          ← Frontend SPA (with live terminal)
│
└── src/
    ├── app.js              ← MAIN FILE: 13-stage middleware pipeline
    │
    ├── db/
    │   ├── db.js           ← Drizzle client (pg pool)
    │   ├── schema.js       ← Tables: users, posts, refresh_tokens
    │   └── migrate.js      ← Migration runner
    │
    ├── middleware/
    │   ├── contextMiddleware.js   ← Wraps req/res into ctx
    │   ├── securityMiddleware.js  ← Custom security layer
    │   ├── authMiddleware.js      ← JWT verification → sets ctx.user
    │   ├── roleMiddleware.js      ← RBAC: checks ctx.user.role
    │   ├── rateLimitMiddleware.js ← Brute-force protection
    │   ├── validationMiddleware.js← express-validator checker
    │   └── errorHandler.js        ← ctxHandler + asyncHandler + global catcher
    │
    ├── routes/
    │   ├── authRoutes.js   ← register, login, refresh, logout, /me
    │   ├── postRoutes.js   ← CRUD for posts (with auth + ownership)
    │   ├── userRoutes.js   ← Admin user management
    │   └── healthRoutes.js ← Health check (converted to ctx pattern)
    │
    └── utils/
        ├── jwt.js          ← generateAccessToken, verifyAccessToken, etc.
        └── response.js     ← Legacy helpers (still used by old-style routes)
```

---

## 🚀 Setup & Run

### 1. Prerequisites
- **Bun** 1.0+ ([install here](https://bun.sh))
- A [Supabase](https://supabase.com) account (free tier works)

### 2. Create a Supabase Project
1. Go to https://supabase.com → Sign up → New Project
2. Go to **Settings → Database** → grab your **Connection String (URI)**
3. Go to **Settings → API** → grab your **anon key** and **service key**

### 3. Clone & Install
```bash
git clone <repo-url>
cd fullstack-learn
bun install
```

### 4. Configure Environment
```bash
cp .env.example .env
```

Edit `.env` and fill in:
- `DATABASE_URL` — your Supabase Postgres connection string
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` — generate with:
  ```bash
  bun -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```
  Run that twice — use one for ACCESS, one for REFRESH.

**Note:** Bun reads `.env` automatically — no code needed to load it.

### 5. Run Migrations (create tables in your DB)
```bash
npx drizzle-kit generate    # generates migration SQL files (runs under Node)
bun run migrate             # applies them to your database (runs under Bun)
```

**Why `npx` for generate?** `drizzle-kit` is a CLI tool that runs under Node, not Bun. That's why `drizzle.config.js` is the one file that still imports `dotenv`.

### 6. Start the Server
```bash
bun run dev    # with auto-reload (bun --watch)
# or
bun run start  # production
```

### 7. Open the App
```
http://localhost:3000
```

---

## 🔄 The ctx Pattern

This project uses a unified `ctx` object instead of separate `req` and `res` parameters.

**Old (Express default):**
```javascript
router.get("/users", async (req, res) => {
  const users = await db.select().from(usersTable);
  res.json({ success: true, data: users });
});
```

**New (ctx pattern):**
```javascript
router.get("/users", ctxHandler(async (ctx) => {
  const users = await db.select().from(usersTable);
  ctx.success(users);
}));
```

**Benefits:**
- Less boilerplate (`ctx.success(data)` vs `res.status(200).json({ success: true, data })`)
- Unified API (everything in one object)
- Built-in helpers (`ctx.badRequest()`, `ctx.unauthorized()`, etc.)

See [MIGRATION-GUIDE.md](./MIGRATION-GUIDE.md) for full conversion patterns.

---

## 🧪 API Endpoints

### Auth
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/auth/register` | ❌ | Register new user |
| POST | `/api/auth/login` | ❌ | Login (rate-limited: 5 attempts/15s) |
| POST | `/api/auth/refresh` | ❌ | Refresh tokens (token rotation) |
| POST | `/api/auth/logout` | ✅ | Revoke refresh token |
| GET | `/api/auth/me` | ✅ | Get current user |

### Posts
| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| GET | `/api/posts` | ❌ | any | List published posts (paginated) |
| GET | `/api/posts/:id` | ❌ | any | Get single post |
| POST | `/api/posts` | ✅ | any | Create post |
| PUT | `/api/posts/:id` | ✅ | owner/admin | Update post |
| DELETE | `/api/posts/:id` | ✅ | owner/admin | Delete post |
| GET | `/api/posts/admin/all` | ✅ | admin | All posts (inc. drafts) |

### Users (Admin Only)
| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| GET | `/api/users` | ✅ | admin | List all users |
| GET | `/api/users/:id` | ✅ | admin | Get single user |
| PATCH | `/api/users/:id/role` | ✅ | admin | Change user role |
| DELETE | `/api/users/:id` | ✅ | admin | Delete user (cascades to posts/tokens) |

### Health
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/health` | Server + DB health + runtime info |

---

## 🛡️ Middleware Pipeline (13 Stages)

Every request flows through these middleware **in order**:

1. **helmet** → Security headers (X-Frame-Options, CSP, etc.)
2. **morgan** → HTTP logging (`dev` format in development)
3. **cors** → Cross-origin control (allows your frontend domain)
4. **express.json()** → Parse JSON request bodies
5. **express.urlencoded()** → Parse form data
6. **cookieParser** → Parse cookies
7. **contextMiddleware** → Wrap req/res into unified `ctx` object
8. **securityMiddleware** → IP blacklist, request size limits, custom headers
9. **apiRateLimit** → 100 requests/min per IP (prevents spam)
10. **[your routes]** → authMiddleware → roleMiddleware → route handler
11. **404 catch** → Returns `{ success: false, error: "Not found" }`
12. **errorHandlerMiddleware** → Catches all unhandled errors

**Why order matters:** Security runs first, parsing second, auth inside routes. If auth ran before parsing, `req.body` would be undefined.

---

## 🧠 Key Lessons Recap

### Why does middleware order matter?
Each middleware either transforms the request or stops it. If `express.json()` runs before `helmet()`, your body is parsed but security headers aren't set yet. **Rule:** Security → Logging → Parsing → Context → Custom Security → Rate Limiting → Auth (per-route) → Handler.

### Why not store passwords in plain text?
If your database is breached, attackers get every password. **bcrypt hashes** are one-way — you can't reverse them. The **salt** ensures identical passwords produce different hashes.

### Why two tokens instead of one?
**Access tokens** are stateless — you can't revoke them until they expire. By keeping them short-lived (15 min) and using a **refresh token** (stored in DB, revocable), you get speed + security.

### What is RBAC?
**Role-Based Access Control**. Instead of checking permissions individually, you assign *roles* (`user`, `admin`) and define what each role can do. Adding a new permission means updating the role, not every user.

### What does Drizzle do that raw SQL doesn't?
Drizzle gives you **type-safe queries**. If you rename a column in your schema, TypeScript catches it at compile time — not at runtime when a query fails. It also prevents SQL injection by parameterizing queries automatically.

### Why use ctx instead of (req, res)?
**Less boilerplate** and **easier extension**. Instead of importing response helpers in every route, you get `ctx.success()`, `ctx.error()`, `ctx.badRequest()` built-in. Adding custom properties (like `ctx.db`, `ctx.logger`) is easier too.

### Why does Bun simplify things?
- **Native `.env` loading:** No `dotenv.config()` needed (except in `drizzle.config.js`, which runs under Node via `npx`)
- **import.meta.dirname:** No `fileURLToPath` workaround for `__dirname`
- **bun --watch:** No `nodemon` dependency

---

## 💡 How to Learn from This

1. **Read [STUDY-ORDER.md](./STUDY-ORDER.md)** — tells you exactly which file to read in what order
2. **Follow the comments** — every file explains *why*, not just *what*
3. **Watch the Live Terminal** (in the frontend) — shows middleware execution in real-time
4. **Try breaking things** — log in as a user, try to access `/api/users` (admin-only)
5. **Convert a route to ctx** — see [MIGRATION-GUIDE.md](./MIGRATION-GUIDE.md), practice on `postRoutes.js`

---

## 📝 Files to Study

**Start here:**
1. `STUDY-ORDER.md` — The reading order (dependency-aware)
2. `.env.example` — What secrets you need and why
3. `src/utils/response.js` — API response format (foundation)
4. `src/db/schema.js` — Database tables
5. `src/middleware/contextMiddleware.js` — The ctx pattern
6. `src/middleware/errorHandler.js` — ctxHandler + asyncHandler
7. `src/routes/healthRoutes.js` — Simplest route (ctx example)
8. `src/app.js` — The complete pipeline

**Then dive into:**
- `authRoutes.js` (token rotation, bcrypt, validation)
- `postRoutes.js` (CRUD, ownership checks, pagination)
- `userRoutes.js` (RBAC, admin safety checks)

---

*Built with Bun. Designed to maximize learning. Every line has a purpose.* 🎓
