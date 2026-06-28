// src/index.js
import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

import authRoutes        from './routes/auth.routes.js';
import tournamentRoutes  from './routes/tournament.routes.js';
import participantRoutes from './routes/participant.routes.js';
import assignmentRoutes  from './routes/assignment.routes.js';
import syncRoutes        from './routes/sync.routes.js';
import { startScheduler } from './services/scheduler.service.js';
import matchRoutes       from './routes/match.routes.js';

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Security Headers ──────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────
app.use(cors({
  origin:      process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// ── Body Parser ───────────────────────────────────────────────
app.use(express.json());

// ── Rate Limiting ─────────────────────────────────────────────
// General API limit
// app.use('/api', rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max:      100,
//   message:  { error: 'Too many requests, please try again later' },
// }));

// Stricter limit on login endpoint
app.use('/api/auth/login', rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      10,              // max 10 login attempts per 15 mins
  message:  { error: 'Too many login attempts, please try again later' },
}));

// ── Routes ────────────────────────────────────────────────────
app.use('/api/auth',         authRoutes);
app.use('/api/tournaments',  tournamentRoutes);
app.use('/api/participants', participantRoutes);
app.use('/api/assignments',  assignmentRoutes);
app.use('/api/sync',         syncRoutes);
app.use('/api/matches',      matchRoutes);

// ── Health Check ──────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status:  'ok',
    service: 'Tournament Bracket Challenge Platform',
    time:    new Date().toISOString(),
  });
});

// ── 404 Handler ───────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// ── Global Error Handler ──────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);

  // Start automated sync jobs
  startScheduler();
});
