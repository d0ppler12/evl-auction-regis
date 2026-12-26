"use client";

import { toPhotoThumbUrl } from "./photo-thumb";
import {
  CARD_WIDTH,
  drawFittedText,
  drawImageContained,
  exportCard,
  loadImage,
  roundedRectPath,
  startCard,
} from "./share-card";

const DEFAULT_TEAM_COLOR = "#EA580C";
const MARGIN = 50;
const CONTENT_WIDTH = CARD_WIDTH - MARGIN * 2;
const PANEL = { y: 172, h: 176 };
const GRID = { top: 376, bottom: 1258, gap: 18 };
const STRIPE_HEIGHT = 8;
// Photo width divided by its height.
const MAX_PHOTO_RATIO = 1.15;
const MIN_PHOTO_RATIO = 0.8;
/** Above this width a small photo would look soft, so the full one is loaded. */
const MAX_THUMB_WIDTH = 250;

export type SquadPosterDetails = {
  teamName: string;
  teamLogoUrl?: string | null;
  teamColor?: string | null;
  ownerName?: string | null;
  isPlayingOwner?: boolean | null;
  players: { full_name: string; photo_url?: string | null }[];
  seasonLabel: string;
};

/** Picks the number of columns that gives the biggest photos for this many players. */
function getGridLayout(count: number) {
  const { gap } = GRID;
  const height = GRID.bottom - GRID.top;
  let best = { columns: 1, rows: count, tileW: 0, photoH: 0, nameH: 0, area: 0 };

  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const cellW = (CONTENT_WIDTH - gap * (columns - 1)) / columns;
    const cellH = (height - gap * (rows - 1)) / rows;
    const nameH = Math.min(96, Math.max(44, cellH * 0.28));
    const maxPhotoH = cellH - nameH - STRIPE_HEIGHT;
    const tileW = Math.min(cellW, maxPhotoH * MAX_PHOTO_RATIO);
    const photoH = Math.min(maxPhotoH, tileW / MIN_PHOTO_RATIO);
    const area = tileW * photoH;
    if (area > best.area) best = { columns, rows, tileW, photoH, nameH, area };
  }
  return best;
}

function drawTeamPanel(
  ctx: CanvasRenderingContext2D,
  font: string,
  details: SquadPosterDetails,
  logo: HTMLImageElement | null
) {
  ctx.save();
  roundedRectPath(ctx, MARGIN, PANEL.y, CONTENT_WIDTH, PANEL.h, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = details.teamColor || DEFAULT_TEAM_COLOR;
  ctx.fillRect(MARGIN, PANEL.y, 18, PANEL.h);
  ctx.restore();

  const owner = details.ownerName?.trim();
  const centerY = PANEL.y + PANEL.h / 2;
  let textX = MARGIN + 54;
  if (logo) {
    const box = 140;
    drawImageContained(ctx, logo, textX + box / 2 - 10, centerY, box);
    textX += box + 14;
  }
  const maxWidth = MARGIN + CONTENT_WIDTH - 36 - textX;

  ctx.textAlign = "left";
  ctx.fillStyle = "#0F172A";
  drawFittedText(ctx, details.teamName.trim().toUpperCase(), textX, centerY - (owner ? 24 : 0), {
    font,
    maxWidth,
    size: 84,
    wrapBelow: 0,
    wrappedSize: 84,
  });
  if (owner) {
    const label = details.isPlayingOwner ? "PLAYING OWNER" : "OWNER";
    ctx.fillStyle = "#C2410C";
    drawFittedText(ctx, `${label}: ${owner.toUpperCase()}`, textX, centerY + 48, {
      font,
      maxWidth,
      size: 36,
      wrapBelow: 0,
      wrappedSize: 36,
    });
  }
}

/** Draws the whole name as large as the box allows, over as many lines as that takes. */
function drawPlayerName(
  ctx: CanvasRenderingContext2D,
  font: string,
  name: string,
  centerX: number,
  centerY: number,
  box: { width: number; height: number }
) {
  const words = name.split(/\s+/);
  let px = Math.round(box.height * 0.52);
  let lines: string[] = [];
  for (; px >= 10; px--) {
    ctx.font = `700 ${px}px ${font}`;
    lines = [];
    for (const word of words) {
      const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && ctx.measureText(joined).width <= box.width) {
        lines[lines.length - 1] = joined;
      } else {
        lines.push(word);
      }
    }
    const fits = lines.every((line) => ctx.measureText(line).width <= box.width);
    if (fits && lines.length * px * 0.95 <= box.height) break;
  }

  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillText(line, centerX, centerY + (i - (lines.length - 1) / 2) * px * 0.95);
  });
}

/** Draws one image with the team and every player in its squad. */
export async function createSquadPoster(details: SquadPosterDetails): Promise<Blob> {
  const { players } = details;
  const { columns, rows, tileW, photoH, nameH } = getGridLayout(players.length);

  const [{ canvas, ctx, font }, logo, photos] = await Promise.all([
    startCard(`${details.seasonLabel} SQUAD`),
    loadImage(details.teamLogoUrl),
    Promise.all(
      players.map(({ photo_url }) =>
        loadImage(photo_url && tileW <= MAX_THUMB_WIDTH ? toPhotoThumbUrl(photo_url) : photo_url)
      )
    ),
  ]);

  drawTeamPanel(ctx, font, details, logo);

  const { gap } = GRID;
  const tileH = photoH + STRIPE_HEIGHT + nameH;
  const gridH = rows * tileH + (rows - 1) * gap;
  const gridTop = GRID.top + (GRID.bottom - GRID.top - gridH) / 2;

  players.forEach((player, i) => {
    const row = Math.floor(i / columns);
    const inThisRow = Math.min(columns, players.length - row * columns);
    const rowW = inThisRow * tileW + (inThisRow - 1) * gap;
    const x = (CARD_WIDTH - rowW) / 2 + (i % columns) * (tileW + gap);
    const y = gridTop + row * (tileH + gap);
    const centerX = x + tileW / 2;
    const name = player.full_name.trim().toUpperCase();
    const photo = photos[i];

    roundedRectPath(ctx, x, y, tileW, tileH, 20);
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(69, 10, 10, 0.35)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.rect(x, y, tileW, photoH);
    ctx.clip();
    ctx.fillStyle = "#FEF3C7";
    ctx.fillRect(x, y, tileW, photoH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (photo) {
      // Cover the tile, keeping the top of the photo so faces aren't cut off.
      const scale = Math.max(tileW / photo.naturalWidth, photoH / photo.naturalHeight);
      const w = photo.naturalWidth * scale;
      ctx.drawImage(photo, centerX - w / 2, y, w, photo.naturalHeight * scale);
    } else {
      ctx.fillStyle = "#EA580C";
      ctx.font = `700 ${Math.round(photoH * 0.55)}px ${font}`;
      ctx.fillText(name.charAt(0), centerX, y + photoH / 2);
    }
    ctx.restore();

    ctx.fillStyle = details.teamColor || DEFAULT_TEAM_COLOR;
    ctx.fillRect(x, y + photoH, tileW, STRIPE_HEIGHT);

    ctx.fillStyle = "#0F172A";
    ctx.textAlign = "center";
    drawPlayerName(ctx, font, name, centerX, y + photoH + STRIPE_HEIGHT + nameH / 2 + 2, {
      width: tileW - 20,
      height: nameH - 8,
    });
  });

  return exportCard(canvas);
}
