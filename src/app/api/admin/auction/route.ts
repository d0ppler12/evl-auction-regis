import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db, auctionOrder, auctionState, bids, leagueSettings, players, teams } from "@/db";
import { isAdminAuthenticated, unauthorizedResponse } from "@/lib/admin-auth";
import { DEFAULT_SQUAD_SIZE } from "@/lib/max-bid";
import { publishAblyEvent } from "@/lib/ably-server";
import { queueSoldAlertSafely } from "@/lib/alert-queue";
import { IN_THIS_AUCTION } from "@/lib/player-db";
import { revalidatePublicData } from "@/lib/public-cache";
import { PLAYING_THIS_SEASON } from "@/lib/season-teams";
import { sqlPublicPhotoExpr, toPublicLogoUrl } from "@/lib/media-url";

export const dynamic = "force-dynamic";

const PUBLIC_PLAYER_PROJECTION = {
  id: players.id,
  full_name: players.full_name,
  photo_url: sqlPublicPhotoExpr(players.id, players.photo_url),
  auction_status: players.auction_status,
  base_price: players.base_price,
  team_id: players.team_id,
  sold_price: players.sold_price,
  jersey_number: players.jersey_number,
  wing_building: players.wing_building,
  volleyball_experience: players.volleyball_experience,
  previous_tournament_experience: players.previous_tournament_experience,
  playing_position: players.playing_position,
  status: players.status,
  created_at: players.created_at,
};

