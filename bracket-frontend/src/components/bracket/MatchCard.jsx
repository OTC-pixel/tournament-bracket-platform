export default function MatchCard({ slot, onClick }) {
  const { home_team, away_team, winner, match, home_label, away_label } = slot;

  const isLive      = match?.status === 'live';
  const isFinished  = match?.status === 'finished';
  const homeName    = home_team?.name || home_label || '??';
  const awayName    = away_team?.name || away_label || '??';
  const homeEmpty   = !home_team;
  const awayEmpty   = !away_team;
  const homeWon     = winner?.id === home_team?.id;
  const awayWon     = winner?.id === away_team?.id;

  return (
    <div
      onClick={onClick}
      className={`w-48 rounded-xl border overflow-hidden cursor-pointer transition-all hover:scale-105 ${
        isLive
          ? 'border-live shadow-lg shadow-live/20'
          : isFinished
          ? 'border-border'
          : 'border-border'
      }`}
    >
      {/* Live indicator */}
      {isLive && (
        <div className="bg-live/20 px-3 py-1 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 bg-live rounded-full animate-pulse" />
          <span className="text-live text-xs font-bold">LIVE</span>
          <span className="text-live text-xs ml-auto font-bold">
            {match.home_score ?? 0} - {match.away_score ?? 0}
          </span>
        </div>
      )}

      {/* Home Team */}
      <TeamRow
        team={home_team}
        label={homeName}
        empty={homeEmpty}
        won={homeWon}
        lost={isFinished && !homeWon && !!winner}
        score={isFinished || isLive ? match?.home_score : null}
      />

      {/* Divider */}
      <div className="h-px bg-border mx-2" />

      {/* Away Team */}
      <TeamRow
        team={away_team}
        label={awayName}
        empty={awayEmpty}
        won={awayWon}
        lost={isFinished && !awayWon && !!winner}
        score={isFinished || isLive ? match?.away_score : null}
      />

      {/* Venue */}
      {slot.match?.venue && (
        <div className="bg-navy/50 px-3 py-1 text-slate-500 text-xs truncate">
          📍 {slot.match.venue}
        </div>
      )}
    </div>
  );
}

function TeamRow({ team, label, empty, won, lost, score }) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2.5 ${
      won  ? 'bg-gold/10' :
      lost ? 'bg-navy/60 opacity-50' :
      empty ? 'bg-navy/30' : 'bg-card'
    }`}>
      {/* Logo or placeholder */}
      {team?.logo_url ? (
        <img src={team.logo_url} alt={team.name} className="w-5 h-5 object-contain flex-shrink-0" />
      ) : (
        <div className={`w-5 h-5 rounded-full flex-shrink-0 ${empty ? 'bg-border/40' : 'bg-border'}`} />
      )}

      {/* Name */}
      <span className={`text-xs font-medium flex-1 truncate ${
        empty ? 'text-slate-600' :
        won   ? 'text-gold font-bold' :
        lost  ? 'text-slate-500 line-through' :
        'text-slate-200'
      }`}>
        {label}
      </span>

      {/* Score */}
      {score != null && (
        <span className={`text-xs font-bold flex-shrink-0 ${won ? 'text-gold' : 'text-slate-400'}`}>
          {score}
        </span>
      )}

      {/* Winner crown */}
      {won && <span className="text-xs flex-shrink-0">👑</span>}
    </div>
  );
}