export type DisplayTeam = {
  id: string;
  name: string;
  logo_url: string | null;
  color_theme: string | null;
  pointsLeft: number;
  playerCount: number;
  /** Null once the squad is full. */
  maxBid: number | null;
};

export function TeamLogo({ team, className }: { team: DisplayTeam; className: string }) {
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-xl border border-slate-200 border-b-[0.3rem] bg-white ${className}`}
      style={{ borderBottomColor: team.color_theme || "#475569" }}
    >
      {team.logo_url ? (
        <img src={team.logo_url} alt="" className="h-full w-full object-contain p-[0.15rem]" />
      ) : (
        <span className="flex h-full items-center justify-center text-[1.5rem] font-bold">
          {team.name.charAt(0)}
        </span>
      )}
    </div>
  );
}

const formatMaxBid = (maxBid: number | null) =>
  maxBid === null ? "Squad full" : `Max bid ${maxBid.toLocaleString("en-IN")}`;

/** Every team beside the player on the block. Rows share the height, so none is ever cut off. */
export function TeamPointsPanel({
  teams,
  squadSize,
  highlightedId,
}: {
  teams: DisplayTeam[];
  squadSize: number;
  highlightedId: string | null;
}) {
  return (
    <section className="flex h-full flex-col rounded-3xl border border-amber-200 bg-white p-4 shadow-xl">
      <h2 className="mb-3 text-[1.6rem] font-bold uppercase italic leading-none">Points left</h2>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-2">
        {teams.map((team) => (
          <div
            key={team.id}
            className={`flex min-w-0 items-center gap-2 rounded-2xl border px-1.5 transition-colors duration-300 ${
              team.id === highlightedId
                ? "border-orange-500 bg-gradient-to-r from-amber-400 to-orange-500"
                : "border-amber-200 bg-amber-50/60"
            }`}
          >
            <TeamLogo team={team} className="h-[3rem] w-[3rem]" />
            <div className="min-w-0 leading-none">
              <div className="truncate text-[0.9rem] font-bold uppercase">{team.name}</div>
              <div className="flex items-baseline gap-1.5 text-[1.75rem] font-bold leading-[1.05] tabular-nums">
                {team.pointsLeft.toLocaleString("en-IN")}
                <span className="text-[1rem] font-semibold text-slate-700">
                  {team.playerCount}/{squadSize}
                </span>
              </div>
              <div className="whitespace-nowrap text-[0.95rem] font-bold">{formatMaxBid(team.maxBid)}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The full-width version for the wait between two players. */
export function TeamPointsBoard({ teams, squadSize }: { teams: DisplayTeam[]; squadSize: number }) {
  return (
    <section className="flex h-full flex-col rounded-3xl border border-amber-200 bg-white p-6 shadow-xl">
      <h2 className="mb-4 text-[2.2rem] font-bold uppercase italic leading-none">Points left</h2>
      <div className="flex min-h-0 flex-1 flex-wrap content-stretch justify-center gap-3">
        {teams.map((team) => (
          <div
            key={team.id}
            className="flex w-[calc((100%-3rem)/5)] min-w-0 items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 px-3"
          >
            <TeamLogo team={team} className="h-[5rem] w-[5rem]" />
            <div className="min-w-0 leading-none">
              <div className="text-[1.05rem] font-bold uppercase">{team.name}</div>
              <div className="my-1 text-[2.1rem] font-bold leading-none tabular-nums">
                {team.pointsLeft.toLocaleString("en-IN")}
              </div>
              <div className="whitespace-nowrap text-[1.05rem] font-bold">{formatMaxBid(team.maxBid)}</div>
              <div className="mt-0.5 text-[1rem] font-semibold text-slate-700">
                {team.playerCount} of {squadSize} players
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
