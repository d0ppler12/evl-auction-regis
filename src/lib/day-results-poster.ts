"use client";

import { parseMatchTime } from "./format-datetime";
import type { ResultMatch } from "./match-result-card";
import { formatSetScores } from "./set-scores";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  drawFittedText,
  drawTeamLogo,
  exportCard,
  formatCardDate,
  loadImage,
  roundedRectPath,
  startCard,
} from "./share-card";

const MARGIN = 40;
const CONTENT_WIDTH = CARD_WIDTH - MARGIN * 2;
const COLUMN_GAP = 20;
const HALF_WIDTH = (CONTENT_WIDTH - COLUMN_GAP) / 2;
const RESULTS_TOP = 196;
const FOOTER_HEIGHT = 92;
const ROW_GAP = 8;
/** A day can have more than 20 matches, so longer lists use two columns. */
const MAX_SINGLE_COLUMN_MATCHES = 6;
const MIN_ROW_HEIGHT = 84;
const MAX_ROW_HEIGHT = 150;
const TABLE_GAP = 24;
const TABLE_HEADER_HEIGHT = 52;
const TABLE_ROW_HEIGHT = 46;
/** The first two in each group are highlighted, as on the Points Table page. */
const PLAYOFF_SPOTS = 2;

export type DayMatch = Omit<ResultMatch, "date"> & {
  id: string;
  status: string | null;
  /** YYYY-MM-DD */
  match_date: string | null;
  match_time: string | null;
};

/** A points table row, as both the public and admin standings provide it. */
export type PosterStanding = {
  team_id: string;
  played: number | null;
  wins: number | null;
  losses: number | null;
  sets_won: number | null;
  sets_lost: number | null;
  points: number | null;
  team: { name: string; logo_url: string | null; group_name: string | null } | null;
};

export type DayResults<T extends DayMatch = DayMatch> = { date: string; matches: T[] };

/** The latest day with a completed match, and its completed matches in playing order. */
export function getLatestDayResults<T extends DayMatch>(matches: T[]): DayResults<T> | null {
  const completed = matches.filter(
    (m) => m.status === "completed" && m.match_date && m.team_a && m.team_b
  );
  if (completed.length === 0) return null;
  const date = completed.map((m) => m.match_date!).reduce((a, b) => (a > b ? a : b));
  const startsAt = (m: T) => parseMatchTime(m.match_time)?.minutes ?? Infinity;
  const ofDay = completed.filter((m) => m.match_date === date);
  ofDay.sort((a, b) => (startsAt(a) === startsAt(b) ? 0 : startsAt(a) - startsAt(b)));
  return { date, matches: ofDay };
}

type Box = { x: number; y: number; w: number; h: number };
type Logos = Map<string, HTMLImageElement | null>;

