import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.middleware.js';
import {
  assignTeam,
  getTournamentAssignments,
  getTeamsWithOwners,
  getUnassignedParticipants,
  removeAssignment,
} from '../services/assignment.service.js';

const router = Router();

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { tournament_id, team_id, user_id } = req.body;
    if (!tournament_id || !team_id || !user_id) {
      return res.status(400).json({ error: 'tournament_id, team_id and user_id are required' });
    }
    const assignment = await assignTeam({ tournament_id, team_id, user_id }, req.admin.id);
    res.status(201).json({ message: 'Team assigned successfully', assignment });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:tournament_id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const assignments = await getTournamentAssignments(req.params.tournament_id);
    res.json({ assignments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:tournament_id/teams-with-owners', requireAuth, requireAdmin, async (req, res) => {
  try {
    const teams = await getTeamsWithOwners(req.params.tournament_id);
    res.json({ teams });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:tournament_id/unassigned-participants', requireAuth, requireAdmin, async (req, res) => {
  try {
    const participants = await getUnassignedParticipants(req.params.tournament_id);
    res.json({ unassigned_count: participants.length, participants });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await removeAssignment(req.params.id);
    res.json({ message: 'Assignment removed' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;