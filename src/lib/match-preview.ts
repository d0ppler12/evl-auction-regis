import { formatDate, parseMatchTime } from "@/lib/format-datetime";
import { getMatchLabel, type MatchPageMatch } from "@/lib/match-page";
import { formatSetScores } from "@/lib/set-scores";

/**
 * The text of a shared match link. Chat apps keep the first preview they load, so only a final
 * score is included: a live one would stay in the chat after it is out of date.
 */
export function getMatchPreview(match: MatchPageMatch) {
  const teamA = match.team_a?.name ?? "TBD";
  const teamB = match.team_b?.name ?? "TBD";
  const setsA = match.sets_team_a ?? 0;
  const setsB = match.sets_team_b ?? 0;
  const label = getMatchLabel(match);
  const time = parseMatchTime(match.match_time)?.label ?? match.match_time;
  const when = match.match_date
    ? [formatDate(match.match_date), time].filter(Boolean).join(", ")
    : "Date to be announced";
  const isCompleted = match.status === "completed";
  const score = isCompleted ? `${setsA}-${setsB}` : null;
  const setScores = isCompleted ? formatSetScores(match.set_scores) : "";

  return {
    title: score ? `${teamA} ${score} ${teamB}` : `${teamA} vs ${teamB}`,
    description: score
      ? [label, when, setScores && `Sets ${setScores}`].filter(Boolean).join(" · ")
      : `${label} · ${when}. Follow the live score, video and head to head.`,
    label,
    when,
    score,
    setScores,
    /** Changes with everything the picture shows, so a new score gets a new picture. */
    version: [teamA, teamB, score ?? "vs", setScores, when].join("_").replace(/[^\w-]+/g, "."),
  };
}
