"use client";

// Shared by the images people post on Instagram and WhatsApp. They are drawn in the
// visitor's browser, so making one costs no server time.

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350; // 4:5, the tallest shape Instagram's feed shows uncropped
const JPEG_QUALITY = 0.92;

/** Resolves to null when the image is missing or its host doesn't let us draw it. */
export function loadImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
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

export function hexagonPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy - h / 4);
  ctx.lineTo(cx + w / 2, cy + h / 4);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy + h / 4);
  ctx.lineTo(cx - w / 2, cy - h / 4);
  ctx.closePath();
}

export function roundedRectPath(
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
export function drawFittedText(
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

/** Fits the whole image inside the box around `centerX` and `centerY`, keeping its proportions. */
export function drawImageContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  centerX: number,
  centerY: number,
  maxWidth: number,
  maxHeight = maxWidth
) {
  const scale = Math.min(maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, centerX - w / 2, centerY - h / 2, w, h);
}

/** Draws the team's logo, or the first letter of its name when it has none. */
export function drawTeamLogo(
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

function drawBackground(ctx: CanvasRenderingContext2D) {
  const { height } = ctx.canvas;
  const gradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, height);
  gradient.addColorStop(0, "#F59E0B");
  gradient.addColorStop(0.5, "#EA580C");
  gradient.addColorStop(1, "#B91C1C");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CARD_WIDTH, height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
  for (const [x, w] of [[-260, 150], [40, 50], [700, 230], [1010, 60], [1180, 120]]) {
    ctx.beginPath();
    ctx.moveTo(x + 420, 0);
    ctx.lineTo(x + 420 + w, 0);
    ctx.lineTo(x + w, height);
    ctx.lineTo(x, height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  font: string,
  title: string,
  leagueLogo: HTMLImageElement | null
) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFFFFF";
  drawFittedText(ctx, title.toUpperCase(), CARD_WIDTH / 2, 88, {
    font,
    maxWidth: 700,
    size: 64,
    wrapBelow: 0,
    wrappedSize: 64,
  });
  if (leagueLogo) ctx.drawImage(leagueLogo, 40, 28, 120, 120);
}

function drawFooter(ctx: CanvasRenderingContext2D, font: string) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 34px ${font}`;
  ctx.fillText("ETERNIA VOLLEYBALL LEAGUE", CARD_WIDTH / 2, ctx.canvas.height - 48);
}

/** Draws the background, league logo, title and footer that every card has. */
export async function startCard(title: string, height = CARD_HEIGHT) {
  const font = getComputedStyle(document.body).fontFamily;
  const [leagueLogo] = await Promise.all([
    loadImage("/evl-logo.png"),
    document.fonts.load(`700 80px ${font}`).catch(() => {}),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw images");
  ctx.imageSmoothingQuality = "high";

  drawBackground(ctx);
  drawHeader(ctx, font, title, leagueLogo);
  drawFooter(ctx, font);
  return { canvas, ctx, font };
}

export function exportCard(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't create the image"))),
      "image/jpeg",
      JPEG_QUALITY
    );
  });
}

/** "2027-01-10" becomes "10 JAN 2027". */
export function formatCardDate(date: string | null): string {
  const [year, month, day] = (date ?? "").split("-").map(Number);
  if (!year || !month || !day) return "";
  const monthName = new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short" });
  return `${day} ${monthName.toUpperCase()} ${year}`;
}

/** "Smash Titans" becomes "smash-titans". Empty when the text has no Latin letters or digits. */
export function toFileSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