function drawMatchRow(
  ctx: CanvasRenderingContext2D,
  font: string,
  match: DayMatch,
  logos: Logos,
  { x, y, w, h }: Box
) {
  const teamA = match.team_a!;
  const teamB = match.team_b!;
  const setsA = match.sets_team_a ?? 0;
  const setsB = match.sets_team_b ?? 0;
  const isWide = w > HALF_WIDTH;
  const round = match.match_type === "knockout" ? match.bracket_round?.replace(/_/g, " ") : null;
  const details = [round?.toUpperCase(), formatSetScores(match.set_scores)]
    .filter(Boolean)
    .join("  •  ");

  roundedRectPath(ctx, x, y, w, h, 18);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  const centerX = x + w / 2;
  const detailsHeight = details ? Math.min(40, h * 0.32) : 0;
  const teamsY = y + (h - detailsHeight) / 2 + (details ? 2 : 0);
  const logoSize = Math.min(h - detailsHeight - 8, isWide ? 88 : 60);
  const scoreWidth = isWide ? 130 : 76;
  const edge = isWide ? 20 : 10;
  const nameWidth = w / 2 - scoreWidth / 2 - logoSize - edge - (isWide ? 28 : 14);

  const sides = [
    { team: teamA, won: setsA > setsB, direction: -1 },
    { team: teamB, won: setsB > setsA, direction: 1 },
  ];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { team, won, direction } of sides) {
    const logoX = centerX + direction * (w / 2 - edge - logoSize / 2);
    const logo = logos.get(team.logo_url ?? "") ?? null;
    drawTeamLogo(ctx, font, logo, team.name, logoX, teamsY, logoSize);

    ctx.fillStyle = won || setsA === setsB ? "#0F172A" : "#64748B";
    const nameX = centerX + (direction * (w / 2 - edge - logoSize + scoreWidth / 2)) / 2;
    drawFittedText(ctx, team.name.trim().toUpperCase(), nameX, teamsY + 2, {
      font,
      maxWidth: nameWidth,
      size: isWide ? 42 : 28,
      wrapBelow: isWide ? 36 : 25,
      wrappedSize: isWide ? 36 : 25,
    });
  }

  const scoreHeight = Math.min(isWide ? 68 : 44, h - detailsHeight - 18);
  roundedRectPath(ctx, centerX - scoreWidth / 2, teamsY - scoreHeight / 2, scoreWidth, scoreHeight, 12);
  ctx.fillStyle = "#0F172A";
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${Math.round(scoreHeight * 0.82)}px ${font}`;
  ctx.fillText(`${setsA}-${setsB}`, centerX, teamsY + 3);

  if (details) {
    ctx.fillStyle = "#C2410C";
    drawFittedText(ctx, details, centerX, y + h - detailsHeight / 2 - 3, {
      font,
      maxWidth: w - 24,
      size: isWide ? 30 : 24,
      wrapBelow: 0,
      wrappedSize: 24,
    });
  }
}

function drawTable(
  ctx: CanvasRenderingContext2D,
  font: string,
  title: string,
  rows: PosterStanding[],
  logos: Logos,
  { x, y, w, h }: Box
) {
  const isWide = w > HALF_WIDTH;
  const right = x + w;
  // Column centres, measured from the right edge.
  const columns = (isWide ? [410, 320, 230, 140, 50] : [208, 170, 132, 86, 34]).map(
    (offset) => right - offset
  );
  const labels = ["P", "W", "L", "SD", "PTS"];
  const nameX = x + 88;
  const nameWidth = columns[0] - 22 - nameX;

  ctx.save();
  roundedRectPath(ctx, x, y, w, h, 20);
  ctx.clip();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(x, y, w, TABLE_HEADER_HEIGHT);

  ctx.textBaseline = "middle";
  const headerY = y + TABLE_HEADER_HEIGHT / 2 + 2;
  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 32px ${font}`;
  ctx.fillText(title, x + 18, headerY);
  ctx.textAlign = "center";
  ctx.fillStyle = "#FBBF24";
  ctx.font = `700 24px ${font}`;
  labels.forEach((label, i) => ctx.fillText(label, columns[i], headerY));

  rows.forEach((row, index) => {
    const rowY = y + TABLE_HEADER_HEIGHT + index * TABLE_ROW_HEIGHT;
    const centerY = rowY + TABLE_ROW_HEIGHT / 2;
    ctx.fillStyle = index < PLAYOFF_SPOTS ? "#FEF3C7" : "#FFFFFF";
    ctx.fillRect(x, rowY, w, TABLE_ROW_HEIGHT);
    ctx.fillStyle = "#FDE68A";
    ctx.fillRect(x, rowY + TABLE_ROW_HEIGHT - 1, w, 1);

    const name = row.team?.name ?? "Unknown Team";
    const logo = logos.get(row.team?.logo_url ?? "") ?? null;
    ctx.textAlign = "center";
    ctx.fillStyle = "#0F172A";
    ctx.font = `700 26px ${font}`;
    ctx.fillText(String(index + 1), x + 22, centerY + 2);
    // Some logos have a white background, which would show as a box on a tinted row.
    ctx.globalCompositeOperation = "multiply";
    drawTeamLogo(ctx, font, logo, name, x + 60, centerY, 40);
    ctx.globalCompositeOperation = "source-over";

    ctx.textAlign = "left";
    ctx.fillStyle = "#0F172A";
    drawFittedText(ctx, name.trim().toUpperCase(), nameX, centerY + 2, {
      font,
      maxWidth: nameWidth,
      size: 26,
      wrapBelow: 20,
      wrappedSize: 20,
    });

    const setDiff = (row.sets_won ?? 0) - (row.sets_lost ?? 0);
    const values = [
      row.played ?? 0,
      row.wins ?? 0,
      row.losses ?? 0,
      setDiff > 0 ? `+${setDiff}` : setDiff,
      row.points ?? 0,
    ];
    ctx.textAlign = "center";
    values.forEach((value, i) => {
      const isPoints = i === values.length - 1;
      ctx.fillStyle = isPoints ? "#C2410C" : "#334155";
      ctx.font = `700 ${isPoints ? 30 : 25}px ${font}`;
      ctx.fillText(String(value), columns[i], centerY + 2);
    });
  });
  ctx.restore();
}

