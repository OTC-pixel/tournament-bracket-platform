import { useState, useEffect, useRef } from 'react';

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   MAIN CAROUSEL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
export default function Carousel({ events }) {
  const [current,   setCurrent]   = useState(0);
  const [paused,    setPaused]    = useState(false);
  const [animating, setAnimating] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!events?.length) return;
    clearInterval(intervalRef.current);
    if (!paused) {
      intervalRef.current = setInterval(
        () => goTo((current + 1) % events.length),
        6000,
      );
    }
    return () => clearInterval(intervalRef.current);
  }, [paused, events?.length, current]);

  function goTo(idx) {
    if (animating) return;
    setAnimating(true);
    setTimeout(() => { setCurrent(idx); setAnimating(false); }, 280);
  }

  if (!events?.length) {
    return (
      <div className="w-full bg-card border-b border-border py-6 text-center">
        <p className="text-muted-foreground text-sm">
          Live highlights will appear here as the tournament progresses
        </p>
      </div>
    );
  }

  const event = events[current];

  return (
    <div
      className="relative w-full overflow-hidden select-none"
      style={{ minHeight: '240px' }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setTimeout(() => setPaused(false), 2000)}
    >
      {/* Slide */}
      <div
        className="transition-opacity duration-300"
        style={{ opacity: animating ? 0 : 1 }}
      >
        <SlideContent event={event} />
      </div>

      {/* Arrow navigation */}
      {events.length > 1 && (
        <>
          <button
            onClick={() => goTo((current - 1 + events.length) % events.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200"
            style={{ background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.15)' }}
            aria-label="Previous"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M9 11L5 7l4-4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <button
            onClick={() => goTo((current + 1) % events.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200"
            style={{ background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.15)' }}
            aria-label="Next"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M5 3l4 4-4 4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </>
      )}

      {/* Dot indicators */}
      {events.length > 1 && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-20">
          {events.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className="rounded-full transition-all duration-300"
              style={{
                width:  i === current ? '22px' : '7px',
                height: '7px',
                background: i === current ? 'hsl(var(--gold))' : 'rgba(255,255,255,0.25)',
              }}
            />
          ))}
        </div>
      )}

      {/* Progress bar */}
      {!paused && (
        <div
          key={current}
          className="absolute bottom-0 left-0 h-0.5"
          style={{
            background: 'hsl(var(--gold))',
            opacity: 0.6,
            animation: 'carouselProgress 6s linear forwards',
          }}
        />
      )}

      <style>{`
        @keyframes carouselProgress { from { width: 0% } to { width: 100% } }
      `}</style>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   SLIDE DISPATCHER
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function SlideContent({ event }) {
  const { event_type, payload } = event;
  switch (event_type) {
    case 'TODAYS_MATCH':          return <MatchSlide payload={payload} type="battle"   />;
    case 'MATCH_RESULT':          return <MatchSlide payload={payload} type="result"   />;
    case 'UPCOMING_MATCH':        return <MatchSlide payload={payload} type="upcoming" />;
    case 'PARTICIPANT_QUALIFIED': return <ParticipantSlide payload={payload} type="qualified"  />;
    case 'PARTICIPANT_ELIMINATED':return <ParticipantSlide payload={payload} type="eliminated" />;
    case 'TEAM_ASSIGNED':         return <TeamAssignedSlide  payload={payload} />;
    case 'TOURNAMENT_CREATED':    return <TournamentSlide    payload={payload} />;
    case 'VENUE_UPDATED':         return <VenueSlide         payload={payload} />;
    default:                      return <DefaultSlide       payload={payload} />;
  }
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   AVATAR COLOR UTILITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const PALETTE = ['#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ef4444','#14b8a6'];
function avatarColor(name) {
  if (!name) return PALETTE[0];
  return PALETTE[(name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % PALETTE.length];
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   PORTRAIT PHOTO — hero image on slide sides
   Shows the participant's photo as a tall
   portrait panel, fading toward the center.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function PortraitPhoto({ photo, name, side, color }) {
  const [err, setErr] = useState(false);
  const bg = color || avatarColor(name);

  const fadeGrad = side === 'left'
    ? 'linear-gradient(to right, rgba(10,14,26,0.05) 0%, rgba(10,14,26,0.55) 65%, #0a0e1a 100%)'
    : 'linear-gradient(to left,  rgba(10,14,26,0.05) 0%, rgba(10,14,26,0.55) 65%, #0a0e1a 100%)';

  const colorGrad = side === 'left'
    ? `linear-gradient(to right, ${bg}55 0%, transparent 80%)`
    : `linear-gradient(to left,  ${bg}55 0%, transparent 80%)`;

  return (
    <div
      className="absolute top-0 bottom-0"
      style={{ [side]: 0, width: '38%', zIndex: 1 }}
    >
      {photo && !err ? (
        <>
          <img
            src={photo}
            alt={name || ''}
            onError={() => setErr(true)}
            className="w-full h-full object-cover"
            style={{ objectPosition: 'center top' }}
          />
          {/* Fade toward center */}
          <div className="absolute inset-0" style={{ background: fadeGrad }} />
        </>
      ) : (
        /* Fallback: colored gradient panel */
        <div className="w-full h-full" style={{ background: colorGrad }}>
          {name && (
            <div
              className="w-full h-full flex items-end pb-6"
              style={{ justifyContent: side === 'left' ? 'flex-start' : 'flex-end', paddingLeft: '16px', paddingRight: '16px' }}
            >
              <div
                className="rounded-full flex items-center justify-center font-black text-white"
                style={{
                  width: '64px', height: '64px', fontSize: '26px',
                  background: bg,
                  border: '3px solid rgba(255,255,255,0.2)',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                }}
              >
                {name[0].toUpperCase()}
              </div>
            </div>
          )}
        </div>
      )}
      {/* Bottom fade so name text overlays cleanly */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{ height: '70px', background: 'linear-gradient(to top, #0a0e1a 30%, transparent)' }}
      />
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   SMALL AVATAR (circle, for fallback / multi-owner)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function SmallAvatar({ photo, name, size = 'md' }) {
  const [err, setErr] = useState(false);
  const dim = size === 'sm' ? 32 : size === 'md' ? 44 : 56;
  const fs  = size === 'sm' ? 13 : size === 'md' ? 17 : 22;
  const initial = (name || '?')[0].toUpperCase();

  if (photo && !err) {
    return (
      <img
        src={photo}
        alt={name || ''}
        onError={() => setErr(true)}
        className="rounded-full object-cover flex-shrink-0"
        style={{
          width: dim, height: dim,
          border: '2.5px solid rgba(255,255,255,0.25)',
          boxShadow: '0 2px 12px rgba(0,0,0,0.5)',
        }}
      />
    );
  }
  return (
    <div
      className="rounded-full flex items-center justify-center font-black text-white flex-shrink-0"
      style={{
        width: dim, height: dim, fontSize: fs,
        background: avatarColor(name),
        border: '2.5px solid rgba(255,255,255,0.2)',
        boxShadow: '0 2px 12px rgba(0,0,0,0.5)',
      }}
    >
      {initial}
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   MATCH SLIDE (battle / result / upcoming)
   Layout mirrors the reference image:
   [portrait left] [center info] [portrait right]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function MatchSlide({ payload, type }) {
  const homeOwners = payload.home_owners
    || (payload.home_participant
        ? [{ name: payload.home_participant, photo: payload.home_participant_photo }]
        : []);
  const awayOwners = payload.away_owners
    || (payload.away_participant
        ? [{ name: payload.away_participant, photo: payload.away_participant_photo }]
        : []);

  const leftPhoto  = homeOwners[0]?.photo || null;
  const rightPhoto = awayOwners[0]?.photo || null;
  const leftName   = homeOwners[0]?.name  || '';
  const rightName  = awayOwners[0]?.name  || '';

  const homeWon = type === 'result' && payload.home_score > payload.away_score;
  const awayWon = type === 'result' && payload.away_score > payload.home_score;

  const BADGE = {
    battle:   "TODAY'S BATTLE",
    result:   'FULL TIME RESULT',
    upcoming: 'UPCOMING MATCH',
  };

  const kickoffStr = payload.kickoff_at
    ? new Date(payload.kickoff_at).toLocaleString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : null;

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ minHeight: '240px', background: '#0a0e1a' }}
    >
      {/* Participant portrait photos */}
      <PortraitPhoto photo={leftPhoto}  name={leftName}  side="left"  />
      <PortraitPhoto photo={rightPhoto} name={rightName} side="right" />

      {/* Center content — above the portraits (z-10) */}
      <div
        className="relative flex flex-col items-center justify-center gap-2 py-7 px-6"
        style={{ minHeight: '240px', zIndex: 10 }}
      >
        {/* Badge */}
        <div
          className="text-[10px] font-black tracking-[0.18em] uppercase px-3 py-1 rounded-full"
          style={{
            color: 'hsl(var(--gold))',
            background: 'rgba(245,158,11,0.12)',
            border: '1px solid rgba(245,158,11,0.35)',
          }}
        >
          {BADGE[type]}
        </div>

        {/* Team names row */}
        <div className="flex items-center gap-5 mt-1">
          {/* Home */}
          <div className="flex flex-col items-center gap-1 min-w-[72px] max-w-[100px]">
            {payload.home_logo && (
              <img
                src={payload.home_logo}
                alt={payload.home_team || ''}
                className="object-contain drop-shadow-lg"
                style={{ width: 36, height: 36 }}
                onError={e => (e.target.style.display = 'none')}
              />
            )}
            <span
              className="font-black text-sm uppercase tracking-wide text-center leading-tight"
              style={{ color: homeWon ? 'hsl(var(--gold))' : '#f1f5f9', textShadow: '0 1px 8px rgba(0,0,0,0.8)' }}
            >
              {payload.home_team || '??'}
            </span>
            {/* Extra owners */}
            {homeOwners.length > 1 && (
              <div className="flex gap-1 mt-0.5">
                {homeOwners.slice(0, 3).map((o, i) => (
                  <SmallAvatar key={i} photo={o.photo} name={o.name} size="sm" />
                ))}
              </div>
            )}
          </div>

          {/* Score / VS */}
          <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
            {type === 'result' ? (
              <>
                <div className="flex items-center gap-1">
                  <div
                    className="font-black text-4xl px-3 py-1.5 rounded-lg leading-none"
                    style={{
                      background: homeWon ? 'hsl(var(--gold))' : 'rgba(255,255,255,0.08)',
                      color:      homeWon ? '#000' : '#fff',
                      textShadow: 'none',
                    }}
                  >
                    {payload.home_score ?? 0}
                  </div>
                  <div className="text-slate-600 font-black text-xl">:</div>
                  <div
                    className="font-black text-4xl px-3 py-1.5 rounded-lg leading-none"
                    style={{
                      background: awayWon ? 'hsl(var(--gold))' : 'rgba(255,255,255,0.08)',
                      color:      awayWon ? '#000' : '#fff',
                    }}
                  >
                    {payload.away_score ?? 0}
                  </div>
                </div>
                {payload.home_score_pen != null && (
                  <div className="text-xs text-slate-500 font-semibold">
                    ({payload.home_score_pen} – {payload.away_score_pen} pens)
                  </div>
                )}
              </>
            ) : (
              <div
                className="text-3xl font-black"
                style={{ color: 'rgba(255,255,255,0.35)', letterSpacing: '-0.02em' }}
              >
                vs.
              </div>
            )}
            {payload.stage && (
              <div className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.35)' }}>
                {payload.stage.replace(/_/g, ' ')}
              </div>
            )}
            {kickoffStr && type !== 'result' && (
              <div className="text-[10px] font-semibold" style={{ color: 'hsl(var(--gold))' }}>
                {kickoffStr}
              </div>
            )}
          </div>

          {/* Away */}
          <div className="flex flex-col items-center gap-1 min-w-[72px] max-w-[100px]">
            {payload.away_logo && (
              <img
                src={payload.away_logo}
                alt={payload.away_team || ''}
                className="object-contain drop-shadow-lg"
                style={{ width: 36, height: 36 }}
                onError={e => (e.target.style.display = 'none')}
              />
            )}
            <span
              className="font-black text-sm uppercase tracking-wide text-center leading-tight"
              style={{ color: awayWon ? 'hsl(var(--gold))' : '#f1f5f9', textShadow: '0 1px 8px rgba(0,0,0,0.8)' }}
            >
              {payload.away_team || '??'}
            </span>
            {awayOwners.length > 1 && (
              <div className="flex gap-1 mt-0.5">
                {awayOwners.slice(0, 3).map((o, i) => (
                  <SmallAvatar key={i} photo={o.photo} name={o.name} size="sm" />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Participant names strip */}
        {(leftName || rightName) && (
          <div className="flex items-center justify-between w-full max-w-xs mt-1 px-1">
            <span className="text-[10px] font-bold text-white/40 truncate max-w-[100px]">{leftName}</span>
            <span className="text-[10px] font-bold text-white/40 truncate max-w-[100px] text-right">{rightName}</span>
          </div>
        )}

        {/* Winner advances tag */}
        {type === 'result' && (homeWon || awayWon) && (
          <div
            className="text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded"
            style={{ color: 'hsl(var(--live))', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)' }}
          >
            {homeWon ? (payload.home_team || 'Home') : (payload.away_team || 'Away')} advances
          </div>
        )}
      </div>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   PARTICIPANT QUALIFIED / ELIMINATED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function ParticipantSlide({ payload, type }) {
  const isQualified = type === 'qualified';
  const photo = payload.participant_photo || null;
  const name  = payload.participant_name  || '';

  const accentColor = isQualified ? '#22c55e' : '#ef4444';
  const bgGrad = isQualified
    ? 'linear-gradient(135deg, #064e3b 0%, #0a0e1a 50%, #052e16 100%)'
    : 'linear-gradient(135deg, #450a0a 0%, #0a0e1a 50%, #2d0a0a 100%)';

  return (
    <div className="relative w-full overflow-hidden" style={{ minHeight: '240px', background: '#0a0e1a' }}>
      {/* Background */}
      <div className="absolute inset-0" style={{ background: bgGrad }} />

      {/* Large portrait photo behind content */}
      {photo && (
        <div className="absolute inset-0 flex justify-center" style={{ zIndex: 1 }}>
          <img
            src={photo}
            alt={name}
            className="h-full object-cover"
            style={{ objectPosition: 'center top', maxWidth: '50%', opacity: 0.5 }}
            onError={e => (e.target.style.display = 'none')}
          />
          {/* Fade overlay */}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #0a0e1a 10%, transparent 60%, #0a0e1a 100%)' }} />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to right, #0a0e1a 5%, transparent 30%, transparent 70%, #0a0e1a 95%)' }} />
        </div>
      )}

      {/* Content */}
      <div
        className="relative flex flex-col items-center justify-center gap-3 py-8 px-6"
        style={{ minHeight: '240px', zIndex: 10 }}
      >
        <div
          className="text-[10px] font-black tracking-[0.18em] uppercase px-3 py-1 rounded-full"
          style={{ color: accentColor, background: `${accentColor}18`, border: `1px solid ${accentColor}40` }}
        >
          {isQualified ? 'PARTICIPANT QUALIFIED' : 'PARTICIPANT ELIMINATED'}
        </div>

        <SmallAvatar photo={photo} name={name} size="lg" />

        <div
          className="font-black text-2xl uppercase tracking-wide text-center"
          style={{
            color: isQualified ? '#fff' : 'rgba(255,255,255,0.5)',
            textDecoration: isQualified ? 'none' : 'line-through',
            textShadow: '0 2px 12px rgba(0,0,0,0.8)',
          }}
        >
          {name}
        </div>

        {payload.team_logo && (
          <img
            src={payload.team_logo}
            alt=""
            className="object-contain opacity-70"
            style={{ width: 32, height: 32 }}
            onError={e => (e.target.style.display = 'none')}
          />
        )}

        <div
          className="text-sm font-semibold text-center"
          style={{ color: isQualified ? 'hsl(var(--gold))' : 'rgba(255,255,255,0.3)' }}
        >
          {isQualified
            ? `Advances to the ${(payload.stage || '').replace(/_/g, ' ')}`
            : `Eliminated in the ${(payload.stage || '').replace(/_/g, ' ')}`}
        </div>
      </div>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   TEAM ASSIGNED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function TeamAssignedSlide({ payload }) {
  const photo = payload.participant_photo || null;
  const name  = payload.participant_name  || '';

  return (
    <div className="relative w-full overflow-hidden" style={{ minHeight: '240px', background: '#0a0e1a' }}>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #0a0e1a 60%, #312e81 100%)' }} />

      {/* Portrait photo */}
      {photo && (
        <div className="absolute inset-0 flex justify-center" style={{ zIndex: 1 }}>
          <img
            src={photo} alt={name}
            className="h-full object-cover"
            style={{ objectPosition: 'center top', maxWidth: '50%', opacity: 0.45 }}
            onError={e => (e.target.style.display = 'none')}
          />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #0a0e1a 10%, transparent 55%, #0a0e1a 100%)' }} />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to right, #0a0e1a 5%, transparent 30%, transparent 70%, #0a0e1a 95%)' }} />
        </div>
      )}

      <div
        className="relative flex flex-col items-center justify-center gap-3 py-8 px-6"
        style={{ minHeight: '240px', zIndex: 10 }}
      >
        <div
          className="text-[10px] font-black tracking-[0.18em] uppercase px-3 py-1 rounded-full"
          style={{ color: '#818cf8', background: 'rgba(129,140,248,0.12)', border: '1px solid rgba(129,140,248,0.3)' }}
        >
          TEAM ASSIGNED
        </div>
        <SmallAvatar photo={photo} name={name} size="lg" />
        <div className="font-black text-2xl text-white" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}>{name}</div>
        <div className="flex items-center gap-2">
          {payload.team_logo && (
            <img src={payload.team_logo} alt="" className="object-contain" style={{ width: 30, height: 30 }} onError={e => (e.target.style.display = 'none')} />
          )}
          <span className="font-black text-lg" style={{ color: 'hsl(var(--gold))' }}>{payload.team_name}</span>
        </div>
      </div>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   TOURNAMENT CREATED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function TournamentSlide({ payload }) {
  return (
    <div className="relative w-full overflow-hidden" style={{ minHeight: '240px' }}>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #1a1a2e 0%, #0a0e1a 60%, #1a1a2e 100%)' }} />
      <div
        className="relative flex flex-col items-center justify-center gap-3 py-10 px-6"
        style={{ minHeight: '240px', zIndex: 10 }}
      >
        <div
          className="text-[10px] font-black tracking-[0.18em] uppercase px-3 py-1 rounded-full"
          style={{ color: 'hsl(var(--gold))', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)' }}
        >
          TOURNAMENT ANNOUNCED
        </div>
        <div className="font-black text-2xl text-white text-center uppercase tracking-wide" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}>
          {payload.name}
        </div>
        <div className="text-sm text-white/40 font-semibold">
          {payload.team_count} teams ·{' '}
          <span style={{ color: 'hsl(var(--gold))' }}>
            {(payload.starting_stage || '').replace(/_/g, ' ')}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   VENUE UPDATED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function VenueSlide({ payload }) {
  return (
    <div className="relative w-full overflow-hidden" style={{ minHeight: '240px' }}>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #0a0e1a 100%)' }} />
      <div
        className="relative flex flex-col items-center justify-center gap-3 py-10 px-6"
        style={{ minHeight: '240px', zIndex: 10 }}
      >
        <div
          className="text-[10px] font-black tracking-[0.18em] uppercase px-3 py-1 rounded-full"
          style={{ color: '#a78bfa', background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)' }}
        >
          VENUE UPDATE
        </div>
        <div className="font-black text-xl text-white" style={{ textShadow: '0 2px 12px rgba(0,0,0,0.8)' }}>
          {(payload.stage || '').replace(/_/g, ' ')}
        </div>
        <div className="font-bold text-xl" style={{ color: 'hsl(var(--gold))' }}>{payload.venue_name}</div>
        {payload.city && <div className="text-sm text-white/40 font-semibold">{payload.city}</div>}
      </div>
    </div>
  );
}

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   DEFAULT FALLBACK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
function DefaultSlide({ payload }) {
  return (
    <div className="relative w-full overflow-hidden" style={{ minHeight: '240px' }}>
      <div className="absolute inset-0 bg-card" />
      <div
        className="relative flex flex-col items-center justify-center gap-2 py-10"
        style={{ minHeight: '240px', zIndex: 10 }}
      >
        <div className="text-muted-foreground text-sm font-semibold">Tournament Update</div>
      </div>
    </div>
  );
}