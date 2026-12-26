import type { SetScore } from "@/lib/set-scores";

export type Side = "a" | "b";

/** Who won each point, in order: one string per set, e.g. ["aabab", "ba"]. */
export type PointLog = string[];

/** Cleans a point log sent by the Live Controller. */
export function parsePointLog(value: unknown): PointLog {
  if (
    !Array.isArray(value) ||
    value.length > 9 ||
    !value.every((set) => typeof set === "string" && /^[ab]{0,200}$/.test(set))
  ) {
    throw new Error("The point log is not valid");
  }
  return value;
}

function replaceSet(log: PointLog, setIndex: number, points: string): PointLog {
  const next = Array.from({ length: Math.max(log.length, setIndex + 1) }, (_, i) => log[i] ?? "");
  next[setIndex] = points;
  return next;
}

export function addPoint(log: PointLog, setIndex: number, side: Side) {
  return replaceSet(log, setIndex, (log[setIndex] ?? "") + side);
}

/** Takes back the last point that side won. */
export function removePoint(log: PointLog, setIndex: number, side: Side) {
  const points = log[setIndex] ?? "";
  const last = points.lastIndexOf(side);
  return last === -1 ? log : replaceSet(log, setIndex, points.slice(0, last) + points.slice(last + 1));
}

export function clearSetPoints(log: PointLog, setIndex: number) {
  return log.slice(0, setIndex);
}

export function swapPointLog(log: PointLog): PointLog {
  return log.map((points) => points.replace(/[ab]/g, (side) => (side === "a" ? "b" : "a")));
}

export type LoggedSet = {
  setNumber: number;
  /** The score after each point. */
  scores: SetScore[];
};

type ScoredMatch = {
  status: string | null;
  set_scores: SetScore[] | null;
  points_team_a: number | null;
  points_team_b: number | null;
  point_log: PointLog | null;
};

/** Sets whose log adds up to the saved score. Scores typed in by hand have no order to show. */
export function getLoggedSets(match: ScoredMatch): LoggedSet[] {
  const sets = [...(match.set_scores ?? [])];
  if (match.status === "live") {
    sets.push({ a: match.points_team_a ?? 0, b: match.points_team_b ?? 0 });
  }

  return sets.flatMap((set, index) => {
    const score: SetScore = { a: 0, b: 0 };
    const scores = Array.from(match.point_log?.[index] ?? "", (side) => {
      score[side as Side] += 1;
      return { ...score };
    });
    const isComplete = scores.length > 0 && score.a === set.a && score.b === set.b;
    return isComplete ? [{ setNumber: index + 1, scores }] : [];
  });
}

export function getBiggestLead(scores: SetScore[]) {
  let lead = 0;
  for (const { a, b } of scores) if (Math.abs(a - b) > Math.abs(lead)) lead = a - b;
  return { side: (lead > 0 ? "a" : "b") as Side, points: Math.abs(lead) };
}

export function getLongestRun(scores: SetScore[]) {
  let best = { side: "a" as Side, points: 0 };
  let run = { side: "a" as Side, points: 0 };
  scores.forEach(({ a }, index) => {
    const side: Side = a > (scores[index - 1]?.a ?? 0) ? "a" : "b";
    run = { side, points: run.side === side ? run.points + 1 : 1 };
    if (run.points > best.points) best = run;
  });
  return best;
}
