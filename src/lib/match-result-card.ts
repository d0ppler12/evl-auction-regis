"use client";

import type { SetScore } from "./set-scores";
import {
  CARD_WIDTH,
  drawFittedText,
  drawImageContained,
  exportCard,
  hexagonPath,
  loadImage,
  roundedRectPath,
  startCard,
} from "./share-card";

type ResultTeam = { name: string; logo_url: string | null };

/** The parts of a match the card needs, as both the fixtures and past seasons provide them. */
export type ResultMatch = {
  /** YYYY-MM-DD */
  date: string | null;
  match_type: string | null;
  bracket_round: string | null;
  team_a: ResultTeam | null;
  team_b: ResultTeam | null;
  sets_team_a: number | null;
  sets_team_b: number | null;
  /** Empty for seasons played before set scores were saved. */
  set_scores?: SetScore[] | null;
};

export type MatchResult = {
  teamA: ResultTeam;
  teamB: ResultTeam;
  winner: ResultTeam;
  setsA: number;
  setsB: number;
};

/** Null when a team is missing or neither team won more sets, so there is no result to share. */
export function getMatchResult(match: ResultMatch): MatchResult | null {
  const { team_a: teamA, team_b: teamB } = match;
  const setsA = match.sets_team_a ?? 0;
  const setsB = match.sets_team_b ?? 0;
  if (!teamA || !teamB || setsA === setsB) return null;
  return { teamA, teamB, winner: setsA > setsB ? teamA : teamB, setsA, setsB };
}

function getRoundLabel({ match_type, bracket_round }: ResultMatch): string {
  if (match_type !== "knockout" || !bracket_round) return "MATCH RESULT";
  return bracket_round.replace(/_/g, " ").toUpperCase();
}

/** "2027-01-10" becomes "10 JAN 2027". */
function formatCardDate(date: string | null): string {
  const [year, month, day] = (date ?? "").split("-").map(Number);
  if (!year || !month || !day) return "";
  const monthName = new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short" });
  return `${day} ${monthName.toUpperCase()} ${year}`;
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  font: string,
  logo: HTMLImageElement | null,
  teamName: string,
  centerX: number,
  centerY: number,
  size: number
) {
  if (logo) {
    drawImageContained(ctx, logo, centerX, centerY, size);
    return;
  }
  ctx.fillStyle = "#EA580C";
  ctx.font = `700 ${Math.round(size * 0.7)}px ${font}`;
  ctx.fillText(teamName.trim().charAt(0).toUpperCase(), centerX, centerY);
}

export async function createMatchResultCard(
  match: ResultMatch,
  { teamA, teamB, winner, setsA, setsB }: MatchResult,
  seasonLabel: string
): Promise<Blob> {
  const [{ canvas, ctx, font }, logoA, logoB] = await Promise.all([
    startCard(`${seasonLabel} ${getRoundLabel(match)}`),
    loadImage(teamA.logo_url),
    loadImage(teamB.logo_url),
  ]);
  const centerX = CARD_WIDTH / 2;
  const sets = match.set_scores ?? [];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Winner's logo
  const logoY = 414;
  hexagonPath(ctx, centerX, logoY, 480, 552);
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(69, 10, 10, 0.45)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 18;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.save();
  ctx.clip();
  drawLogo(ctx, font, winner === teamA ? logoA : logoB, winner.name, centerX, logoY - 12, 400);
  ctx.restore();

  // Winners stamp
  ctx.save();
  ctx.translate(centerX, 664);
  ctx.rotate(-0.05);
  roundedRectPath(ctx, -260, -54, 520, 108, 20);
  ctx.fillStyle = "#059669";
  ctx.shadowColor = "rgba(69, 10, 10, 0.4)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 88px ${font}`;
  ctx.fillText(match.bracket_round === "final" ? "CHAMPIONS!" : "WINNERS!", 0, 5);
  ctx.restore();

  // Winner's name
  ctx.fillStyle = "#FFFFFF";
  drawFittedText(ctx, winner.name.trim().toUpperCase(), centerX, 814, {
    font,
    maxWidth: 980,
    size: 116,
    wrapBelow: 72,
    wrappedSize: 72,
  });

  // Both teams and the sets they won, with the set scores below when they were saved
  const setsHeight = sets.length > 0 ? 116 : 0;
  const panel = { x: 50, y: 906 + (116 - setsHeight) / 2, w: 980, h: 240 };
  ctx.save();
  roundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h + setsHeight, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(panel.x, panel.y + panel.h, panel.w, setsHeight);
  ctx.restore();

  const teams = [
    { team: teamA, logo: logoA, x: panel.x + 175 },
    { team: teamB, logo: logoB, x: panel.x + panel.w - 175 },
  ];
  for (const { team, logo, x } of teams) {
    drawLogo(ctx, font, logo, team.name, x, panel.y + 88, 146);
    ctx.fillStyle = "#0F172A";
    drawFittedText(ctx, team.name.trim().toUpperCase(), x, panel.y + 200, {
      font,
      maxWidth: 310,
      size: 42,
      wrapBelow: 32,
      wrappedSize: 34,
    });
  }

  ctx.fillStyle = "#C2410C";
  ctx.font = `700 32px ${font}`;
  ctx.fillText(formatCardDate(match.date), centerX, panel.y + 38);
  ctx.fillText("SETS", centerX, panel.y + 208);
  ctx.fillStyle = "#0F172A";
  ctx.font = `700 150px ${font}`;
  ctx.fillText(`${setsA}-${setsB}`, centerX, panel.y + 128);

  const setWidth = Math.min(260, (panel.w - 40) / sets.length);
  sets.forEach((set, index) => {
    const x = centerX + (index - (sets.length - 1) / 2) * setWidth;
    ctx.fillStyle = "#FBBF24";
    ctx.font = `700 28px ${font}`;
    ctx.fillText(`SET ${index + 1}`, x, panel.y + panel.h + 28);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 60px ${font}`;
    ctx.fillText(`${set.a}-${set.b}`, x, panel.y + panel.h + 76);
  });

  return exportCard(canvas);
}
