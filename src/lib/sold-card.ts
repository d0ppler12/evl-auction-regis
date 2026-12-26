"use client";

import { formatPoints } from "./auction-summary";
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

export type SoldCardDetails = {
  playerName: string;
  photoUrl?: string | null;
  teamName: string;
  teamLogoUrl?: string | null;
  teamColor?: string | null;
  price: number;
  seasonLabel: string;
};

export async function createSoldCard(details: SoldCardDetails): Promise<Blob> {
  const [{ canvas, ctx, font }, photo, teamLogo] = await Promise.all([
    startCard(`${details.seasonLabel} AUCTION`),
    loadImage(details.photoUrl),
    loadImage(details.teamLogoUrl),
  ]);
  const centerX = CARD_WIDTH / 2;

  // Player photo
  const photoY = 478;
  hexagonPath(ctx, centerX, photoY, 580, 666);
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(69, 10, 10, 0.45)";
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 18;
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.save();
  const innerW = 552;
  const innerH = 634;
  hexagonPath(ctx, centerX, photoY, innerW, innerH);
  ctx.clip();
  ctx.fillStyle = "#FEF3C7";
  ctx.fillRect(centerX - innerW / 2, photoY - innerH / 2, innerW, innerH);
  if (photo) {
    // Cover the hexagon, keeping the top of the photo as the auction screen does.
    const scale = Math.max(innerW / photo.naturalWidth, innerH / photo.naturalHeight);
    const w = photo.naturalWidth * scale;
    ctx.drawImage(photo, centerX - w / 2, photoY - innerH / 2, w, photo.naturalHeight * scale);
  } else {
    ctx.fillStyle = "#EA580C";
    ctx.font = `700 300px ${font}`;
    ctx.fillText(details.playerName.trim().charAt(0).toUpperCase(), centerX, photoY);
  }
  ctx.restore();

  // SOLD stamp
  ctx.save();
  ctx.translate(centerX, 768);
  ctx.rotate(-0.07);
  roundedRectPath(ctx, -215, -68, 430, 136, 22);
  ctx.fillStyle = "#059669";
  ctx.shadowColor = "rgba(69, 10, 10, 0.4)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 128px ${font}`;
  ctx.fillText("SOLD!", 0, 6);
  ctx.restore();

  // Player name
  ctx.fillStyle = "#FFFFFF";
  drawFittedText(ctx, details.playerName.trim().toUpperCase(), centerX, 942, {
    font,
    maxWidth: 980,
    size: 112,
    wrapBelow: 76,
    wrappedSize: 80,
  });

  // Team and price
  const panel = { x: 50, y: 1040, w: 980, h: 210 };
  ctx.save();
  roundedRectPath(ctx, panel.x, panel.y, panel.w, panel.h, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = details.teamColor || "#EA580C";
  ctx.fillRect(panel.x, panel.y, 18, panel.h);
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(panel.x + 660, panel.y, panel.w - 660, panel.h);
  ctx.restore();

  const panelCenterY = panel.y + panel.h / 2;
  let teamTextX = panel.x + 54;
  if (teamLogo) {
    const box = 146;
    drawImageContained(ctx, teamLogo, teamTextX + box / 2 - 10, panelCenterY, box);
    teamTextX += box + 14;
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#C2410C";
  ctx.font = `700 32px ${font}`;
  ctx.fillText("SOLD TO", teamTextX, panel.y + 48);
  ctx.fillStyle = "#0F172A";
  drawFittedText(ctx, details.teamName.trim().toUpperCase(), teamTextX, panel.y + 126, {
    font,
    maxWidth: panel.x + 636 - teamTextX,
    size: 68,
    wrapBelow: 58,
    wrappedSize: 62,
  });

  ctx.textAlign = "center";
  const priceX = panel.x + 660 + (panel.w - 660) / 2;
  ctx.fillStyle = "#FBBF24";
  ctx.font = `700 32px ${font}`;
  ctx.fillText("FOR", priceX, panel.y + 48);
  drawFittedText(ctx, formatPoints(details.price).toUpperCase(), priceX, panel.y + 126, {
    font,
    maxWidth: 272,
    size: 72,
    wrapBelow: 0,
    wrappedSize: 72,
  });

  return exportCard(canvas);
}
