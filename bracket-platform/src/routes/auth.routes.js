// src/routes/auth.routes.js
import { Router } from 'express';
import {
  loginAdmin,
  createAdmin,
  getAdminProfile,
  deactivateAdmin,
} from '../services/auth.service.js';
import {
  requireAuth,
  requireSuperAdmin,
} from '../middleware/auth.middleware.js';

const router = Router();

// ── POST /api/auth/login ───────────────────────────────────────
// Public — exchange credentials for JWT
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const result = await loginAdmin({ username, password });

    res.json({
      message: 'Login successful',
      token:   result.token,
      admin:   result.admin,
    });
  } catch (err) {
    // Use same message for both "not found" and "wrong password"
    // to prevent username enumeration
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────
// Protected — get current admin profile from token
router.get('/me', requireAuth, async (req, res) => {
  try {
    const admin = await getAdminProfile(req.admin.id);
    res.json({ admin });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// ── POST /api/auth/admins ─────────────────────────────────────
// Super admin only — create a new admin
router.post('/admins', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email and password are required' });
    }

    if (role === 'super_admin') {
      return res.status(403).json({ error: 'Cannot create super admins via API' });
    }

    const admin = await createAdmin(
      { username, email, password, role },
      req.admin.id
    );

    res.status(201).json({ message: 'Admin created successfully', admin });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── DELETE /api/auth/admins/:id ───────────────────────────────
// Super admin only — deactivate an admin
router.delete('/admins/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    if (req.params.id === req.admin.id) {
      return res.status(400).json({ error: 'Cannot deactivate your own account' });
    }

    await deactivateAdmin(req.params.id);
    res.json({ message: 'Admin deactivated successfully' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── GET /api/auth/admins ───────────────────────────────────────
// Super admin only — list all admins
router.get('/admins', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const { getAllAdmins } = await import('../services/auth.service.js');
    const admins = await getAllAdmins();
    res.json({ admins });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
