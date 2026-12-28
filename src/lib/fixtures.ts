import { asc, eq } from "drizzle-orm";
import { db, matches } from "@/db";
import { toPublicLogoUrl } from "@/lib/media-url";
import { cachePublicData } from "@/lib/public-cache";

/** Every match of this season. What only the match page shows is left out. */
export const loadFixtures = cachePublicData(
  "fixtures",
  async () => {
    const data = await db.query.matches.findMany({
      orderBy: [asc(matches.match_date), asc(matches.match_time)],
      columns: {
        id: true,
        team_a_id: true,
        team_b_id: true,
        match_date: true,
        match_time: true,
        venue: true,
        status: true,
        sets_team_a: true,
        sets_team_b: true,
        set_scores: true,
        current_set: true,
        points_team_a: true,
        points_team_b: true,
        match_type: true,
        bracket_round: true,
      },
      with: {
        team_a: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
        team_b: {
          columns: { id: true, name: true, logo_url: true, color_theme: true },
        },
      },
    });

    return data.map((m) => ({
      ...m,
      team_a: m.team_a
        ? { ...m.team_a, logo_url: toPublicLogoUrl(m.team_a.id, m.team_a.logo_url) }
        : null,
      team_b: m.team_b
        ? { ...m.team_b, logo_url: toPublicLogoUrl(m.team_b.id, m.team_b.logo_url) }
        : null,
    }));
  }
);

/** Who won each point of one match and where to watch it, which only the match page shows. */
export const loadMatchExtras = cachePublicData("match-extras", async (matchId: string) => {
  const [match] = await db
    .select({ point_log: matches.point_log, video_urls: matches.video_urls })
    .from(matches)
    .where(eq(matches.id, matchId));
  return match ?? { point_log: [], video_urls: [] };
});