export async function GET() {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const [playerRows, teamRows, existingStates, settingsRows] = await Promise.all([
      db.select(PUBLIC_PLAYER_PROJECTION).from(players).where(IN_THIS_AUCTION),
      db
        .select({
          id: teams.id,
          name: teams.name,
          logo_url: teams.logo_url,
          color_theme: teams.color_theme,
          purse_remaining: teams.purse_remaining,
          total_purse: teams.total_purse,
          owner_name: teams.owner_name,
          group_name: teams.group_name,
        })
        .from(teams)
        .where(PLAYING_THIS_SEASON)
        .orderBy(asc(teams.name)),
      db.select().from(auctionState).where(eq(auctionState.id, 1)),
      db
        .select({ squad_size: leagueSettings.squad_size })
        .from(leagueSettings)
        .where(eq(leagueSettings.id, 1)),
    ]);

    let state = existingStates[0];
    if (!state) {
      const [inserted] = await db
        .insert(auctionState)
        .values({
          id: 1,
          current_bid: 0,
          is_active: false,
          updated_at: new Date().toISOString(),
        })
        .onConflictDoNothing({ target: auctionState.id })
        .returning();
      state =
        inserted ??
        (await db.select().from(auctionState).where(eq(auctionState.id, 1)))[0];
    }

    const existingOrder = await db
      .select()
      .from(auctionOrder)
      .orderBy(asc(auctionOrder.sequence_number));

    const orderMap = new Map<string, number>();
    let maxSeq = 0;
    for (const o of existingOrder) {
      if (o.player_id) {
        orderMap.set(o.player_id, o.sequence_number);
        if (o.sequence_number > maxSeq) maxSeq = o.sequence_number;
      }
    }

    const missingUnsold = playerRows.filter(
      (p) =>
        p.status === "approved" &&
        (p.auction_status === "unsold" || !p.auction_status) &&
        !orderMap.has(p.id)
    );

    if (missingUnsold.length > 0) {
      const shuffled = [...missingUnsold].sort(() => Math.random() - 0.5);
      for (const p of shuffled) {
        maxSeq += 1;
        orderMap.set(p.id, maxSeq);
        await db
          .insert(auctionOrder)
          .values({
            player_id: p.id,
            sequence_number: maxSeq,
            is_completed: false,
          })
          .onConflictDoNothing({ target: auctionOrder.player_id });
      }
    }

    const sortedPlayers = [...playerRows].sort((a, b) => {
      const seqA = orderMap.get(a.id);
      const seqB = orderMap.get(b.id);
      if (seqA !== undefined && seqB !== undefined) return seqA - seqB;
      if (seqA !== undefined) return -1;
      if (seqB !== undefined) return 1;
      return String(a.created_at || "").localeCompare(String(b.created_at || ""));
    });

    const lightTeams = teamRows.map((t) => ({
      ...t,
      logo_url: toPublicLogoUrl(t.id, t.logo_url),
    }));

    const currentPlayer = state?.current_player_id
      ? sortedPlayers.find((p) => p.id === state.current_player_id) ?? null
      : null;

    return NextResponse.json({
      players: sortedPlayers,
      teams: lightTeams,
      auctionState: state,
      currentPlayer,
      squadSize: settingsRows[0]?.squad_size ?? DEFAULT_SQUAD_SIZE,
    });
  } catch (e: any) {
    console.error("Admin auction GET error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) return unauthorizedResponse();

  try {
    const body = await req.json();
    const { action } = body;
    const now = new Date().toISOString();

    if (action === "set_player") {
      const playerId = body.player_id;

      // An auction page left open can still list a player who was since removed from the season.
      const [player] = await db
        .update(players)
        .set({ auction_status: "in_auction" })
        .where(and(eq(players.id, playerId), IN_THIS_AUCTION))
        .returning(PUBLIC_PLAYER_PROJECTION);

      if (!player) {
        return NextResponse.json(
          { error: "This player isn't registered for this season" },
          { status: 404 }
        );
      }

      // Return any previously live player that wasn't sold back to 'unsold'
      await db
        .update(players)
        .set({ auction_status: "unsold" })
        .where(and(eq(players.auction_status, "in_auction"), ne(players.id, player.id)));

      const [updatedState] = await db
        .update(auctionState)
        .set({
          current_player_id: player.id,
          current_bid: player.base_price || 0,
          current_bid_team_id: null,
          is_active: true,
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
        currentPlayer: player,
        updatedPlayer: {
          id: player.id,
          auction_status: player.auction_status,
          team_id: player.team_id,
          sold_price: player.sold_price,
          base_price: player.base_price,
        },
      });

      return NextResponse.json({
        auctionState: updatedState,
        currentPlayer: player,
      });
    }

    if (action === "clear_block") {
      await db
        .update(players)
        .set({ auction_status: "unsold" })
        .where(eq(players.auction_status, "in_auction"));

      const [updatedState] = await db
        .update(auctionState)
        .set({
          current_player_id: null,
          current_bid: 0,
          current_bid_team_id: null,
          is_active: false,
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
        currentPlayer: null,
      });

      return NextResponse.json({ auctionState: updatedState });
    }

    if (action === "bid") {
      const teamId = body.team_id;
      const [state] = await db
        .select()
        .from(auctionState)
        .where(eq(auctionState.id, 1));

      if (!state || !state.current_player_id) {
        return NextResponse.json({ error: "No active player on block" }, { status: 400 });
      }

      const [team] = await db.select().from(teams).where(eq(teams.id, teamId));
      if (!team) {
        return NextResponse.json({ error: "Team not found" }, { status: 404 });
      }

      if (!team.playing_this_season) {
        return NextResponse.json(
          { error: `${team.name} isn't playing this season` },
          { status: 400 }
        );
      }

      const newBid =
        body.amount !== undefined && body.amount !== null && !Number.isNaN(Number(body.amount))
          ? Number(body.amount)
          : (state.current_bid || 0) + Number(body.increment || 0);

      if ((team.purse_remaining || 0) < newBid) {
        return NextResponse.json(
          { error: `${team.name} has insufficient purse remaining` },
          { status: 400 }
        );
      }

      const [updatedState] = await db
        .update(auctionState)
        .set({
          current_bid: newBid,
          current_bid_team_id: teamId,
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      await db.insert(bids).values({
        player_id: state.current_player_id,
        team_id: teamId,
        amount: newBid,
      });

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
      });

      return NextResponse.json({ auctionState: updatedState });
    }

    if (action === "sold") {
      const [state] = await db
        .select()
        .from(auctionState)
        .where(eq(auctionState.id, 1));

      if (!state || !state.current_player_id || !state.current_bid_team_id) {
        return NextResponse.json(
          { error: "Cannot sell without an active player and winning team" },
          { status: 400 }
        );
      }

      const [team] = await db
        .select()
        .from(teams)
        .where(eq(teams.id, state.current_bid_team_id));

      if (!team) {
        return NextResponse.json({ error: "Winning team not found" }, { status: 404 });
      }

      const finalPrice = state.current_bid || 0;
      const newPurse = Math.max(0, (team.purse_remaining || 0) - finalPrice);

      const [updatedTeam] = await db
        .update(teams)
        .set({ purse_remaining: newPurse })
        .where(eq(teams.id, team.id))
        .returning();

      const [updatedPlayer] = await db
        .update(players)
        .set({
          auction_status: "sold",
          team_id: team.id,
          sold_price: finalPrice,
        })
        .where(eq(players.id, state.current_player_id))
        .returning(PUBLIC_PLAYER_PROJECTION);

      await db
        .update(auctionOrder)
        .set({ is_completed: true })
        .where(eq(auctionOrder.player_id, state.current_player_id));

      const [updatedState] = await db
        .update(auctionState)
        .set({
          is_active: false,
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
        updatedTeam: {
          id: updatedTeam.id,
          purse_remaining: updatedTeam.purse_remaining,
        },
        updatedPlayer: {
          id: updatedPlayer.id,
          auction_status: updatedPlayer.auction_status,
          team_id: updatedPlayer.team_id,
          sold_price: updatedPlayer.sold_price,
        },
      });
      await queueSoldAlertSafely({
        playerId: updatedPlayer.id,
        teamId: team.id,
        price: finalPrice,
        soldAt: now,
      });

      return NextResponse.json({
        auctionState: updatedState,
        team: updatedTeam,
        player: updatedPlayer,
      });
    }

    if (action === "unsold") {
      const [state] = await db
        .select()
        .from(auctionState)
        .where(eq(auctionState.id, 1));

      let updatedPlayer = null;
      if (state?.current_player_id) {
        const [p] = await db
          .update(players)
          .set({
            auction_status: "unsold",
            team_id: null,
            sold_price: null,
          })
          .where(eq(players.id, state.current_player_id))
          .returning(PUBLIC_PLAYER_PROJECTION);
        updatedPlayer = p ?? null;

        await db
          .update(auctionOrder)
          .set({ is_completed: true })
          .where(eq(auctionOrder.player_id, state.current_player_id));
      }

      const [updatedState] = await db
        .update(auctionState)
        .set({
          is_active: false,
          current_bid_team_id: null,
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
        updatedPlayer: updatedPlayer
          ? {
              id: updatedPlayer.id,
              auction_status: updatedPlayer.auction_status,
              team_id: updatedPlayer.team_id,
              sold_price: updatedPlayer.sold_price,
            }
          : null,
      });

      return NextResponse.json({ auctionState: updatedState, player: updatedPlayer });
    }

    if (action === "pause" || action === "resume") {
      const [updatedState] = await db
        .update(auctionState)
        .set({
          is_active: action === "resume",
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
      });

      return NextResponse.json({ auctionState: updatedState });
    }

    if (action === "reset_lot") {
      const [state] = await db
        .select()
        .from(auctionState)
        .where(eq(auctionState.id, 1));

      let basePrice = 0;
      if (state?.current_player_id) {
        const [player] = await db
          .select({ base_price: players.base_price })
          .from(players)
          .where(eq(players.id, state.current_player_id));
        basePrice = player?.base_price || 0;
      }

      const [updatedState] = await db
        .update(auctionState)
        .set({
          current_bid: basePrice,
          current_bid_team_id: null,
          is_active: true,
          updated_at: now,
        })
        .where(eq(auctionState.id, 1))
        .returning();

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "auction_updated", {
        auctionState: updatedState,
      });

      return NextResponse.json({ auctionState: updatedState });
    }

    if (action === "shuffle_pool") {
      const allPlayers = await db.select({
        id: players.id,
        status: players.status,
        auction_status: players.auction_status,
      }).from(players).where(IN_THIS_AUCTION);

      const unsoldApproved = allPlayers.filter(
        (p) => p.status === "approved" && (p.auction_status === "unsold" || !p.auction_status)
      );

      for (let i = unsoldApproved.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [unsoldApproved[i], unsoldApproved[j]] = [unsoldApproved[j], unsoldApproved[i]];
      }

      for (let idx = 0; idx < unsoldApproved.length; idx++) {
        const seq = idx + 1;
        await db
          .insert(auctionOrder)
          .values({
            player_id: unsoldApproved[idx].id,
            sequence_number: seq,
            is_completed: false,
          })
          .onConflictDoUpdate({
            target: auctionOrder.player_id,
            set: { sequence_number: seq, is_completed: false },
          });
      }

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "shuffle_pool" });
      return NextResponse.json({ success: true, count: unsoldApproved.length });
    }

    if (action === "release_player") {
      const playerId = body.player_id || body.playerId;
      if (!playerId) {
        return NextResponse.json({ error: "player_id required" }, { status: 400 });
      }

      const [player] = await db
        .select({ team_id: players.team_id, auction_status: players.auction_status })
        .from(players)
        .where(eq(players.id, playerId));

      if (!player) {
        return NextResponse.json({ error: "Player not found" }, { status: 404 });
      }
      if (!player.team_id && player.auction_status !== "sold") {
        return NextResponse.json({ error: "This sale was already undone" }, { status: 409 });
      }

      // One transaction, so the refund and the player's status can't get out of step. Locking
      // the player first means a repeated click finds no team and refunds nothing.
      const [, [updatedTeam], [updatedPlayer], , , [updatedState]] = await db.batch([
        db.select({ id: players.id }).from(players).where(eq(players.id, playerId)).for("update"),
        db
          .update(teams)
          .set({
            purse_remaining: sql`coalesce(${teams.purse_remaining}, 0) + coalesce((select sold_price from players where id = ${playerId}), 0)`,
          })
          .where(sql`${teams.id} = (select team_id from players where id = ${playerId})`)
          .returning({ id: teams.id, purse_remaining: teams.purse_remaining }),
        db
          .update(players)
          .set({ team_id: null, sold_price: null, auction_status: "unsold" })
          .where(eq(players.id, playerId))
          .returning(PUBLIC_PLAYER_PROJECTION),
        db
          .update(auctionOrder)
          .set({ is_completed: false })
          .where(eq(auctionOrder.player_id, playerId)),
        // Just sold and still on the block: take the player off it.
        db
          .update(auctionState)
          .set({
            current_player_id: null,
            current_bid: 0,
            current_bid_team_id: null,
            is_active: false,
          })
          .where(and(eq(auctionState.id, 1), eq(auctionState.current_player_id, playerId))),
        db
          .update(auctionState)
          .set({ updated_at: now })
          .where(eq(auctionState.id, 1))
          .returning(),
      ]);

      revalidatePublicData();
      await publishAblyEvent("evl_auction_sync", "full_sync", { reason: "release_player" });
      return NextResponse.json({
        auctionState: updatedState,
        team: updatedTeam,
        player: updatedPlayer,
      });
    }

    return NextResponse.json({ error: "Invalid auction action" }, { status: 400 });
  } catch (e: any) {
    console.error("Admin auction POST error:", e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
