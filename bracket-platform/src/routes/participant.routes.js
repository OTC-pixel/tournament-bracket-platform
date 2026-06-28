// src/routes/participant.routes.js
import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.middleware.js';
import {
  registerParticipant,
  getAllParticipants,
  getParticipant,
  approveParticipant,
  updateParticipantPhoto,
  getPendingCount,
  rejectParticipant,
  deleteParticipant,
} from '../services/participant.service.js';

const router = Router();

// ── POST /api/participants ─────────────────────────────────────
// Public — participant self-registers
router.post('/', async (req, res) => {
  try {
    const { username, photo_url, preferred_team_id, preferred_team_name } = req.body;

    if (!username || username.trim().length < 2) {
      return res.status(400).json({ error: 'Username must be at least 2 characters' });
    }
    if (username.trim().length > 50) {
      return res.status(400).json({ error: 'Username must be 50 characters or less' });
    }

    const participant = await registerParticipant({
      username:            username.trim(),
      photo_url,
      preferred_team_id,
      preferred_team_name,
    });

    res.status(201).json({
      message:     'Registration successful. Awaiting admin approval.',
      participant,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── GET /api/participants ──────────────────────────────────────
// Admin — list all participants, optionally filter by status
router.get('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.query; // ?status=pending or ?status=approved
    const participants = await getAllParticipants({ status });
    res.json({ participants });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/participants/pending-count ────────────────────────
// Admin — quick badge count for dashboard
router.get('/pending-count', requireAuth, requireAdmin, async (req, res) => {
  try {
    const count = await getPendingCount();
    res.json({ pending: count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/participants/:id ──────────────────────────────────
// Public — view participant profile + their team
router.get('/:id', async (req, res) => {
  try {
    const participant = await getParticipant(req.params.id);
    res.json({ participant });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// ── PATCH /api/participants/:id/approve ───────────────────────
// Admin only — approve a pending participant
router.patch('/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  try {
    const participant = await approveParticipant(req.params.id, req.admin.id);
    res.json({
      message: `${participant.username} has been approved`,
      participant,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── PATCH /api/participants/:id/photo ─────────────────────────
// Public — update profile photo URL
// In production: upload photo to Supabase Storage first,
// then send the returned public URL here
router.patch('/:id/photo', async (req, res) => {
  try {
    const { photo_url } = req.body;

    if (!photo_url) {
      return res.status(400).json({ error: 'photo_url is required' });
    }

    const participant = await updateParticipantPhoto(req.params.id, photo_url);
    res.json({ message: 'Photo updated', participant });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── PATCH /api/participants/:id/reject ────────────────────────
router.patch('/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  try {
    const participant = await rejectParticipant(req.params.id, req.admin.id);
    res.json({ message: `${participant.username} has been rejected`, participant });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ── DELETE /api/participants/:id ──────────────────────────────
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await deleteParticipant(req.params.id);
    res.json({ message: 'Participant deleted' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
