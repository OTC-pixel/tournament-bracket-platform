import MatchCard from './MatchCard';

export default function BracketRound({ stage, slots }) {
  const label = stage.replace(/_/g, ' ');

  return (
    <div className="flex flex-col items-center gap-2 min-w-[200px]">
      {/* Round header */}
      <div className="text-center mb-4">
        <div className="text-gold text-xs font-bold tracking-widest">{label}</div>
        <div className="text-slate-600 text-xs">{slots.length} match{slots.length !== 1 ? 'es' : ''}</div>
      </div>

      {/* Slots — vertically spaced to align with connectors */}
      <div className="flex flex-col gap-6">
        {slots.map(slot => (
          <MatchCard key={slot.id} slot={slot} />
        ))}
      </div>
    </div>
  );
}