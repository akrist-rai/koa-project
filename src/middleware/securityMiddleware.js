// =============================================================
// src/middleware/securityMiddleware.js — Custom Security Layer
// =============================================================
// LESSON: helmet() gives you basic HTTP security headers.
// This middleware adds ADDITIONAL security checks on top:
//   - Request size limits (prevent DoS via huge payloads)
//   - Suspicious header detection
//   - IP blacklisting support
//   - Custom security headers
//
// This runs AFTER helmet but BEFORE route handlers.
// =============================================================

const BLOCKED_IPS = new Set([
  // Add IPs to block here, e.g.:
  // "192.168.1.100",
]);

const MAX_REQUEST_SIZE = 10 * 1024 * 1024; // 10MB

export default function securityMiddleware(req, res, next) {
  // ─────────────────────────────────────────────
  // 1. IP BLACKLIST CHECK
  // ─────────────────────────────────────────────
  if (BLOCKED_IPS.has(req.ip)) {
    return res.status(403).json({
      success: false,
      error: "Access denied",
      code: 403,
    });
  }
  
  // ─────────────────────────────────────────────
  // 2. REQUEST SIZE LIMIT
  // ─────────────────────────────────────────────
  // LESSON: Express middleware already parsed the body via express.json(),
  // but we can check Content-Length header before parsing to reject
  // huge requests early. This is a defense-in-depth measure.
  const contentLength = parseInt(req.headers["content-length"] || "0", 10);
  if (contentLength > MAX_REQUEST_SIZE) {
    return res.status(413).json({
      success: false,
      error: "Request payload too large",
      code: 413,
    });
  }
  
  // ─────────────────────────────────────────────
  // 3. SUSPICIOUS HEADERS CHECK
  // ─────────────────────────────────────────────
  // LESSON: Some attack vectors send unusual headers.
  // For example, headers with null bytes, extremely long values, etc.
  const suspiciousHeaders = [
    "x-forwarded-for",  // Check if it's spoofed
    "x-real-ip",
  ];
  
  for (const header of suspiciousHeaders) {
    const value = req.headers[header];
    if (value && (value.includes("\x00") || value.length > 255)) {
      console.warn(`⚠️  Suspicious header detected: ${header} from ${req.ip}`);
      // In production, you might want to block this request entirely
      // return res.status(400).json({ success: false, error: "Invalid headers" });
    }
  }
  
  // ─────────────────────────────────────────────
  // 4. CUSTOM SECURITY HEADERS
  // ─────────────────────────────────────────────
  // LESSON: helmet() sets most security headers, but you can add more.
  // These are defense-in-depth — not all browsers support them, but it helps.
  
  // Permissions-Policy: control what browser features are allowed
  res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  
  // Referrer-Policy: control how much referrer info is sent
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  
  // X-Permitted-Cross-Domain-Policies: restrict Adobe Flash/PDF cross-domain requests
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  
  // ─────────────────────────────────────────────
  // 5. LOG SECURITY EVENTS (optional)
  // ─────────────────────────────────────────────
  // In production, log security-relevant events to a SIEM or log aggregator
  if (process.env.NODE_ENV === "production") {
    // Example: log all admin route access
    if (req.path.startsWith("/api/users") || req.path.startsWith("/api/admin")) {
      console.log(`[SECURITY] ${req.method} ${req.path} from ${req.ip} at ${new Date().toISOString()}`);
    }
  }
  
  next();
}