/** Draws one image with every result of the day and the points table, best team first. */
export async function createDayResultsPoster(
  { date, matches }: DayResults,
  standings: PosterStanding[],
  seasonLabel: string
): Promise<Blob> {
  const groupOf = (row: PosterStanding) => row.team?.group_name || "A";
  const groups = Array.from(new Set(standings.map(groupOf)))
    .sort()
    .map((name) => ({ name, rows: standings.filter((row) => groupOf(row) === name) }));
  const tableWidth = groups.length > 1 ? HALF_WIDTH : CONTENT_WIDTH;
  // Two groups sit side by side. Any more start another line below them.
  const tableLines: { groups: typeof groups; height: number }[] = [];
  for (let i = 0; i < groups.length; i += 2) {
    const line = groups.slice(i, i + 2);
    const mostRows = Math.max(...line.map(({ rows }) => rows.length));
    tableLines.push({ groups: line, height: TABLE_HEADER_HEIGHT + mostRows * TABLE_ROW_HEIGHT });
  }
  const tablesHeight = tableLines.reduce((sum, { height }) => sum + height + TABLE_GAP, 0);

  // The poster is as tall as other cards, and grows only when the rows would get too small.
  const columns = matches.length > MAX_SINGLE_COLUMN_MATCHES ? 2 : 1;
  const rowCount = Math.ceil(matches.length / columns);
  const spaceForRows = CARD_HEIGHT - RESULTS_TOP - tablesHeight - FOOTER_HEIGHT;
  const rowHeight = Math.min(
    MAX_ROW_HEIGHT,
    Math.max(MIN_ROW_HEIGHT, Math.floor((spaceForRows + ROW_GAP) / rowCount) - ROW_GAP)
  );
  const resultsHeight = rowCount * (rowHeight + ROW_GAP) - ROW_GAP;
  const contentHeight = resultsHeight + tablesHeight;
  const height = Math.max(CARD_HEIGHT, RESULTS_TOP + contentHeight + FOOTER_HEIGHT);
  const top = RESULTS_TOP + (height - RESULTS_TOP - FOOTER_HEIGHT - contentHeight) / 2;

  const logoUrls = new Set<string>();
  for (const team of [
    ...matches.flatMap((m) => [m.team_a, m.team_b]),
    ...standings.map((row) => row.team),
  ]) {
    if (team?.logo_url) logoUrls.add(team.logo_url);
  }
  const [{ canvas, ctx, font }, logoEntries] = await Promise.all([
    startCard(`${seasonLabel} RESULTS`, height),
    Promise.all(
      Array.from(logoUrls, async (url) => [url, await loadImage(url)] as const)
    ),
  ]);
  const logos: Logos = new Map(logoEntries);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 42px ${font}`;
  ctx.fillText(formatCardDate(date), CARD_WIDTH / 2, 150);

  const matchWidth = columns === 2 ? HALF_WIDTH : CONTENT_WIDTH;
  matches.forEach((match, i) => {
    // Read down the first column, then the second.
    const column = Math.floor(i / rowCount);
    drawMatchRow(ctx, font, match, logos, {
      x: MARGIN + column * (matchWidth + COLUMN_GAP),
      y: top + (i % rowCount) * (rowHeight + ROW_GAP),
      w: matchWidth,
      h: rowHeight,
    });
  });

  let tableTop = top + resultsHeight + TABLE_GAP;
  for (const line of tableLines) {
    line.groups.forEach(({ name, rows }, i) => {
      drawTable(ctx, font, groups.length > 1 ? `GROUP ${name}` : "POINTS TABLE", rows, logos, {
        x: MARGIN + i * (tableWidth + COLUMN_GAP),
        y: tableTop,
        w: tableWidth,
        h: TABLE_HEADER_HEIGHT + rows.length * TABLE_ROW_HEIGHT,
      });
    });
    tableTop += line.height + TABLE_GAP;
  }

  return exportCard(canvas);
}
