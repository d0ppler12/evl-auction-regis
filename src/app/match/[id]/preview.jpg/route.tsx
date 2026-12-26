import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { loadMatch, type MatchPageTeam } from "@/lib/match-page";
import { getMatchPreview } from "@/lib/match-preview";
import { SITE_URL } from "@/lib/site-url";

export const dynamic = "force-dynamic";

const WIDTH = 1200;
const HEIGHT = 630;
const LOGO_SIZE = 250;

// next.config.mjs adds these files to the deployed function.
const readFont = () => readFile(path.join(process.cwd(), "src/assets/Rajdhani-Bold.ttf"));

async function readLogoFile(url: string) {
  if (/^\/team-logos\/[\w-]+\.\w+$/.test(url)) {
    return readFile(path.join(process.cwd(), "public", url));
  }
  const res = await fetch(new URL(url, SITE_URL), { signal: AbortSignal.timeout(5_000) });
  if (!res.ok) throw new Error(`Logo request failed (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

/** The logo as a small PNG, because the picture maker can't read every format. */
async function loadLogo(team: MatchPageTeam | null): Promise<string | null> {
  if (!team?.logo_url) return null;
  try {
    const png = await sharp(await readLogoFile(team.logo_url))
      .resize(LOGO_SIZE, LOGO_SIZE, { fit: "cover" })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch (err) {
    console.error(`Could not load the logo of ${team.name}:`, err);
    return null;
  }
}

function Team({ team, logo }: { team: MatchPageTeam | null; logo: string | null }) {
  const name = (team?.name ?? "TBD").toUpperCase();
  return (
    <div style={{ width: 400, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div
        style={{
          width: LOGO_SIZE,
          height: LOGO_SIZE,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          borderRadius: 40,
          backgroundColor: "#FFFFFF",
          color: "#C2410C",
          fontSize: 150,
        }}
      >
        {logo ? <img src={logo} width={LOGO_SIZE} height={LOGO_SIZE} alt="" /> : name.charAt(0)}
      </div>
      <div
        style={{
          marginTop: 18,
          height: 104,
          display: "flex",
          alignItems: "center",
          textAlign: "center",
          justifyContent: "center",
          fontSize: name.length > 12 ? 46 : 58,
          lineHeight: 1,
        }}
      >
        {name}
      </div>
    </div>
  );
}

/** The picture chat apps show for a shared match link. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const match = await loadMatch(params.id);
    if (!match) return NextResponse.json({ error: "Match not found" }, { status: 404 });

    const { label, when, score, setScores } = getMatchPreview(match);
    const [font, logoA, logoB] = await Promise.all([
      readFont(),
      loadLogo(match.team_a),
      loadLogo(match.team_b),
    ]);

    const picture = new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "34px 40px 0",
            color: "#FFFFFF",
            fontFamily: "Rajdhani",
            backgroundImage: "linear-gradient(125deg, #B91C1C 0%, #EA580C 60%, #F59E0B 100%)",
          }}
        >
          <div style={{ display: "flex", fontSize: 38 }}>
            {`ETERNIA VOLLEYBALL LEAGUE · ${label.toUpperCase()}`}
          </div>
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between" }}>
            <Team team={match.team_a} logo={logoA} />
            <div
              style={{
                width: 300,
                height: LOGO_SIZE,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: score ? 170 : 130,
              }}
            >
              {score ?? "VS"}
            </div>
            <Team team={match.team_b} logo={logoB} />
          </div>
          <div
            style={{
              width: WIDTH,
              height: 96,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#0F172A",
              fontSize: 46,
            }}
          >
            {setScores ? `SETS  ${setScores}` : when}
          </div>
        </div>
      ),
      { width: WIDTH, height: HEIGHT, fonts: [{ name: "Rajdhani", data: font, weight: 700 }] }
    );

    // WhatsApp skips large pictures, and a JPEG is several times smaller than the PNG.
    const jpeg = await sharp(Buffer.from(await picture.arrayBuffer()))
      .jpeg({ quality: 85 })
      .toBuffer();
    return new NextResponse(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        // The link carries the score, so a changed result is a new picture.
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch (err) {
    console.error("Match preview error:", err);
    return NextResponse.json({ error: "Could not make the picture" }, { status: 500 });
  }
}
