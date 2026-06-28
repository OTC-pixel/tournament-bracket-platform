export function generateBracketHTML(bracket, tournament) {
  if (!bracket) {
    return `<div class="loading-state">Loading bracket...</div>`;
  }
  if (Object.keys(bracket).length === 0) {
    return `<div class="empty-state">No bracket data available</div>`;
  }
  if (!tournament) {
    console.warn('Tournament data is missing');
  }

  const STAGE_ORDER = ['ROUND_OF_64','ROUND_OF_32','ROUND_OF_16','QUARTER_FINALS','SEMI_FINALS','FINAL'];
  const rounds   = STAGE_ORDER.filter(s => bracket[s]);
  const nonFinal = rounds.filter(r => r !== 'FINAL');
  const hasFinal = !!bracket['FINAL'];
  const displayRounds = nonFinal;
  const leftRounds    = displayRounds;
  const rightRounds   = [...displayRounds].reverse();

  const LABELS = {
    ROUND_OF_64:    'Round of 64',
    ROUND_OF_32:    'Round of 32',
    ROUND_OF_16:    'Round of 16',
    QUARTER_FINALS: 'Quarter-Finals',
    SEMI_FINALS:    'Semi-Finals',
    FINAL:          'Grand Final',
  };

  /* ── Collect all teams for highlight dropdown ── */
  const allTeams = new Set();
  rounds.forEach(stage => {
    bracket[stage]?.forEach(slot => {
      if (slot.home_team?.name) allTeams.add(slot.home_team.name);
      if (slot.away_team?.name) allTeams.add(slot.away_team.name);
    });
  });
  const teamOptions = [...allTeams].sort()
    .map(t => `<option value="${escHtml(t)}">${escHtml(t)}</option>`).join('');

  /* ── Build connector data ── */
  const slotConnections  = [];
  const stageConnections = [];

  rounds.forEach(stage => {
    const slots     = bracket[stage] || [];
    const half      = Math.ceil(slots.length / 2);
    const leftSlots = slots.slice(0, half);
    const rightSlots = slots.slice(half);

    leftSlots.forEach((slot, i) => {
      if (i % 2 === 0 && leftSlots[i + 1]) {
        slotConnections.push({
          a: slot.id, b: leftSlots[i + 1].id,
          next: slot.next_slot_id, side: 'left', stage,
          hasWinner: !!(slot.winner || leftSlots[i + 1].winner),
        });
      }
    });
    rightSlots.forEach((slot, i) => {
      if (i % 2 === 0 && rightSlots[i + 1]) {
        slotConnections.push({
          a: slot.id, b: rightSlots[i + 1].id,
          next: slot.next_slot_id, side: 'right', stage,
          hasWinner: !!(slot.winner || rightSlots[i + 1].winner),
        });
      }
    });
  });

  const semiFinalSlots = bracket['SEMI_FINALS'] || [];
  const finalSlot      = bracket['FINAL']?.[0];

  if (semiFinalSlots.length > 0 && finalSlot) {
    const half           = Math.ceil(semiFinalSlots.length / 2);
    const leftSemiFinal  = semiFinalSlots.slice(0, half);
    const rightSemiFinal = semiFinalSlots.slice(half);

    if (leftSemiFinal.length > 0 && leftSemiFinal[0]?.next_slot_id === finalSlot.id) {
      stageConnections.push({ from: leftSemiFinal[0].id, to: finalSlot.id, side: 'left',  hasWinner: !!leftSemiFinal[0].winner });
    }
    if (rightSemiFinal.length > 0 && rightSemiFinal[0]?.next_slot_id === finalSlot.id) {
      stageConnections.push({ from: rightSemiFinal[0].id, to: finalSlot.id, side: 'right', hasWinner: !!rightSemiFinal[0].winner });
    }
  }

  /* ── Fixed sizes — always readable; mobile uses horizontal scroll ── */
  const CARD_H       = 54;
  const BASE_GAP     = 8;
  const COL_W        = 155;
  const FINAL_W      = 215;
  const PADDING      = 8;
  const FINAL_PAD    = 24;
  const TROPHY_SIZE  = 100;

  function spacingForRound(roundIndex) {
    const unit = (CARD_H + BASE_GAP) * Math.pow(2, roundIndex);
    return { gap: unit - CARD_H, top: (unit - (CARD_H + BASE_GAP)) / 2 };
  }

  /* ── Column HTML ── */
  function colHtml(stage, mirrored) {
    const allSlots  = bracket[stage] || [];
    const half      = Math.ceil(allSlots.length / 2);
    const slots     = mirrored ? allSlots.slice(half) : allSlots.slice(0, half);
    const roundIndex = displayRounds.indexOf(stage);
    const { gap, top } = spacingForRound(roundIndex);

    let html = `<div class="bcol" id="col-${escHtml(stage)}${mirrored ? '-r' : ''}">`;
    if (top > 0) html += `<div style="height:${top}px"></div>`;
    slots.forEach((slot, i) => {
      if (i > 0) html += `<div style="height:${gap}px"></div>`;
      html += matchHtml(slot);
    });
    return html + `</div>`;
  }

  /* ── Match card HTML ── */
  function matchHtml(slot) {
    const { home_team, away_team, winner, match, home_label, away_label, id, position } = slot;
    const isLive    = match?.status === 'live';
    const hasWinner = !!winner;
    const venue     = match?.venue ? `${match.venue.name}${match.venue.city ? ', ' + match.venue.city : ''}` : '';
    const date      = match?.kickoff_at
      ? new Date(match.kickoff_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : '';
    const isEmpty   = !home_team && !away_team;

    return `<div class="match${isLive ? ' live' : ''}${hasWinner ? ' has-winner' : ''}${isEmpty ? ' empty-slot' : ''}" data-slot="${escHtml(id)}" role="row" aria-label="Match">
  <div class="match-meta">
    ${isLive ? '<span class="live-dot"></span><span class="live-text">LIVE</span>' : ''}
    ${isEmpty ? `<span class="slot-number">Slot #${position || ''}</span>` : ''}
    ${date  ? `<span class="match-date">${escHtml(date)}</span>` : ''}
    ${venue ? `<span class="match-venue">${escHtml(venue)}</span>` : ''}
  </div>
  ${teamRowHtml(home_team, home_label, winner, match, false, id)}
  ${teamRowHtml(away_team, away_label, winner, match, true,  id)}
</div>`;
  }

  /* ── Team row HTML ── */
  function teamRowHtml(team, label, winner, match, isAway, slotId) {
    const isEmpty  = !team;
    const isWinner = !!winner && !!team && winner.id === team.id;
    const isLost   = !!winner && !!team && winner.id !== team.id && match?.status === 'finished';
    const score    = match && (match.status === 'finished' || match.status === 'live')
      ? (isAway ? match.away_score : match.home_score) : null;
    const owners   = team?.team_owners || [];

    const initials  = team?.name
      ? team.name.split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase()
      : '?';
    const COLORS    = ['#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ef4444','#14b8a6'];
    const colorIdx  = team ? (team.name.charCodeAt(0) + (team.name.charCodeAt(1) || 0)) % COLORS.length : 0;
    const avatarBg  = COLORS[colorIdx];

    let ownersHtml = '';
    if (owners.length > 0) {
      ownersHtml = owners.slice(0, 3).map(o => {
        const u = o.user;
        if (!u) return '';
        const uInit = u.username ? u.username[0].toUpperCase() : '?';
        return u.photo_url
          ? `<img src="${escHtml(u.photo_url)}" class="owner-avatar" alt="${escHtml(u.username)}" title="${escHtml(u.username)}" onerror="this.style.display='none'">`
          : `<span class="owner-initials" title="${escHtml(u.username)}">${escHtml(uInit)}</span>`;
      }).join('');
      if (owners.length > 3) ownersHtml += `<span class="owner-more">+${owners.length - 3}</span>`;
    }

    const tooltip    = team ? `title="${escHtml(team.name)}${team.country ? ' (' + escHtml(team.country) + ')' : ''}"` : '';
    const winnerAttr = isWinner ? 'data-winner="true"' : '';
    const nameDisplay = escHtml(team?.name || label || '??');

    return `<div class="team-row${isEmpty ? ' tbd' : ''}${isWinner ? ' winner' : ''}${isLost ? ' lost' : ''}"
  data-team="${escHtml(team?.name || '')}" data-slot="${escHtml(slotId)}" ${winnerAttr} ${tooltip}>
  <div class="team-flag">
    ${team?.logo_url
      ? `<img src="${escHtml(team.logo_url)}" class="flag-img" alt="${escHtml(team.name)}" onerror="this.style.display='none'">`
      : `<div class="flag-placeholder" style="background:${isEmpty ? '#1e2d45' : avatarBg}">${escHtml(initials)}</div>`
    }
  </div>
  <div class="team-info">
    <div class="team-name-wrapper">
      <div class="team-name${isEmpty ? ' tbd-name' : ''}${isLost ? ' lost-name' : ''}${isWinner ? ' winner-name' : ''}">
        ${nameDisplay}${isWinner ? ' \u{1F451}' : ''}
      </div>
    </div>
  </div>
  ${owners.length > 0 ? `<div class="owners-container">${ownersHtml}</div>` : ''}
  <div class="score-area">
    ${score !== null && score !== undefined ? `<span class="score${isWinner ? ' score-win' : ''}">${score}</span>` : ''}
    ${isWinner ? '<span class="crown">\u{1F451}</span>' : ''}
  </div>
</div>`;
  }

  /* ── Final column HTML ── */
  function finalColHtml() {
    if (!hasFinal) return '';
    const slot      = bracket['FINAL']?.[0];
    const hasWinner = !!slot?.winner;
    const trophyImg = tournament?.trophy_url
      ? `<img src="${escHtml(tournament.trophy_url)}" class="trophy-img" alt="Trophy">`
      : `<div class="trophy-emoji">\u{1F3C6}</div>`;
    const city = tournament?.final_city || '';
    const date = tournament?.final_date
      ? new Date(tournament.final_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : '';
    const { top: finalTop } = spacingForRound(displayRounds.length - 0.5);

    const tbd = `<div class="team-row tbd"><div class="team-flag"><div class="flag-placeholder" style="background:#1e2d45">?</div></div><div class="team-info"><div class="team-name-wrapper"><div class="team-name tbd-name">TBD</div></div></div><div class="score-area"></div></div>`;

    return `<div class="final-col" id="col-FINAL" style="padding-top:${Math.max(0, finalTop)}px;padding-bottom:${Math.max(0, finalTop)}px;">
  <div class="final-trophy" id="finalTrophy">
    ${trophyImg}
    <div class="final-label">GRAND FINAL</div>
    ${city ? `<div class="final-city">${escHtml(city)}</div>` : ''}
    ${date ? `<div class="final-date">${escHtml(date)}</div>` : ''}
  </div>
  <div class="final-match${hasWinner ? ' has-winner' : ''}" data-slot="${slot ? escHtml(slot.id) : ''}" id="finalMatch">
    ${slot
      ? teamRowHtml(slot.home_team, slot.home_label, slot.winner, slot.match, false, slot.id)
        + `<div class="vs-divider">VS</div>`
        + teamRowHtml(slot.away_team, slot.away_label, slot.winner, slot.match, true, slot.id)
      : tbd + `<div class="vs-divider">VS</div>` + tbd
    }
  </div>
</div>`;
  }

  /* ── Header / watermark parts ── */
  const watermarkLogo = tournament?.logo_url ? `<img src="${escHtml(tournament.logo_url)}" class="wm-logo" alt="">` : '';
  const watermarkName = tournament?.name ? escHtml(tournament.name) : '';
  const watermarkYear = tournament?.year ? escHtml(String(tournament.year)) : '';

  const leftHeaders  = displayRounds.map(s  => `<div class="rh">${escHtml(LABELS[s])}</div>`).join('');
  const finalHeader  = hasFinal ? `<div class="rh final-rh">Grand Final</div>` : '';
  const rightHeaders = [...displayRounds].reverse().map(s => `<div class="rh">${escHtml(LABELS[s])}</div>`).join('');

  const colWidths = [
    ...displayRounds.map(() => `${COL_W}px`),
    hasFinal ? `${FINAL_W}px` : '',
    ...displayRounds.map(() => `${COL_W}px`),
  ].filter(Boolean).join(' ');

  const savedTheme   = typeof window !== 'undefined' ? localStorage.getItem('bracketTheme') : null;
  const bodyClass    = savedTheme === 'light' ? 'light-theme' : '';
  const connectionsJson      = JSON.stringify(slotConnections);
  const stageConnectionsJson = JSON.stringify(stageConnections);

  /* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
     FULL HTML DOCUMENT
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Bracket</title>
<style>
/* ── RESET ── */
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
html,body{
  background:#0a0e1a;color:#f1f5f9;
  font-family:'Segoe UI',system-ui,sans-serif;
  font-size:15px;
  overflow-x:auto;
  transition:background .3s,color .3s;
}

/* ── STATES ── */
.loading-state,.empty-state{
  display:flex;align-items:center;justify-content:center;
  min-height:400px;font-size:1.2rem;color:#64748b;text-align:center;padding:20px;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   LIGHT THEME
━━━━━━━━━━━━━━━━━━━━━━━━ */
body.light-theme{background:#f1f5f9;color:#0f172a;}
body.light-theme .topbar{background:#fff;border-bottom-color:#e2e8f0;}
body.light-theme .topbar-title{color:#0f172a;}
body.light-theme .topbar-sub{color:#64748b;}
body.light-theme .round-headers{background:#fff;border-bottom-color:#e2e8f0;}
body.light-theme .rh{color:#64748b;}
body.light-theme .rh::after{background:#4f46e5;}
body.light-theme .rh.final-rh{color:#d97706;}
body.light-theme .rh.final-rh::after{background:#d97706;}
body.light-theme .match{border-color:#e2e8f0;border-left-color:#cbd5e1;background:linear-gradient(135deg,#fff 0%,#f8fafc 100%);}
body.light-theme .match:hover{border-color:#4f46e5;border-left-color:#4f46e5;}
body.light-theme .match.live{border-left-color:#16a34a;}
body.light-theme .match.has-winner{border-left-color:#16a34a;border-color:#bbf7d0;background:linear-gradient(135deg,#f0fdf4,#dcfce7);}
body.light-theme .match.empty-slot{border-color:#fde68a;border-left-color:#f59e0b;background:#fffbeb;}
body.light-theme .match-meta{background:#f8fafc;border-bottom-color:#e2e8f0;}
body.light-theme .match-date{color:#64748b;}
body.light-theme .match-venue{color:#94a3b8;}
body.light-theme .slot-number{color:#d97706;background:rgba(217,119,6,.1);border-color:rgba(217,119,6,.3);}
body.light-theme .team-row{background:#fff;}
body.light-theme .team-row+.team-row{border-top-color:#e2e8f0;}
body.light-theme .team-row.winner{background:linear-gradient(90deg,#f0fdf4,#dcfce7);border-left-color:#16a34a;}
body.light-theme .team-row.lost{opacity:.4;}
body.light-theme .team-row.tbd{opacity:.5;}
body.light-theme .team-row.highlighted{background:#fef3c7!important;border-left-color:#f59e0b!important;}
body.light-theme .team-name{color:#0f172a;}
body.light-theme .team-name.tbd-name{color:#94a3b8;}
body.light-theme .team-name.lost-name{color:#94a3b8;}
body.light-theme .team-name.winner-name{color:#16a34a;}
body.light-theme .score{color:#64748b;}
body.light-theme .score.score-win{color:#16a34a;}
body.light-theme .owner-initials{background:#4f46e5;color:#fff;}
body.light-theme .owner-avatar{border-color:#e2e8f0;}
body.light-theme .owners-container{border-left-color:#e2e8f0;}
body.light-theme .vs-divider{background:#f8fafc;color:#64748b;border-top-color:#e2e8f0;border-bottom-color:#e2e8f0;}
body.light-theme .final-match{border-color:#f59e0b;background:#fff;box-shadow:0 0 24px rgba(245,158,11,.2),inset 0 0 24px rgba(245,158,11,.06);}
body.light-theme .final-match.has-winner{border-color:#16a34a!important;box-shadow:0 0 30px rgba(22,163,74,.25),inset 0 0 24px rgba(22,163,74,.08)!important;}
body.light-theme .final-city{color:#64748b;}
body.light-theme .final-date{color:#94a3b8;}
body.light-theme .legend{border-bottom-color:#e2e8f0;}
body.light-theme .legend-item{color:#64748b;}
body.light-theme .filter-btn{border-color:#e2e8f0;color:#64748b;}
body.light-theme .filter-btn.active{background:#4f46e5;color:#fff;border-color:#4f46e5;}
body.light-theme .ctrl-btn{border-color:#e2e8f0;color:#0f172a;background:rgba(0,0,0,.04);}
body.light-theme .ctrl-btn:hover{background:rgba(0,0,0,.08);border-color:#4f46e5;}
body.light-theme .highlight-select{border-color:#e2e8f0;color:#0f172a;background-color:#fff;}
body.light-theme .wm-name,.light-theme .wm-year{color:#0f172a;}
body.light-theme .flag-placeholder{color:#fff;}
body.light-theme .live-text{color:#16a34a;}
body.light-theme #lines-svg .conn-default{stroke:#4f46e5;}
body.light-theme #lines-svg .conn-active{stroke:#16a34a;filter:drop-shadow(0 0 8px rgba(22,163,74,.6));}
body.light-theme #lines-svg .conn-pending{stroke:#d97706;}
body.light-theme .team-row.winner::after{color:#16a34a;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   SVG CONNECTORS
━━━━━━━━━━━━━━━━━━━━━━━━ */
#lines-svg{
  position:absolute;top:0;left:0;
  pointer-events:none;overflow:visible;z-index:0;
  width:100%;height:100%;
}
#lines-svg .conn-default{
  stroke:#6366f1;stroke-width:2.5;fill:none;opacity:.65;
  stroke-linejoin:round;stroke-linecap:round;
  vector-effect:non-scaling-stroke;
  transition:stroke .3s,opacity .3s;
}
#lines-svg .conn-active{
  stroke:#22c55e;stroke-width:3;fill:none;opacity:1;
  stroke-linejoin:round;stroke-linecap:round;
  vector-effect:non-scaling-stroke;
  filter:drop-shadow(0 0 8px rgba(34,197,94,.65));
  animation:pulseGlow 1.4s ease-in-out infinite;
}
#lines-svg .conn-pending{
  stroke:#f59e0b;stroke-width:2.5;fill:none;opacity:.85;
  stroke-linejoin:round;stroke-linecap:round;
  vector-effect:non-scaling-stroke;
  stroke-dasharray:8 5;
  animation:flow 1.4s linear infinite;
}
@keyframes flow{to{stroke-dashoffset:-13;}}
@keyframes pulseGlow{
  0%,100%{filter:drop-shadow(0 0 6px rgba(34,197,94,.5));}
  50%{filter:drop-shadow(0 0 14px rgba(34,197,94,.9));}
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   TOP BAR
━━━━━━━━━━━━━━━━━━━━━━━━ */
.topbar{
  background:#131929;border-bottom:1px solid #1e2d45;
  padding:10px 16px;display:flex;align-items:center;justify-content:space-between;
  position:sticky;top:0;z-index:100;gap:10px;flex-wrap:wrap;
}
.topbar-left{display:flex;align-items:center;gap:10px;min-width:0;flex-shrink:0;}
.topbar-logo{width:30px;height:30px;object-fit:contain;flex-shrink:0;}
.topbar-title{font-size:.88rem;font-weight:800;color:#f1f5f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.01em;}
.topbar-sub{font-size:.62rem;color:#475569;margin-top:1px;letter-spacing:.02em;}
.topbar-right{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.highlight-wrap{display:flex;align-items:center;gap:5px;flex-shrink:0;}
.highlight-wrap label{font-size:.62rem;color:#64748b;white-space:nowrap;font-weight:600;letter-spacing:.05em;}
.highlight-select{
  border:1px solid #1e2d45;border-radius:16px;
  padding:4px 22px 4px 10px;font-size:.62rem;color:#f1f5f9;
  background:#0a0e1a url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='5'%3E%3Cpath d='M0 0l4 5 4-5z' fill='%2394a3b8'/%3E%3C/svg%3E") no-repeat right 8px center;
  appearance:none;cursor:pointer;max-width:150px;
}
.ctrl-btn{
  background:rgba(255,255,255,.05);border:1px solid #1e2d45;border-radius:16px;
  color:#f1f5f9;padding:4px 12px;font-size:.62rem;cursor:pointer;
  transition:all .2s;display:flex;align-items:center;gap:4px;font-weight:700;
  white-space:nowrap;letter-spacing:.04em;
}
.ctrl-btn:hover{background:rgba(255,255,255,.1);border-color:#818cf8;}
.ctrl-btn.icon-only{border-radius:50%;width:26px;height:26px;padding:0;justify-content:center;font-size:.8rem;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   ROUND HEADERS
━━━━━━━━━━━━━━━━━━━━━━━━ */
.round-headers{
  display:grid;grid-template-columns:${colWidths};
  background:#131929;border-bottom:1px solid #1e2d45;
  padding:0 12px;position:sticky;top:49px;z-index:99;
}
.rh{
  text-align:center;padding:8px 4px 10px;
  font-size:.58rem;font-weight:800;letter-spacing:.13em;text-transform:uppercase;
  color:#4f6082;position:relative;
}
.rh::after{
  content:'';position:absolute;bottom:0;left:50%;transform:translateX(-50%);
  width:22px;height:2px;background:#6366f1;border-radius:2px;
}
.rh.final-rh{color:#f59e0b;}
.rh.final-rh::after{background:#f59e0b;width:32px;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   BRACKET LAYOUT
━━━━━━━━━━━━━━━━━━━━━━━━ */
.bracket-scroll{
  overflow-x:auto;overflow-y:visible;
  -webkit-overflow-scrolling:touch;
  touch-action:pan-x pan-y;
  scrollbar-width:thin;
  scrollbar-color:#1e2d45 transparent;
}
.bracket-scroll::-webkit-scrollbar{height:4px;}
.bracket-scroll::-webkit-scrollbar-track{background:transparent;}
.bracket-scroll::-webkit-scrollbar-thumb{background:#1e2d45;border-radius:2px;}
.bracket-outer{
  position:relative;
  min-width:max-content;
  padding:16px 8px 32px;
}
.watermark{
  position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
  display:flex;flex-direction:column;align-items:center;gap:8px;
  pointer-events:none;z-index:0;opacity:.04;user-select:none;
}
.wm-logo{width:160px;height:160px;object-fit:contain;filter:grayscale(1);}
.wm-name{font-size:22px;font-weight:900;color:#fff;text-align:center;text-transform:uppercase;letter-spacing:.08em;}
.wm-year{font-size:38px;font-weight:900;color:#fff;}
.bracket-grid{
  display:grid;grid-template-columns:${colWidths};
  position:relative;z-index:1;align-items:start;
}
.bcol{display:flex;flex-direction:column;padding:0 ${PADDING}px;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   MATCH CARD — Bold & Sporty
━━━━━━━━━━━━━━━━━━━━━━━━ */
.match{
  border:1px solid #1e2d45;border-left:3px solid #2a3a5a;
  border-radius:5px;overflow:hidden;
  background:linear-gradient(135deg,#131929 0%,#0f1525 100%);
  transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease,background .18s ease;
  position:relative;cursor:default;
}
.match:hover{
  border-color:#818cf8;border-left-color:#818cf8;
  transform:translateY(-1px);
  box-shadow:0 4px 20px rgba(99,102,241,.2),0 0 0 1px rgba(129,140,248,.15);
}
.match.live{
  border-left-color:#22c55e;
  animation:cardPulse 2s ease-in-out infinite;
}
@keyframes cardPulse{
  0%,100%{box-shadow:0 0 0 0 rgba(34,197,94,.2);}
  50%{box-shadow:0 0 0 5px rgba(34,197,94,.06);}
}
.match.has-winner{
  border-left-color:#22c55e;border-color:rgba(34,197,94,.3);
  background:linear-gradient(135deg,#0a1f0f 0%,#052e16 100%);
}
.match.empty-slot{
  border-left-color:#f59e0b;border-color:rgba(245,158,11,.25);
  border-style:dashed;background:rgba(245,158,11,.04);
}
.match-meta{
  display:flex;align-items:center;gap:5px;
  padding:2px 7px;background:rgba(0,0,0,.3);
  border-bottom:1px solid #1e2d45;min-height:14px;flex-wrap:wrap;
}
.live-dot{
  width:5px;height:5px;border-radius:50%;background:#22c55e;flex-shrink:0;
  animation:blink 1.4s infinite;
}
@keyframes blink{0%,100%{opacity:1;}50%{opacity:.25;}}
.live-text{font-size:6.5px;font-weight:800;color:#22c55e;letter-spacing:.1em;}
.slot-number{
  font-size:6.5px;font-weight:700;color:#f59e0b;
  background:rgba(245,158,11,.12);padding:0 5px;border-radius:3px;
  border:1px solid rgba(245,158,11,.25);letter-spacing:.05em;
}
.match-date{font-size:6.5px;color:#475569;margin-left:auto;}
.match-venue{font-size:6px;color:#334155;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   TEAM ROW
━━━━━━━━━━━━━━━━━━━━━━━━ */
.team-row{
  display:flex;align-items:center;gap:5px;
  padding:3px 7px;background:#131929;
  transition:background .15s;cursor:default;
  min-height:${CARD_H / 2}px;position:relative;
}
.team-row+.team-row{border-top:1px solid #1e2d45;}
.team-row.winner{
  background:linear-gradient(90deg,#052e16 0%,#0a1f0f 100%);
  border-left:3px solid #22c55e;
}
.team-row.winner::after{
  content:"→";position:absolute;right:-14px;
  color:#22c55e;font-size:13px;font-weight:900;
  animation:bounce 1s ease-in-out infinite;
}
@keyframes bounce{0%,100%{transform:translateX(0);}50%{transform:translateX(3px);}}
.team-row.lost{opacity:.32;}
.team-row.tbd{opacity:.38;}
.team-row.highlighted{background:#451a03!important;border-left:3px solid #f59e0b!important;opacity:1!important;}

/* ── Team flag ── */
.team-flag{flex-shrink:0;width:18px;display:flex;align-items:center;justify-content:center;}
.flag-img{width:18px;height:12px;object-fit:contain;border-radius:2px;}
.flag-placeholder{
  width:16px;height:16px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;
  font-size:5.5px;font-weight:700;color:#fff;
}

/* ── Team info ── */
.team-info{flex:1;min-width:0;display:flex;align-items:center;}
.team-name-wrapper{display:flex;align-items:center;width:100%;}
.team-name{
  font-size:9px;font-weight:700;color:#e2e8f0;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25;
}
.team-name.tbd-name{color:#334155;font-weight:400;}
.team-name.lost-name{text-decoration:line-through;color:#475569;}
.team-name.winner-name{color:#22c55e;text-shadow:0 0 12px rgba(34,197,94,.4);}

/* ── Owners ── */
.owners-container{
  display:flex;align-items:center;gap:3px;flex-shrink:0;
  margin-left:6px;padding-left:6px;border-left:1px solid #1e2d45;
}
.owner-avatar{
  width:20px;height:20px;border-radius:50%;object-fit:cover;
  border:2px solid #4f46e5;flex-shrink:0;
  transition:transform .2s,border-color .2s;
}
.owner-avatar:hover{transform:scale(1.2);border-color:#22c55e;}
.owner-initials{
  width:20px;height:20px;border-radius:50%;background:#4f46e5;
  display:flex;align-items:center;justify-content:center;
  font-size:6.5px;font-weight:700;color:#fff;flex-shrink:0;
  border:2px solid #4f46e5;transition:transform .2s,border-color .2s;
}
.owner-initials:hover{transform:scale(1.2);border-color:#22c55e;}
.owner-more{font-size:6px;color:#64748b;margin-left:2px;font-weight:600;}

/* ── Score ── */
.score-area{display:flex;align-items:center;gap:2px;flex-shrink:0;margin-left:4px;}
.score{font-size:9px;font-weight:700;color:#64748b;min-width:10px;text-align:center;}
.score.score-win{color:#22c55e;}
.crown{font-size:8px;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   FINAL COLUMN
━━━━━━━━━━━━━━━━━━━━━━━━ */
.final-col{
  display:flex;flex-direction:column;align-items:center;
  padding:0 ${FINAL_PAD}px;justify-content:center;
}
.final-trophy{text-align:center;margin-bottom:14px;position:relative;}
.trophy-img{
  width:${TROPHY_SIZE}px;height:${TROPHY_SIZE}px;object-fit:contain;
  filter:drop-shadow(0 0 24px rgba(245,158,11,.7));
  animation:float 3.2s ease-in-out infinite;
}
.trophy-emoji{font-size:${TROPHY_SIZE}px;line-height:1;animation:float 3.2s ease-in-out infinite;}
@keyframes float{0%,100%{transform:translateY(0);}50%{transform:translateY(-8px);}}
.final-label{
  font-size:11px;font-weight:900;letter-spacing:.16em;text-transform:uppercase;
  margin-top:10px;
  background:linear-gradient(90deg,#f59e0b,#fbbf24,#f59e0b);
  background-size:200% auto;
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
  background-clip:text;
  animation:shimmer 2.5s linear infinite;
}
@keyframes shimmer{from{background-position:0 center;}to{background-position:200% center;}}
.final-city{font-size:8.5px;color:#64748b;margin-top:4px;}
.final-date{font-size:8px;color:#475569;margin-top:2px;}
.final-match{
  border:2px solid #f59e0b;border-radius:10px;overflow:hidden;
  width:100%;min-width:${Math.max(160, FINAL_W - 20)}px;
  background:#131929;
  box-shadow:0 0 32px rgba(245,158,11,.25),inset 0 0 24px rgba(245,158,11,.07);
  transition:border-color .3s,box-shadow .3s;
  position:relative;
}
.final-match::before{
  content:'';position:absolute;inset:-1px;border-radius:11px;
  background:conic-gradient(from 0deg,#f59e0b,#fbbf24,#f59e0b,#fbbf24,#f59e0b);
  z-index:-1;opacity:.4;
  animation:spin 6s linear infinite;
}
@keyframes spin{to{transform:rotate(360deg);}}
.final-match.has-winner{
  border-color:#22c55e!important;
  box-shadow:0 0 32px rgba(34,197,94,.3),inset 0 0 24px rgba(34,197,94,.08)!important;
}
.final-match.has-winner::before{background:conic-gradient(from 0deg,#22c55e,#4ade80,#22c55e,#4ade80,#22c55e);}
.final-match .team-row{min-height:30px;padding:7px 12px;}
.final-match .team-name{font-size:12px;}
.final-match .team-flag{width:22px;}
.final-match .flag-img{width:22px;height:14px;}
.final-match .flag-placeholder{width:20px;height:20px;font-size:7px;}
.final-match .score{font-size:13px;min-width:13px;}
.final-match .crown{font-size:12px;}
.final-match .owner-avatar{width:22px;height:22px;}
.final-match .owner-initials{width:22px;height:22px;font-size:7.5px;}
.final-match .owners-container{border-left-color:rgba(245,158,11,.4);}
.vs-divider{
  text-align:center;font-size:7px;font-weight:800;color:#4f6082;
  padding:3px 0;background:#0a0e1a;
  border-top:1px solid #1e2d45;border-bottom:1px solid #1e2d45;
  letter-spacing:.12em;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   HIGHLIGHT MODE
━━━━━━━━━━━━━━━━━━━━━━━━ */
body.highlight-on .team-row:not(.highlighted){opacity:.12;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   LEGEND
━━━━━━━━━━━━━━━━━━━━━━━━ */
.legend{
  display:flex;gap:12px;padding:7px 16px;
  border-bottom:1px solid #1e2d45;flex-wrap:wrap;align-items:center;
}
.legend-item{
  display:flex;align-items:center;gap:4px;
  font-size:7px;color:#475569;font-weight:600;letter-spacing:.04em;
}
.legend-dot{width:8px;height:8px;border-radius:2px;}
.filter-btn{
  background:transparent;border:1px solid #1e2d45;border-radius:10px;
  padding:2px 9px;font-size:6.5px;color:#64748b;cursor:pointer;
  transition:all .2s;font-weight:600;letter-spacing:.05em;
}
.filter-btn.active{background:#4f46e5;color:#fff;border-color:#4f46e5;}
.filter-btn:hover:not(.active){background:rgba(255,255,255,.06);border-color:#818cf8;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   MODAL
━━━━━━━━━━━━━━━━━━━━━━━━ */
.modal-overlay{
  position:fixed;inset:0;background:rgba(0,0,0,.75);
  display:flex;align-items:center;justify-content:center;z-index:1000;
  animation:fadeIn .25s ease;
}
@keyframes fadeIn{from{opacity:0;}to{opacity:1;}}
.modal-content{
  background:#131929;padding:24px;border-radius:12px;
  border:1px solid #1e2d45;
  max-width:380px;width:90%;max-height:80vh;overflow-y:auto;
  animation:slideUp .25s ease;
}
@keyframes slideUp{from{transform:translateY(16px);opacity:0;}to{transform:translateY(0);opacity:1;}}
.modal-content h2{font-size:15px;font-weight:800;margin-bottom:10px;color:#f1f5f9;letter-spacing:-.01em;}
.modal-content p{font-size:10px;color:#64748b;margin:5px 0;}
.modal-content .close-btn{
  margin-top:16px;padding:7px 20px;background:#4f46e5;
  border:none;border-radius:7px;color:#fff;font-size:10px;
  cursor:pointer;font-weight:700;letter-spacing:.05em;transition:background .2s;
}
.modal-content .close-btn:hover{background:#4338ca;}
body.light-theme .modal-content{background:#fff;border-color:#e2e8f0;}
body.light-theme .modal-content h2{color:#0f172a;}
body.light-theme .modal-content p{color:#64748b;}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   MOBILE SWIPE HINT
━━━━━━━━━━━━━━━━━━━━━━━━ */
.swipe-hint{
  display:none;
  position:fixed;bottom:20px;left:50%;transform:translateX(-50%);
  background:rgba(99,102,241,.92);color:#fff;
  padding:7px 18px;border-radius:20px;
  font-size:11px;font-weight:700;letter-spacing:.08em;z-index:50;
  animation:hintFade 3.5s ease forwards;white-space:nowrap;
  box-shadow:0 4px 16px rgba(99,102,241,.4);
}
@keyframes hintFade{
  0%{opacity:0;transform:translateX(-50%) translateY(10px);}
  15%{opacity:1;transform:translateX(-50%) translateY(0);}
  70%{opacity:1;}
  100%{opacity:0;transform:translateX(-50%) translateY(4px);}
}
@media(max-width:768px){.swipe-hint{display:block;}}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   MOBILE (≤ 768px)
━━━━━━━━━━━━━━━━━━━━━━━━ */
@media(max-width:768px){
  .topbar{flex-direction:column;padding:8px 12px;gap:6px;}
  .topbar-left{justify-content:center;}
  .topbar-right{justify-content:center;flex-wrap:wrap;gap:5px;}
  .round-headers{padding:0 4px;}
  .rh{font-size:.52rem;padding:5px 2px 7px;}
  .bracket-outer{padding:10px 4px 24px;}
  .bcol{padding:0 5px;}
  .final-col{padding:0 6px;}
  .highlight-select{max-width:120px;font-size:.58rem;}
  .legend{gap:7px;padding:5px 10px;}
  .legend-item{font-size:6.5px;}
  .filter-btn{font-size:6px;padding:2px 7px;}
  .ctrl-btn{font-size:.6rem;padding:3px 10px;}
  .final-match{min-width:130px;}
  .trophy-img{width:70px!important;height:70px!important;}
  .trophy-emoji{font-size:70px!important;}
  .owner-avatar,.owner-initials{width:16px!important;height:16px!important;}
  .owner-initials{font-size:5.5px!important;}
  .team-row.winner::after{font-size:11px;right:-11px;}
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   LARGE SCREENS (≥ 1440px)
━━━━━━━━━━━━━━━━━━━━━━━━ */
@media(min-width:1440px){
  .topbar-title{font-size:1.05rem;}
  .topbar-sub{font-size:.7rem;}
  .rh{font-size:.68rem;padding:10px 6px 12px;}
  .rh::after{width:28px;}
  .rh.final-rh::after{width:40px;}
  .team-name{font-size:11px;}
  .score{font-size:11px;min-width:11px;}
  .crown{font-size:10px;}
  .match-meta{font-size:8px;min-height:17px;}
  .live-text{font-size:8px;}
  .match-date{font-size:8px;}
  .match-venue{font-size:7px;}
  .team-row{min-height:28px;padding:4px 9px;gap:6px;}
  .flag-img{width:22px;height:14px;}
  .flag-placeholder{width:19px;height:19px;font-size:7px;}
  .team-flag{width:22px;}
  .owner-avatar,.owner-initials{width:24px;height:24px;}
  .owner-initials{font-size:8px;}
  .final-label{font-size:13px;}
  .final-city{font-size:10px;}
  .final-date{font-size:9px;}
  .vs-divider{font-size:8px;padding:4px 0;}
  .final-match .team-name{font-size:13px;}
  .final-match .score{font-size:14px;}
  .final-match .team-row{min-height:34px;padding:8px 14px;}
  .final-match .owner-avatar,.final-match .owner-initials{width:28px;height:28px;}
  .final-match .owner-initials{font-size:9px;}
  .legend-item{font-size:10px;}
  .filter-btn{font-size:8px;padding:3px 11px;}
  .ctrl-btn{font-size:.75rem;padding:5px 14px;}
  .ctrl-btn.icon-only{width:30px;height:30px;}
  .team-row.winner::after{font-size:15px;right:-17px;}
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━
   EXTRA LARGE (≥ 1920px)
━━━━━━━━━━━━━━━━━━━━━━━━ */
@media(min-width:1920px){
  .topbar-title{font-size:1.2rem;}
  .rh{font-size:.8rem;padding:12px 8px 14px;}
  .team-name{font-size:13px;}
  .score{font-size:13px;}
  .team-row{min-height:33px;padding:5px 12px;gap:7px;}
  .flag-img{width:26px;height:16px;}
  .flag-placeholder{width:22px;height:22px;font-size:8px;}
  .team-flag{width:26px;}
  .owner-avatar,.owner-initials{width:28px;height:28px;}
  .final-match .team-name{font-size:16px;}
  .final-match .score{font-size:16px;}
  .final-match .team-row{min-height:40px;padding:10px 16px;}
}

/* ── PRINT ── */
@media print{
  .topbar,.legend,.swipe-hint{display:none!important;}
  body,body.light-theme{background:#fff!important;color:#000!important;}
  .match{border:1px solid #ccc!important;background:#fff!important;break-inside:avoid;}
  .team-row{background:#fff!important;}
  .team-row.winner{background:#f0fdf4!important;}
  .bracket-outer{padding:20px!important;}
  #lines-svg path{stroke:#333!important;stroke-width:1.5!important;}
  .match::before,.final-match::before{display:none;}
  .team-row.winner::after{content:""!important;}
}
</style>
</head>
<body class="${bodyClass}">

<!-- TOP BAR -->
<div class="topbar">
  <div class="topbar-left">
    ${tournament?.logo_url ? `<img src="${escHtml(tournament.logo_url)}" class="topbar-logo" alt="logo">` : ''}
    <div>
      <div class="topbar-title">${escHtml(tournament?.name || 'Bracket Challenge')}</div>
      <div class="topbar-sub">${escHtml(tournament?.year ? String(tournament.year) : '')}${tournament?.final_city ? ' · ' + escHtml(tournament.final_city) : ''} · Live Bracket</div>
    </div>
  </div>
  <div class="topbar-right">
    ${allTeams.size > 0 ? `
    <div class="highlight-wrap">
      <label>Highlight</label>
      <select class="highlight-select" onchange="setHighlight(this.value)">
        <option value="">— All Teams —</option>
        ${teamOptions}
      </select>
    </div>` : ''}
    <button class="ctrl-btn" onclick="toggleTheme()" id="themeToggle" aria-label="Toggle theme">
      <span id="themeIcon">${savedTheme === 'light' ? '☀️' : '🌙'}</span>
      <span id="themeLabel">${savedTheme === 'light' ? 'Light' : 'Dark'}</span>
    </button>
    <button class="ctrl-btn" onclick="exportBracket()" aria-label="Export">
      <span>📤</span><span>Export</span>
    </button>
    <button class="ctrl-btn icon-only" onclick="showTournamentInfo()" aria-label="Info">i</button>
  </div>
</div>

<!-- ROUND HEADERS -->
<div class="round-headers">
  ${leftHeaders}
  ${finalHeader}
  ${rightHeaders}
</div>

<!-- LEGEND -->
<div class="legend">
  <div class="legend-item"><div class="legend-dot" style="background:#22c55e"></div>Winner</div>
  <div class="legend-item"><div class="legend-dot" style="background:#22c55e;animation:blink 1.4s infinite"></div>Live</div>
  <div class="legend-item"><div class="legend-dot" style="background:#f59e0b"></div>Highlighted</div>
  <div class="legend-item"><div class="legend-dot" style="background:#1e2d45;opacity:.45"></div>TBD</div>
  <div class="legend-item"><span style="color:#22c55e">→</span> Advancing</div>
  <button class="filter-btn active" data-filter="all"      onclick="filterMatches('all')">All</button>
  <button class="filter-btn"        data-filter="live"     onclick="filterMatches('live')">🔴 Live</button>
  <button class="filter-btn"        data-filter="finished" onclick="filterMatches('finished')">✅ Finished</button>
  <button class="filter-btn"        data-filter="upcoming" onclick="filterMatches('upcoming')">📅 Upcoming</button>
</div>

<!-- BRACKET -->
<div class="bracket-scroll">
  <div class="bracket-outer" id="bracketOuter">
    <div class="watermark">
      ${watermarkLogo}
      ${watermarkName ? `<div class="wm-name">${watermarkName}</div>` : ''}
      ${watermarkYear ? `<div class="wm-year">${watermarkYear}</div>` : ''}
    </div>
    <svg id="lines-svg" aria-hidden="true"></svg>
    <div class="bracket-grid" id="bracketGrid" role="table" aria-label="Tournament bracket">
      ${leftRounds.map(s => colHtml(s, false)).join('')}
      ${finalColHtml()}
      ${rightRounds.map(s => colHtml(s, true)).join('')}
    </div>
  </div>
</div>

<!-- Mobile swipe hint (hidden if already seen) -->
<div class="swipe-hint" id="swipeHint">← Swipe to explore the bracket →</div>

<script>
/* ── Connection data ── */
var connections      = ${connectionsJson};
var stageConnections = ${stageConnectionsJson};

/* ── Utilities ── */
function escHtmlJS(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── Hide swipe hint if already seen ── */
(function(){
  var hint = document.getElementById('swipeHint');
  if (!hint) return;
  if (sessionStorage.getItem('swipeHintSeen')) {
    hint.style.display = 'none';
  } else {
    sessionStorage.setItem('swipeHintSeen','1');
    setTimeout(function(){ hint.style.display='none'; }, 4000);
  }
})();

/* ── Theme ── */
function toggleTheme(){
  var body = document.body;
  body.classList.toggle('light-theme');
  var isLight = body.classList.contains('light-theme');
  document.getElementById('themeIcon').textContent  = isLight ? '☀️' : '🌙';
  document.getElementById('themeLabel').textContent = isLight ? 'Light' : 'Dark';
  localStorage.setItem('bracketTheme', isLight ? 'light' : 'dark');
  scheduleDraw(80);
}
(function(){
  var saved = localStorage.getItem('bracketTheme');
  var body  = document.body;
  var icon  = document.getElementById('themeIcon');
  var label = document.getElementById('themeLabel');
  if (saved === 'light' && !body.classList.contains('light-theme')) {
    body.classList.add('light-theme');
    if (icon)  icon.textContent  = '☀️';
    if (label) label.textContent = 'Light';
  } else if (saved !== 'light' && body.classList.contains('light-theme')) {
    body.classList.remove('light-theme');
    if (icon)  icon.textContent  = '🌙';
    if (label) label.textContent = 'Dark';
  }
})();
document.addEventListener('keydown', function(e){
  if (e.key === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag !== 'INPUT' && tag !== 'SELECT') toggleTheme();
  }
});

/* ── Highlight ── */
function setHighlight(name){
  document.querySelectorAll('.team-row').forEach(function(el){ el.classList.remove('highlighted'); });
  if (!name){ document.body.classList.remove('highlight-on'); return; }
  document.body.classList.add('highlight-on');
  document.querySelectorAll('.team-row[data-team="' + escHtmlJS(name) + '"]')
    .forEach(function(el){ el.classList.add('highlighted'); });
}

/* ── Filter ── */
function filterMatches(status){
  document.querySelectorAll('.filter-btn').forEach(function(btn){
    btn.classList.toggle('active', btn.dataset.filter === status);
  });
  document.querySelectorAll('.match').forEach(function(m){
    var live     = m.classList.contains('live');
    var hasScore = !!m.querySelector('.score');
    var show     = status==='all' ? true
                 : status==='live'     ? live
                 : status==='finished' ? (hasScore && !live)
                 : /* upcoming */        (!live && !hasScore);
    m.style.display = show ? '' : 'none';
  });
}

/* ── Export ── */
function exportBracket(){
  var blob = new Blob([document.documentElement.outerHTML],{type:'text/html'});
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement('a');
  a.href   = url; a.download = 'bracket-export.html'; a.click();
  URL.revokeObjectURL(url);
}

/* ── Tournament info modal ── */
function showTournamentInfo(){
  var html = '<div class="modal-overlay" onclick="this.remove()">'
    + '<div class="modal-content" onclick="event.stopPropagation()">'
    + '<h2>${escHtml(tournament?.name || 'Tournament')}</h2>'
    + '<p>Year: ${escHtml(tournament?.year != null ? String(tournament.year) : 'N/A')}</p>'
    + '<p>City: ${escHtml(tournament?.final_city || 'N/A')}</p>'
    + '<p>Teams: ' + ${allTeams.size} + '</p>'
    + '<p>Rounds: ' + ${rounds.length} + '</p>'
    + '<button class="close-btn" onclick="this.closest(\\'.modal-overlay\\').remove()">Close</button>'
    + '</div></div>';
  document.body.insertAdjacentHTML('beforeend', html);
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   CONNECTOR DRAWING — always accurate
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

/* Get element rect relative to bracketOuter */
function getRect(el){
  var b  = el.getBoundingClientRect();
  var ob = document.getElementById('bracketOuter').getBoundingClientRect();
  return {
    top:  b.top    - ob.top,
    left: b.left   - ob.left,
    right:b.right  - ob.left,
    midY:(b.top + b.bottom) / 2 - ob.top,
  };
}

/* Debounced draw scheduler */
var _drawTimer = null;
function scheduleDraw(delay){
  clearTimeout(_drawTimer);
  _drawTimer = setTimeout(function(){
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        performDraw();
      });
    });
  }, delay != null ? delay : 60);
}

/* Core draw function — always runs, never locked */
function performDraw(){
  var svg   = document.getElementById('lines-svg');
  var outer = document.getElementById('bracketOuter');
  if (!svg || !outer) return;

  var W = outer.scrollWidth;
  var H = outer.scrollHeight;
  svg.setAttribute('width',   W);
  svg.setAttribute('height',  H);
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.innerHTML = '';

  if (!connections || connections.length === 0) return;

  /* Draw stage-to-stage connections (semi-final → final) */
  stageConnections.forEach(function(conn){
    var elFrom = document.querySelector('[data-slot="' + conn.from + '"]');
    var elTo   = document.querySelector('[data-slot="' + conn.to   + '"]');
    if (!elFrom || !elTo) return;

    var rFrom  = getRect(elFrom);
    var rTo    = getRect(elTo);
    var p      = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    var hasW   = conn.hasWinner || !!elFrom.querySelector('.team-row.winner');
    p.setAttribute('class', hasW ? 'conn-active' : 'conn-pending');

    var startX = conn.side === 'left' ? rFrom.right : rFrom.left;
    var endX   = (rTo.left + rTo.right) / 2;
    var midY   = (rFrom.midY + rTo.midY) / 2;
    var midX   = (startX + endX) / 2;

    var d = 'M ' + startX + ' ' + rFrom.midY
          + ' L ' + midX   + ' ' + rFrom.midY
          + ' L ' + midX   + ' ' + rTo.midY
          + ' L ' + endX   + ' ' + rTo.midY;
    p.setAttribute('d', d);
    svg.appendChild(p);
  });

  /* Draw within-stage bracket connections */
  connections.forEach(function(conn){
    var elA = document.querySelector('[data-slot="' + conn.a + '"]');
    var elB = document.querySelector('[data-slot="' + conn.b + '"]');
    var elT = conn.next ? document.querySelector('[data-slot="' + conn.next + '"]') : null;
    if (!elA || !elB) return;

    var ra   = getRect(elA);
    var rb   = getRect(elB);
    var midY = (ra.midY + rb.midY) / 2;
    var p    = document.createElementNS('http://www.w3.org/2000/svg', 'path');

    var hasWinA = !!elA.querySelector('.team-row.winner');
    var hasWinB = !!elB.querySelector('.team-row.winner');
    var hasWin  = hasWinA || hasWinB || conn.hasWinner;
    var isFinal = elT && elT.closest && elT.closest('#col-FINAL');

    if (hasWin) {
      p.setAttribute('class', 'conn-active');
    } else if (isFinal || conn.next) {
      p.setAttribute('class', 'conn-pending');
    } else {
      p.setAttribute('class', 'conn-default');
    }

    if (elT) {
      var rt      = getRect(elT);
      var toRight = rt.left > ra.right;
      var d;
      if (toRight) {
        var barX = ra.right + (rt.left - ra.right) / 2;
        d = 'M ' + ra.right + ' ' + ra.midY
          + ' L ' + barX    + ' ' + ra.midY
          + ' L ' + barX    + ' ' + rb.midY
          + ' L ' + rb.right + ' ' + rb.midY
          + ' M ' + rb.right + ' ' + rb.midY
          + ' L ' + barX    + ' ' + rb.midY
          + ' L ' + barX    + ' ' + midY
          + ' L ' + rt.left + ' ' + midY;
      } else {
        var barX2 = rt.right + (ra.left - rt.right) / 2;
        d = 'M ' + ra.left  + ' ' + ra.midY
          + ' L ' + barX2   + ' ' + ra.midY
          + ' L ' + barX2   + ' ' + rb.midY
          + ' L ' + rb.left + ' ' + rb.midY
          + ' M ' + rb.left + ' ' + rb.midY
          + ' L ' + barX2   + ' ' + rb.midY
          + ' L ' + barX2   + ' ' + midY
          + ' L ' + rt.right + ' ' + midY;
      }
      p.setAttribute('d', d);
    } else {
      /* Leaf: just bracket the pair */
      var leafX = ra.right + 10;
      var d2 = 'M ' + ra.right + ' ' + ra.midY
             + ' L ' + leafX   + ' ' + ra.midY
             + ' L ' + leafX   + ' ' + rb.midY
             + ' L ' + rb.right + ' ' + rb.midY;
      p.setAttribute('d', d2);
    }
    svg.appendChild(p);
  });
}

/* Wait for all images, then draw */
function waitForImagesAndDraw(){
  var imgs = Array.prototype.slice.call(document.querySelectorAll('#bracketOuter img'));
  var pending = imgs.filter(function(img){ return !img.complete; });
  var resolved = 0;
  function done(){ resolved++; if (resolved >= pending.length) scheduleDraw(30); }
  if (pending.length === 0) {
    scheduleDraw(30);
  } else {
    pending.forEach(function(img){
      img.addEventListener('load',  done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
    scheduleDraw(30); /* draw immediately; redraw when images load */
  }
}

/* Single ResizeObserver on bracketOuter */
if (typeof ResizeObserver !== 'undefined') {
  var _ro = new ResizeObserver(function(){ scheduleDraw(100); });
  var _outerEl = document.getElementById('bracketOuter');
  if (_outerEl) _ro.observe(_outerEl);
}

/* Single resize / orientation listeners */
window.addEventListener('resize',           function(){ scheduleDraw(150); });
window.addEventListener('orientationchange',function(){ scheduleDraw(350); });

/* Message bridge for parent window */
window.drawLines = function(){ scheduleDraw(60); };
window.addEventListener('message', function(e){
  if (e.data && (e.data.type === 'REDRAW_LINES' || e.data.type === 'UPDATE_DATA')) {
    scheduleDraw(100);
  }
});

/* Live match heartbeat (just logging) */
setTimeout(function(){
  if (document.querySelector('.match.live')) {
    setInterval(function(){ console.log('Live match active…'); }, 30000);
  }
}, 1000);

/* Cleanup */
window.addEventListener('beforeunload', function(){ clearTimeout(_drawTimer); });

/* ── Initial draw ── */
waitForImagesAndDraw();
</script>
</body>
</html>`;
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   HELPER — HTML escape
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function escHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#39;');
}
