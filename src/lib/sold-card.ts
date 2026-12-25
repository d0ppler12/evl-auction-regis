"use client";

import { formatPoints } from "./auction-summary";

const WIDTH = 1080;
const HEIGHT = 1350; // 4:5, the tallest shape Instagram's feed shows uncropped
const JPEG_QUALITY = 0.92;

export type SoldCardDetails = {
  playerName: string;
  photoUrl?: string | null;
  teamName: string;
  teamLogoUrl?: string | null;
  teamColor?: string | null;
  price: number;
  seasonLabel: string;
};

/** Resolves to null when the image is missing or its host doesn't let us draw it. */
function loadImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url || url === "placeholder") return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    // Without this, a photo from another host would block exporting the card.
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function hexagonPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy - h / 4);
  ctx.lineTo(cx + w / 2, cy + h / 4);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy + h / 4);
  ctx.lineTo(cx - w / 2, cy - h / 4);
  ctx.closePath();
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Splits text over two lines at the space that leaves the shortest longest line. */
function splitInTwo(ctx: CanvasRenderingContext2D, text: string): string[] {
  const words = text.split(" ");
  let best = [text];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map((line) => ctx.measureText(line).width));
    if (width < bestWidth) {
      best = lines;
      bestWidth = width;
    }
  }
  return best;
}

/** Draws text vertically centred on `centerY`, shrinking or wrapping it to fit `maxWidth`. */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  centerY: number,
  options: { font: string; maxWidth: number; size: number; wrapBelow: number; wrappedSize: number }
) {
  const { font, maxWidth, size, wrapBelow, wrappedSize } = options;
  const setSize = (px: number) => {
    ctx.font = `700 ${px}px ${font}`;
  };
  const fit = (lines: string[], maxSize: number) => {
    setSize(maxSize);
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    return Math.min(maxSize, Math.floor((maxSize * maxWidth) / widest));
  };

  let lines = [text];
  let px = fit(lines, size);
  if (px < wrapBelow && text.includes(" ")) {
    lines = splitInTwo(ctx, text);
    px = fit(lines, wrappedSize);
  }

  setSize(px);
  ctx.textBaseline = "middle";
  const lineHeight = px * 0.95;
  lines.forEach((line, i) => {
    ctx.fillText(line, x, centerY + (i - (lines.length - 1) / 2) * lineHeight);
  });
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, "#F59E0B");
  gradient.addColorStop(0.5, "#EA580C");
  gradient.addColorStop(1, "#B91C1C");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
  for (const [x, w] of [[-260, 150], [40, 50], [700, 230], [1010, 60], [1180, 120]]) {
    ctx.beginPath();
    ctx.moveTo(x + 420, 0);
    ctx.lineTo(x + 420 + w, 0);
    ctx.lineTo(x + w, HEIGHT);
    ctx.lineTo(x, HEIGHT);
    ctx.closePath();
    ctx.fill();
  }
}

/** Draws the card in the visitor's browser, so sharing one costs no server time. */
export async function createSoldCard(details: SoldCardDetails): Promise<Blob> {
  const font = getComputedStyle(document.body).fontFamily;
  const [photo, teamLogo, leagueLogo] = await Promise.all([
    loadImage(details.photoUrl),
    loadImage(details.teamLogoUrl),
    loadImage("/evl-logo.png"),
    document.fonts.load(`700 80px ${font}`).catch(() => {}),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw images");
  ctx.imageSmoothingQuality = "high";
  const centerX = WIDTH / 2;

  drawBackground(ctx);

  // Header
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  drawFittedText(ctx, `${details.seasonLabel} AUCTION`.toUpperCase(), centerX, 88, {
    font,
    maxWidth: 700,
    size: 64,
    wrapBelow: 0,
    wrappedSize: 64,
  });
  if (leagueLogo) ctx.drawImage(leagueLogo, 40, 28, 120, 120);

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
    const scale = Math.min(box / teamLogo.naturalWidth, box / teamLogo.naturalHeight);
    const w = teamLogo.naturalWidth * scale;
    const h = teamLogo.naturalHeight * scale;
    ctx.drawImage(teamLogo, teamTextX + (box - w) / 2 - 10, panelCenterY - h / 2, w, h);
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

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 34px ${font}`;
  ctx.fillText("ETERNIA VOLLEYBALL LEAGUE", centerX, 1302);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't create the image"))),
      "image/jpeg",
      JPEG_QUALITY
    );
  });
}
