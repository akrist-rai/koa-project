// =============================================================
// src/middleware/contextMiddleware.js — Context Wrapper
// =============================================================
// LESSON: Express uses (req, res, next). Some frameworks like Koa
// use a unified "context" object: ctx = { request, response, ... }.
// This middleware bridges the two worlds — it wraps req/res into ctx
// so route handlers can use a cleaner API.
//
// WHY: Reduces boilerplate. Instead of passing req and res separately,
// you get one object with everything. Also makes it easier to add
// custom properties (like ctx.user, ctx.db) in one place.
//
// Usage in route handlers:
//   Old: (req, res) => { res.json({ data: req.user }) }
//   New: (ctx) => { ctx.json({ data: ctx.user }) }
// =============================================================

export default function contextMiddleware(req, res, next) {
  // Create the context object
  const ctx = {
    // ─── Original Express objects (for compatibility) ───
    req,
    res,
    
    // ─── Request shortcuts ───
    request: req,
    method: req.method,
    url: req.url,
    path: req.path,
    query: req.query,
    params: req.params,
    headers: req.headers,
    body: req.body,
    cookies: req.cookies,
    ip: req.ip,
    
    // ─── Response shortcuts ───
    response: res,
    
    // ─── Helper methods (Koa-style) ───
    // Send JSON response
    json: (data, statusCode = 200) => {
      res.status(statusCode).json(data);
    },
    
    // Send standardized success response
    success: (data, message = "Success", statusCode = 200) => {
      res.status(statusCode).json({
        success: true,
        message,
        data,
      });
    },
    
    // Send standardized error response
    error: (message, statusCode = 500) => {
      res.status(statusCode).json({
        success: false,
        error: message,
        code: statusCode,
      });
    },
    
    // Common error shortcuts
    badRequest: (msg) => {
      res.status(400).json({ success: false, error: msg || "Bad request", code: 400 });
    },
    
    unauthorized: (msg) => {
      res.status(401).json({ success: false, error: msg || "Unauthorized", code: 401 });
    },
    
    forbidden: (msg) => {
      res.status(403).json({ success: false, error: msg || "Forbidden", code: 403 });
    },
    
    notFound: (msg) => {
      res.status(404).json({ success: false, error: msg || "Not found", code: 404 });
    },
    
    // Set status code
    status: (code) => {
      res.status(code);
      return ctx; // chainable
    },
    
    // Redirect
    redirect: (url, statusCode = 302) => {
      res.redirect(statusCode, url);
    },
  };
  
  // Attach ctx to req so other middleware can access it
  req.ctx = ctx;
  
  next();
}
