// src/services/scheduler.service.js
// Controls when sync jobs run using node-cron
import cron from 'node-cron';
import { syncFixtures } from './fixture-sync.service.js';
import { syncResults }  from './result-sync.service.js';

// Track whether a sync is already running (prevent overlap)
let fixtureRunning = false;
let resultRunning  = false;

// ── Fixture Sync ──────────────────────────────────────────────
// Runs every 5 minutes
// Pulls kickoff times, schedule updates, new fixtures
const FIXTURE_SCHEDULE = '*/5 * * * *';

// ── Result Sync ───────────────────────────────────────────────
// Runs every 2 minutes — faster during live matches
// Pulls latest scores and match status
const RESULT_SCHEDULE = '*/2 * * * *';

// ── Start all scheduled jobs ──────────────────────────────────
export function startScheduler() {
  console.log('[Scheduler] Starting sync jobs...');

  // Fixture sync — every 5 minutes
  cron.schedule(FIXTURE_SCHEDULE, async () => {
    if (fixtureRunning) {
      console.log('[FixtureSync] Skipped — previous run still in progress');
      return;
    }
    fixtureRunning = true;
    try {
      await syncFixtures();
    } catch (err) {
      console.error('[FixtureSync] Unhandled error:', err.message);
    } finally {
      fixtureRunning = false;
    }
  });

  // Result sync — every 2 minutes
  cron.schedule(RESULT_SCHEDULE, async () => {
    if (resultRunning) {
      console.log('[ResultSync] Skipped — previous run still in progress');
      return;
    }
    resultRunning = true;
    try {
      await syncResults();
    } catch (err) {
      console.error('[ResultSync] Unhandled error:', err.message);
    } finally {
      resultRunning = false;
    }
  });

  console.log('[Scheduler] ✅ Fixture sync: every 5 minutes');
  console.log('[Scheduler] ✅ Result sync:  every 2 minutes');
}

// ── Manual trigger (for admin API or testing) ─────────────────
export async function triggerFixtureSync() {
  if (fixtureRunning) throw new Error('Fixture sync already running');
  fixtureRunning = true;
  try {
    await syncFixtures();
  } finally {
    fixtureRunning = false;
  }
}

export async function triggerResultSync() {
  if (resultRunning) throw new Error('Result sync already running');
  resultRunning = true;
  try {
    await syncResults();
  } finally {
    resultRunning = false;
  }
}
