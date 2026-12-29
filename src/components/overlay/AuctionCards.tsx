import type { LastSeasonRecords } from "@/lib/last-season-records";
import type { TeamLimit } from "@/lib/max-bid";

// Sizes are in rem because the overlay scales the root font with the stream size.

const DEFAULT_TEAM_COLOR = "#475569";
const CARD = "overflow-hidden border border-amber-200 bg-white text-slate-900 shadow-2xl";
const LABEL = "font-bold uppercase leading-none tracking-widest";

export type OverlayTeam = {
  id: string;
  name: string;
  logo_url: string | null;
  color_theme: string | null;
  purse_remaining: number | null;
};

export type OverlayPlayer = {
  id: string;
  full_name: string;
  photo_url: string | null;
  auction_status: string | null;
  base_price: number | null;
  team_id: string | null;
  sold_price: number | null;
};

const formatNumber = (value: number | null | undefined) => (value ?? 0).toLocaleString("en-IN");

const formatMaxBid = (maxBid: number | null) =>
  maxBid === null ? "Squad full" : `Max bid ${formatNumber(maxBid)}`;

const formatPlayers = (count: number) => `${count} ${count === 1 ? "player" : "players"}`;

function PlayerPhoto({ player, className }: { player: OverlayPlayer; className: string }) {
  const hasPhoto = player.photo_url && player.photo_url !== "placeholder";
  return (
    <div className={`shrink-0 overflow-hidden bg-slate-200 ${className}`}>
      {hasPhoto ? (
        <img src={player.photo_url!} alt="" className="h-full w-full object-cover object-top" />
      ) : (
        <img src="/evl-logo.png" alt="" className="h-full w-full object-contain p-[12%]" />
      )}
    </div>
  );
}

