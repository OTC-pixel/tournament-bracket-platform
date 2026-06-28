// src/middleware/auth.middleware.js
import jwt from 'jsonwebtoken';

// ── Verify JWT ────────────────────────────────────────────────
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded; // { id, username, role }
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired, please log in again' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// ── Require Super Admin ───────────────────────────────────────
export function requireSuperAdmin(req, res, next) {
  if (!req.admin || req.admin.role !== 'super_admin') {
    return res.status(403).json({ error: 'Super admin access required' });
  }
  next();
}

// ── Require Admin or Super Admin ──────────────────────────────
export function requireAdmin(req, res, next) {
  if (!req.admin || !['admin', 'super_admin'].includes(req.admin.role)) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}
