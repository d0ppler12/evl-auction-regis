"use client";

export type PlayerOption = { id: string; full_name: string; wing_building: string | null };

const getWords = (name: string) =>
  name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length > 2);

/** Picks the owner's own player record, which decides whose profile shows the shortlist. */
export default function OwnerPlayerSelect({
  ownerName,
  players,
  value,
  onChange,
}: {
  ownerName: string;
  players: PlayerOption[];
  value: string;
  onChange: (playerId: string) => void;
}) {
  const words = getWords(ownerName);
  const isSimilar = (p: PlayerOption) => getWords(p.full_name).some((w) => words.includes(w));
  const similar = players.filter(isSimilar);
  const others = players.filter((p) => !isSimilar(p));

  const renderOption = (p: PlayerOption) => (
    <option key={p.id} value={p.id}>
      {p.full_name.trim()}
      {p.wing_building ? ` (${p.wing_building})` : ""}
    </option>
  );

  return (
    <label className="block mb-4">
      <span className="block text-xs font-bold text-slate-600 mb-1.5">
        Owner&apos;s player profile (for their private shortlist)
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-orange-500"
      >
        <option value="">Not set</option>
        {similar.length > 0 && (
          <optgroup label="Similar names">{similar.map(renderOption)}</optgroup>
        )}
        <optgroup label="All other players">{others.map(renderOption)}</optgroup>
      </select>
    </label>
  );
}
