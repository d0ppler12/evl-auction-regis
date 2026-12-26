import { motion } from "framer-motion";
import { TeamLogo, type DisplayTeam } from "./TeamPoints";

export type DisplayPlayer = {
  id: string;
  full_name: string;
  photo_url: string | null;
  wing_building: string | null;
  base_price: number | null;
};

const formatPoints = (n: number) => n.toLocaleString("en-US");

function PlayerPhoto({ player, muted = false }: { player: DisplayPlayer; muted?: boolean }) {
  const hasPhoto = player.photo_url && player.photo_url !== "placeholder";
  return (
    <div className="relative w-[20rem] shrink-0 bg-amber-50">
      {hasPhoto ? (
        <img
          src={player.photo_url!}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover object-top ${muted ? "grayscale" : ""}`}
        />
      ) : (
        <span className="flex h-full items-center justify-center text-[9rem] font-bold text-amber-300">
          {player.full_name.charAt(0)}
        </span>
      )}
    </div>
  );
}

function StageCard({ children }: { children: React.ReactNode }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex h-full overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-xl"
    >
      {children}
    </motion.section>
  );
}

function PlayerName({ name }: { name: string }) {
  return (
    <h1 className="line-clamp-2 break-words text-[3.6rem] font-bold uppercase leading-[0.95]">
      {name}
    </h1>
  );
}

function getCall(seconds: number) {
  if (seconds <= 5) return "Last call";
  if (seconds <= 12) return "Going twice";
  if (seconds <= 20) return "Going once";
  return "Bidding open";
}

export function BiddingStage({
  player,
  bid,
  leadingTeam,
  secondsLeft,
  isPaused,
}: {
  player: DisplayPlayer;
  bid: number;
  leadingTeam: DisplayTeam | null;
  secondsLeft: number;
  isPaused: boolean;
}) {
  const isUrgent = !isPaused && secondsLeft <= 5;
  return (
    <StageCard>
      <PlayerPhoto player={player} />
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <div>
          <PlayerName name={player.full_name} />
          <p className="mt-2 text-[1.5rem] font-bold uppercase text-orange-700">
            {player.wing_building && <span>{player.wing_building} · </span>}
            Base {formatPoints(player.base_price ?? 0)}
          </p>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950">
          <p className="text-[1.6rem] font-bold uppercase leading-none tracking-widest">
            {leadingTeam ? "Current bid" : "Opening bid"}
          </p>
          <motion.p
            key={bid}
            initial={{ scale: 1.12 }}
            animate={{ scale: 1 }}
            className="text-[7rem] font-bold leading-[0.95] tabular-nums"
          >
            {formatPoints(bid)}
          </motion.p>
        </div>

        <div className="flex h-[7.5rem] items-center gap-4 rounded-2xl border border-amber-200 px-4">
          {leadingTeam ? (
            <>
              <TeamLogo team={leadingTeam} className="h-[5.75rem] w-[5.75rem]" />
              <div className="min-w-0 leading-none">
                <p className="text-[1.2rem] font-bold uppercase tracking-widest text-slate-600">Leading</p>
                <p className="my-1 text-[2rem] font-bold uppercase leading-[0.95]">{leadingTeam.name}</p>
                <p className="text-[1.3rem] font-bold text-orange-700">
                  {formatPoints(leadingTeam.pointsLeft)} left after this bid
                </p>
              </div>
            </>
          ) : (
            <p className="text-[2rem] font-bold uppercase text-slate-600">Waiting for the first bid</p>
          )}
        </div>

        <div
          className={`flex h-[4.5rem] items-center justify-between rounded-2xl px-5 text-white transition-colors ${
            isUrgent ? "bg-red-600" : "bg-slate-900"
          }`}
        >
          <span className="text-[1.9rem] font-bold uppercase italic">
            {isPaused ? "Bidding paused" : getCall(secondsLeft)}
          </span>
          {!isPaused && (
            <span className="text-[3rem] font-bold leading-none tabular-nums">{secondsLeft}</span>
          )}
        </div>
      </div>
    </StageCard>
  );
}

export function SoldStage({
  player,
  price,
  team,
}: {
  player: DisplayPlayer;
  price: number;
  team: DisplayTeam | null;
}) {
  return (
    <StageCard>
      <PlayerPhoto player={player} />
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 p-6">
        <div>
          <motion.p
            initial={{ scale: 1.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.35 }}
            className="w-fit origin-left pr-4 text-[7.5rem] font-bold uppercase italic leading-[0.9] text-gradient-cyan-blue"
          >
            Sold
          </motion.p>
          <PlayerName name={player.full_name} />
        </div>
        {team && (
          <div className="flex items-center gap-5">
            <TeamLogo team={team} className="h-[10rem] w-[10rem]" />
            <div className="min-w-0">
              <p className="text-[1.4rem] font-bold uppercase leading-none tracking-widest text-slate-600">To</p>
              <p className="text-[3rem] font-bold uppercase leading-[0.95]">{team.name}</p>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-6 py-3">
          <span className="text-[1.8rem] font-bold uppercase tracking-widest text-amber-400">For</span>
          <span className="text-[6rem] font-bold leading-none text-white tabular-nums">{formatPoints(price)}</span>
        </div>
      </div>
    </StageCard>
  );
}

export function UnsoldStage({ player }: { player: DisplayPlayer }) {
  return (
    <StageCard>
      <PlayerPhoto player={player} muted />
      <div className="flex min-w-0 flex-1 flex-col justify-center p-6">
        <p className="text-[6rem] font-bold uppercase italic leading-none text-slate-500">Unsold</p>
        <PlayerName name={player.full_name} />
      </div>
    </StageCard>
  );
}
