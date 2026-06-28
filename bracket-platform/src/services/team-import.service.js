// src/services/team-import.service.js
// Fetches teams from the configured external API source

const FOOTBALL_DATA_BASE = 'https://api.football-data.org/v4';
const WORLDCUP2026_BASE  = 'https://worldcup2026api.com/api'; // rezarahiminia API

// ── Main entry point ──────────────────────────────────────────
export async function importTeamsFromAPI(tournament) {
  switch (tournament.data_source) {
    case 'football-data':
      return fetchFromFootballData(tournament.external_id);
    case 'worldcup2026':
      return fetchFromWorldCup2026();
    case 'manual':
      return []; // admin enters teams manually
    default:
      throw new Error(`Unknown data source: ${tournament.data_source}`);
  }
}

// ── football-data.org ─────────────────────────────────────────
// Covers: UCL, FA Cup, Copa del Rey, EURO, AFCON, Copa America
async function fetchFromFootballData(competitionCode) {
  if (!process.env.FOOTBALL_DATA_API_KEY) {
    throw new Error('FOOTBALL_DATA_API_KEY not set in environment');
  }

  const res = await fetch(
    `${FOOTBALL_DATA_BASE}/competitions/${competitionCode}/teams`,
    {
      headers: {
        'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY,
      },
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`football-data.org error: ${err.message || res.statusText}`);
  }

  const json = await res.json();

  // Normalize to our team shape
  return json.teams.map(t => ({
    external_id: String(t.id),
    name:        t.name,
    short_code:  t.tla || t.shortName || null,
    logo_url:    t.crest || null,
  }));
}

// ── worldcup2026 (rezarahiminia) ──────────────────────────────
// Covers: FIFA World Cup 2026 — no API key needed
async function fetchFromWorldCup2026() {
  const res = await fetch(`${WORLDCUP2026_BASE}/teams`);

  if (!res.ok) {
    throw new Error(`worldcup2026 API error: ${res.statusText}`);
  }

  const json = await res.json();
  const teams = json.data || json.teams || json;

  return teams.map(t => ({
    external_id: String(t.id),
    name:        t.name_en || t.name,
    short_code:  t.abbreviation || t.code || null,
    logo_url:    t.flag_url || t.logo_url || null,
  }));
}

// ── football-data.org competition codes ──────────────────────
// Reference for admin when configuring external_id:
// CL  → UEFA Champions League
// EL  → UEFA Europa League
// FAC → FA Cup
// CDR → Copa del Rey
// EC  → UEFA European Championship
// WC  → FIFA World Cup
// CLI → Copa Libertadores
export const COMPETITION_CODES = {
  'UEFA Champions League':        'CL',
  'UEFA Europa League':           'EL',
  'FA Cup':                       'FAC',
  'Copa del Rey':                 'CDR',
  'UEFA European Championship':   'EC',
  'FIFA World Cup':               'WC',
  'Copa Libertadores':            'CLI',
};
