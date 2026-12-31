import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import {
  db,
  auctionOrder,
  auctionState,
  bids,
  leagueSettings,
  matches,
  players,
  seasonArchives,
  teams,
  teamStandings,
} from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { revalidatePastSeasons, revalidatePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";
import { publishAblyEvent } from "@/lib/ably-server";
import { MAX_SQUAD_SIZE } from "@/lib/max-bid";
import { toPublicLogoUrl } from "@/lib/media-url";
import { MAX_REGISTRATION_LIMIT } from "@/lib/registration-limit";
import { fillPlaces, lockPlaces } from "@/lib/waitlist";

export const dynamic = "force-dynamic";

async function getOrCreateSettings() {
  const [existing] = await db
    .select()
    .from(leagueSettings)
    .where(eq(leagueSettings.id, 1));
  if (existing) return existing;

  const [inserted] = await db
    .insert(leagueSettings)
    .values({
      id: 1,
      current_season_label: "EVL 4.0",
      registration_open: true,
      auction_title: "EVL 4.0 MEGA AUCTION",
      updated_at: new Date().toISOString(),
    })
    .onConflictDoNothing({ target: leagueSettings.id })
    .returning();

  return (
    inserted ??
    (await db.select().from(leagueSettings).where(eq(leagueSettings.id, 1)))[0]
  );
}

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const [settings, teamRows, archives] = await Promise.all([
      getOrCreateSettings(),
      db
        .select({
          id: teams.id,
          name: teams.name,
          logo_url: teams.logo_url,
          color_theme: teams.color_theme,
        })
        .from(teams)
        .where(PLAYING_THIS_SEASON)
        .orderBy(asc(teams.name)),
      db
        .select({
          id: seasonArchives.id,
          season_name: seasonArchives.season_name,
          winner_team_name: seasonArchives.winner_team_name,
          runner_up_team_name: seasonArchives.runner_up_team_name,
          archived_at: seasonArchives.archived_at,
        })
        .from(seasonArchives)
        .orderBy(desc(seasonArchives.archived_at)),
    ]);

    return NextResponse.json({
      settings,
      teams: teamRows.map((t) => ({
        ...t,
        logo_url: toPublicLogoUrl(t.id, t.logo_url),
      })),
      archives,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const current = await getOrCreateSettings();
    const body = await req.json();
    const updates: Partial<typeof leagueSettings.$inferInsert> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body.current_season_label === "string" && body.current_season_label.trim()) {
      updates.current_season_label = body.current_season_label.trim();
    }
    if (typeof body.registration_open === "boolean") {
      updates.registration_open = body.registration_open;
    }
    if (typeof body.squads_published === "boolean") {
      updates.squads_published = body.squads_published;
    }
    if (typeof body.auction_title === "string" && body.auction_title.trim()) {
      updates.auction_title = body.auction_title.trim();
    }
    if (body.squad_size !== undefined) {
      const squadSize = Number(body.squad_size);
      if (!Number.isInteger(squadSize) || squadSize < 1 || squadSize > MAX_SQUAD_SIZE) {
        return NextResponse.json(
          { error: `Players per team must be a whole number from 1 to ${MAX_SQUAD_SIZE}` },
          { status: 400 }
        );
      }
      updates.squad_size = squadSize;
    }
    if (body.registration_limit !== undefined) {
      const limit = Number(body.registration_limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_REGISTRATION_LIMIT) {
        return NextResponse.json(
          { error: `Player limit must be a whole number from 1 to ${MAX_REGISTRATION_LIMIT}` },
          { status: 400 }
        );
      }
      updates.registration_limit = limit;
    }

    // A higher limit opens places, which go to the players who have waited longest.
    const [, [updated], movedUp] = await db.batch([
      lockPlaces(),
      db.update(leagueSettings).set(updates).where(eq(leagueSettings.id, 1)).returning(),
      fillPlaces(),
    ]);

    revalidatePublicData();
    if (updated.squad_size !== current.squad_size) {
      await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "squad_size" });
    }
    if (movedUp.length > 0) {
      await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "waitlist_moved_up" });
    }
    return NextResponse.json({ ...updated, movedUp });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await req.json();
    if (body.action !== "archive_and_reset_season") {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    const completedSeasonName = String(body.completed_season_name || "").trim();
    const nextSeasonName = String(body.next_season_name || "").trim();
    const winnerTeamId = body.winner_team_id ? String(body.winner_team_id) : null;
    const runnerUpTeamId = body.runner_up_team_id ? String(body.runner_up_team_id) : null;
    const resetMatches = body.reset_matches !== false;

    if (!completedSeasonName || !nextSeasonName || !winnerTeamId || !runnerUpTeamId) {
      return NextResponse.json(
        {
          error:
            "Completed season name, next season name, winner team, and runner-up team are required.",
        },
        { status: 400 }
      );
    }

    const [allTeams, allStandings, allMatches, allPlayers] = await Promise.all([
      db.select().from(teams),
      db.select().from(teamStandings),
      db
        .select()
        .from(matches)
        .orderBy(asc(matches.match_date), asc(matches.match_time)),
      // Named columns, because every player's photo is stored in the row too.
      db
        .select({
          id: players.id,
          full_name: players.full_name,
          jersey_number: players.jersey_number,
          status: players.status,
          auction_status: players.auction_status,
          team_id: players.team_id,
          base_price: players.base_price,
          sold_price: players.sold_price,
          season_history: players.season_history,
        })
        .from(players),
    ]);

    const teamMap = new Map(allTeams.map((t) => [t.id, t]));
    const winnerTeam = teamMap.get(winnerTeamId);
    const runnerUpTeam = teamMap.get(runnerUpTeamId);

    if (!winnerTeam || !runnerUpTeam) {
      return NextResponse.json({ error: "Selected teams not found" }, { status: 404 });
    }

    const standingsSnapshot = allStandings
      .filter((s) => teamMap.get(s.team_id)?.playing_this_season)
      .map((s) => {
        const t = teamMap.get(s.team_id);
        return {
          team_id: s.team_id,
          name: t?.name || "Team",
          logo_url: toPublicLogoUrl(s.team_id, t?.logo_url),
          color_theme: t?.color_theme || null,
          group_name: t?.group_name || "A",
          played: s.played ?? 0,
          wins: s.wins ?? 0,
          losses: s.losses ?? 0,
          sets_won: s.sets_won ?? 0,
          sets_lost: s.sets_lost ?? 0,
          points: s.points ?? 0,
        };
      })
      .sort(
        (a, b) =>
          b.points - a.points || b.sets_won - b.sets_lost - (a.sets_won - a.sets_lost)
      );

    const matchesSnapshot = allMatches.map((m) => {
      const ta = teamMap.get(m.team_a_id);
      const tb = teamMap.get(m.team_b_id);
      return {
        id: m.id,
        match_date: m.match_date,
        match_time: m.match_time,
        venue: m.venue,
        status: m.status,
        sets_team_a: m.sets_team_a ?? 0,
        sets_team_b: m.sets_team_b ?? 0,
        set_scores: m.set_scores,
        point_log: m.point_log,
        started_at: m.started_at,
        ended_at: m.ended_at,
        video_urls: m.video_urls,
        match_type: m.match_type,
        bracket_round: m.bracket_round,
        team_a: ta
          ? { id: ta.id, name: ta.name, logo_url: toPublicLogoUrl(ta.id, ta.logo_url) }
          : null,
        team_b: tb
          ? { id: tb.id, name: tb.name, logo_url: toPublicLogoUrl(tb.id, tb.logo_url) }
          : null,
      };
    });

    const rostersSnapshot: unknown[] = [];
    const now = new Date().toISOString();

    for (const p of allPlayers) {
      if (p.auction_status === "sold" && p.team_id) {
        const t = teamMap.get(p.team_id);
        if (t) {
          const honor =
            t.id === winnerTeam.id
              ? `Winner of ${completedSeasonName}`
              : t.id === runnerUpTeam.id
                ? `Runners Up of ${completedSeasonName}`
                : null;

          const logoPublic = toPublicLogoUrl(t.id, t.logo_url);
          rostersSnapshot.push({
            player_id: p.id,
            full_name: p.full_name,
            jersey_number: p.jersey_number,
            team_id: t.id,
            team_name: t.name,
            team_logo_url: logoPublic,
            sold_price: p.sold_price ?? p.base_price ?? 0,
            honor,
          });

          const existingHistory = Array.isArray(p.season_history) ? p.season_history : [];
          const filtered = existingHistory.filter((h) => h.season !== completedSeasonName);
          const nextHistory = [
            {
              season: completedSeasonName,
              team_id: t.id,
              team_name: t.name,
              team_logo_url: logoPublic,
              sold_price: p.sold_price ?? null,
              honor,
            },
            ...filtered,
          ];

          await db
            .update(players)
            .set({
              previous_team_id: p.team_id,
              previous_sold_price: p.sold_price ?? null,
              season_history: nextHistory,
              confirmed_season: null,
              season_registered_at: null,
              status: "pending",
              team_id: null,
              sold_price: null,
              auction_status: "unsold",
            })
            .where(eq(players.id, p.id));
          continue;
        }
      }

      // Reset any unsold/in_auction players for the new season
      await db
        .update(players)
        .set({
          confirmed_season: null,
          season_registered_at: null,
          // Keep rejections, so a rejected player goes back to review if they register again.
          status: p.status === "rejected" ? "rejected" : "pending",
          team_id: null,
          sold_price: null,
          auction_status: "unsold",
        })
        .where(eq(players.id, p.id));
    }

    await db
      .insert(seasonArchives)
      .values({
        season_name: completedSeasonName,
        winner_team_id: winnerTeam.id,
        winner_team_name: winnerTeam.name,
        winner_team_logo: toPublicLogoUrl(winnerTeam.id, winnerTeam.logo_url),
        runner_up_team_id: runnerUpTeam.id,
        runner_up_team_name: runnerUpTeam.name,
        runner_up_team_logo: toPublicLogoUrl(runnerUpTeam.id, runnerUpTeam.logo_url),
        standings_snapshot: standingsSnapshot,
        matches_snapshot: matchesSnapshot,
        rosters_snapshot: rostersSnapshot,
        archived_at: now,
      })
      .onConflictDoUpdate({
        target: seasonArchives.season_name,
        set: {
          winner_team_id: winnerTeam.id,
          winner_team_name: winnerTeam.name,
          winner_team_logo: toPublicLogoUrl(winnerTeam.id, winnerTeam.logo_url),
          runner_up_team_id: runnerUpTeam.id,
          runner_up_team_name: runnerUpTeam.name,
          runner_up_team_logo: toPublicLogoUrl(runnerUpTeam.id, runnerUpTeam.logo_url),
          standings_snapshot: standingsSnapshot,
          matches_snapshot: matchesSnapshot,
          rosters_snapshot: rostersSnapshot,
          archived_at: now,
        },
      });

    // Reset team purses, bids, auction order, auction state, standings & optionally matches
    for (const t of allTeams) {
      await db
        .update(teams)
        .set({ purse_remaining: t.total_purse ?? 100000 })
        .where(eq(teams.id, t.id));
    }

    await db.update(auctionOrder).set({ is_completed: false });
    await db.delete(bids);
    await db
      .update(auctionState)
      .set({
        current_player_id: null,
        current_bid: 0,
        current_bid_team_id: null,
        is_active: false,
        updated_at: now,
      })
      .where(eq(auctionState.id, 1));

    await db.update(teamStandings).set({
      played: 0,
      wins: 0,
      losses: 0,
      sets_won: 0,
      sets_lost: 0,
      points: 0,
      updated_at: now,
    });

    if (resetMatches) {
      await db.delete(matches);
    }

    await getOrCreateSettings();
    const [updatedSettings] = await db
      .update(leagueSettings)
      .set({
        current_season_label: nextSeasonName,
        auction_title: `${nextSeasonName} MEGA AUCTION`,
        squads_published: false,
        updated_at: now,
      })
      .where(eq(leagueSettings.id, 1))
      .returning();

    revalidatePublicData();
    revalidatePastSeasons();
    await Promise.all([
      publishAblyEvent("evl_auction_sync", "full_sync", {
        reason: "season_rollover",
      }),
      publishAblyEvent("evl_fixtures_sync", "match_updated", {
        reason: "season_rollover",
      }),
    ]);

    return NextResponse.json({
      success: true,
      archivedSeason: completedSeasonName,
      settings: updatedSettings,
    });
  } catch (e: any) {
    console.error("Season rollover error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