function TeamLogo({ team, className }: { team: OverlayTeam; className: string }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center bg-white ${className}`}
      style={{ borderBottomColor: team.color_theme || DEFAULT_TEAM_COLOR }}
    >
      {team.logo_url ? (
        <img src={team.logo_url} alt="" className="h-full w-full object-contain p-1" />
      ) : (
        <span className="text-4xl font-bold">{team.name.charAt(0)}</span>
      )}
    </div>
  );
}

export function StatusTag({ paused }: { paused: boolean }) {
  return (
    <div className="absolute left-[3.75rem] top-8 flex h-12 items-center rounded-2xl border border-amber-200 bg-white pl-2.5 pr-1.5 font-bold text-slate-900 shadow-xl">
      <img src="/evl-logo.png" alt="" className="h-[2.6rem]" />
      <span className="pl-2 pr-3.5 text-[1.3rem] italic">EVL AUCTION</span>
      <span
        className={`rounded-lg px-3 py-1.5 text-[1.05rem] leading-tight tracking-wider text-white ${
          paused ? "bg-slate-700" : "bg-red-600"
        }`}
      >
        {paused ? "PAUSED" : "LIVE"}
      </span>
    </div>
  );
}

export function BiddingBar({
  player,
  bid,
  team,
  maxBid,
}: {
  player: OverlayPlayer;
  bid: number;
  team: OverlayTeam | null;
  /** The leading team's limit, or null once its squad is full. */
  maxBid: number | null;
}) {
  return (
    <div className={`absolute inset-x-[3.75rem] bottom-8 flex h-[7.5rem] rounded-2xl ${CARD}`}>
      <PlayerPhoto player={player} className="w-[7.5rem]" />
      <div className="flex min-w-0 flex-1 flex-col justify-center px-6">
        <div
          className={`line-clamp-2 font-bold uppercase ${
            player.full_name.length > 18 ? "text-[1.8rem] leading-[1.85rem]" : "text-[2.6rem] leading-tight"
          }`}
        >
          {player.full_name}
        </div>
        <div className="text-[1.25rem] font-bold leading-tight text-orange-700">
          BASE {formatNumber(player.base_price)}
        </div>
      </div>
      <div className="flex w-[15rem] shrink-0 flex-col items-center justify-center bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 text-slate-950">
        <div className={`text-base ${LABEL}`}>{team ? "Current bid" : "Starting bid"}</div>
        <div key={bid} className="overlay-pop text-[4.1rem] font-bold leading-[3.9rem] tabular-nums">
          {formatNumber(bid)}
        </div>
      </div>
      {team ? (
        <>
          <div className="flex w-[17rem] shrink-0 flex-col items-end justify-center px-4 text-right">
            <div className={`text-base text-slate-600 ${LABEL}`}>Leading</div>
            <div
              className={`line-clamp-2 font-bold uppercase ${
                team.name.length > 14 ? "text-[1.6rem] leading-[1.65rem]" : "text-[2.1rem] leading-tight"
              }`}
            >
              {team.name}
            </div>
            <div className="text-[1.25rem] font-bold leading-tight text-orange-700">
              {formatNumber(team.purse_remaining)} LEFT
            </div>
            <div className="text-[1.25rem] font-bold uppercase leading-tight">
              {formatMaxBid(maxBid)}
            </div>
          </div>
          <TeamLogo
            team={team}
            className="w-[7.5rem] border-b-[0.45rem] border-l border-l-slate-200"
          />
        </>
      ) : (
        <div className="flex w-[24.5rem] shrink-0 items-center justify-center text-[1.8rem] font-bold uppercase text-slate-500">
          No bids yet
        </div>
      )}
    </div>
  );
}

function StripFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="shrink-0 border-l border-slate-700 px-6">
      <div className={`text-[0.95rem] text-slate-300 ${LABEL}`}>{label}</div>
      <div className="text-[1.7rem] font-bold leading-[1.8rem] tabular-nums">{value}</div>
    </div>
  );
}

/** Sits just above the bidding bar. The finish and record are the team's, not the player's. */
export function LastSeasonStrip({
  playerId,
  records,
}: {
  playerId: string;
  records: LastSeasonRecords;
}) {
  const player = records.players[playerId];
  const team = player && records.teams[player.team_id];
  const strip =
    "absolute bottom-[10.1rem] left-[3.75rem] flex h-[4.1rem] items-center overflow-hidden rounded-2xl bg-slate-900 text-white shadow-xl";
  const season = (
    <div className="shrink-0 px-[1.4rem] text-[1.7rem] font-bold italic text-amber-400">
      {records.season}
    </div>
  );

  if (!team) {
    return (
      <div className={strip}>
        {season}
        <div className="pr-6 text-[1.6rem] font-bold">Did not play</div>
      </div>
    );
  }

  return (
    <div className={`${strip} right-[3.75rem]`}>
      {season}
      {team.logo_url && (
        <img src={team.logo_url} alt="" className="h-full w-[4.1rem] shrink-0 bg-white object-contain p-0.5" />
      )}
      <div className="min-w-0 flex-1 truncate px-4 text-[1.8rem] font-bold uppercase">{team.name}</div>
      <StripFact label="Team finish" value={team.finish} />
      <StripFact label="Team record" value={`Won ${team.won}, lost ${team.lost}`} />
      {player.sold_price !== null && (
        <StripFact label="Player sold for" value={formatNumber(player.sold_price)} />
      )}
    </div>
  );
}

export function SoldCard({
  player,
  price,
  team,
  playerCount,
  pointsLeft,
}: {
  player: OverlayPlayer;
  price: number;
  team: OverlayTeam;
  playerCount: number;
  pointsLeft: number;
}) {
  return (
    <div className={`absolute inset-x-0 bottom-[3.75rem] mx-auto w-[61.25rem] rounded-3xl ${CARD}`}>
      <div className="flex h-[20.25rem]">
        <PlayerPhoto player={player} className="w-[19.4rem]" />
        <div className="flex min-w-0 flex-1 flex-col justify-center pl-9 pr-8">
          <div className="text-[3.5rem] font-bold italic leading-none">
            <span className="pr-2 text-gradient-cyan-blue">SOLD</span>
          </div>
          <div
            className={`line-clamp-2 font-bold uppercase ${
              player.full_name.length > 17 ? "text-[2.5rem] leading-[2.6rem]" : "text-[4rem] leading-[4.2rem]"
            }`}
          >
            {player.full_name}
          </div>
          <div className="mt-4 flex items-center gap-4">
            <TeamLogo
              team={team}
              className="h-[7.75rem] w-[7.75rem] overflow-hidden rounded-2xl border border-b-[0.45rem] border-slate-200"
            />
            <div className="min-w-0 flex-1">
              <div className={`text-base text-slate-600 ${LABEL}`}>To</div>
              <div
                className={`line-clamp-3 break-words font-bold uppercase ${
                  team.name.length > 9 ? "text-[2.1rem] leading-[2.2rem]" : "text-[2.75rem] leading-tight"
                }`}
              >
                {team.name}
              </div>
            </div>
            <div className="shrink-0 rounded-2xl bg-slate-900 px-5 pb-2 pt-4 text-center">
              <div className={`text-base text-amber-400 ${LABEL}`}>For</div>
              <div className="text-[4.1rem] font-bold leading-[4.1rem] text-white tabular-nums">
                {formatNumber(price)}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-gradient-to-r from-amber-400 via-amber-400 to-orange-500 px-4 py-2.5 text-center text-[1.75rem] font-bold leading-tight text-slate-950">
        {team.name}: {formatPlayers(playerCount)}, {formatNumber(pointsLeft)} points left
      </div>
    </div>
  );
}

export function UnsoldCard({ player }: { player: OverlayPlayer }) {
  return (
    <div
      className={`absolute inset-x-0 bottom-[3.75rem] mx-auto flex h-[11.25rem] w-fit min-w-[40rem] max-w-[60rem] rounded-3xl ${CARD}`}
    >
      <PlayerPhoto player={player} className="w-[11.25rem] grayscale" />
      <div className="flex min-w-0 flex-col justify-center px-8">
        <div className="text-[2.25rem] font-bold italic leading-none text-slate-500">UNSOLD</div>
        <div className="line-clamp-2 text-[3.4rem] font-bold uppercase leading-[3.5rem]">
          {player.full_name}
        </div>
      </div>
    </div>
  );
}

export function PointsLeftBoard({
  teams,
  teamLimits,
  squadSize,
}: {
  teams: OverlayTeam[];
  teamLimits: Map<string, TeamLimit>;
  squadSize: number;
}) {
  return (
    <div className={`absolute inset-x-[3.75rem] bottom-8 rounded-2xl px-3 pb-3 pt-2.5 ${CARD}`}>
      <div className="mb-2 ml-1 text-[1.2rem] font-bold italic leading-none">POINTS LEFT</div>
      {/* Seven in a row, so 14 teams take two short rows and leave the camera in view. */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {teams.map((team) => (
          <div
            key={team.id}
            className="w-[9.75rem] overflow-hidden rounded-lg border border-b-[0.25rem] border-amber-200 bg-amber-50"
            style={{ borderBottomColor: team.color_theme || DEFAULT_TEAM_COLOR }}
          >
            <div className="truncate px-1.5 pt-1 text-[0.85rem] font-bold uppercase leading-none">
              {team.name}
            </div>
            <div className="flex items-center gap-1.5 px-1.5 py-1">
              <TeamLogo team={team} className="h-[2.6rem] w-[2.6rem] overflow-hidden rounded-md" />
              <div className="min-w-0 whitespace-nowrap">
                <div className="text-[1.4rem] font-bold leading-none tabular-nums">
                  {formatNumber(team.purse_remaining)}
                </div>
                <div className="text-[0.9rem] font-bold leading-none">
                  {formatMaxBid(teamLimits.get(team.id)?.maxBid ?? null)}
                </div>
                <div className="mt-0.5 text-[0.8rem] font-semibold leading-none text-slate-600">
                  {teamLimits.get(team.id)?.playerCount ?? 0} of {squadSize} players
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
