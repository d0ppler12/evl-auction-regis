/**
 * One-time idempotent migration script: Supabase (Postgres + Storage) -> Neon Postgres (+ Cloudflare R2).
 *
 * Usage:
 *   1. Add DATABASE_URL (and optionally R2_* keys) to .env.local while keeping NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY
 *   2. Run: npx drizzle-kit push
 *   3. Run: node scripts/migrate-from-supabase.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { neon } from "@neondatabase/serverless";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const databaseUrl = process.env.DATABASE_URL;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
if (!databaseUrl) {
  console.error("Missing DATABASE_URL (Neon connection string) in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const sql = neon(databaseUrl);

const r2Enabled = Boolean(
  process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME &&
    process.env.R2_PUBLIC_URL
);

const r2Client = r2Enabled
  ? new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    })
  : null;

async function migrateAssetUrl(url, folder) {
  if (!url || !r2Enabled || !r2Client) return url;
  if (!url.includes(supabaseUrl) && !url.startsWith("data:image/")) return url;

  try {
    let buffer;
    let contentType = "image/jpeg";
    let ext = "jpg";

    if (url.startsWith("data:image/")) {
      const match = url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) return url;
      contentType = match[1];
      ext = contentType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      buffer = Buffer.from(match[2], "base64");
    } else {
      const res = await fetch(url);
      if (!res.ok) return url;
      contentType = res.headers.get("content-type") || "image/jpeg";
      const cleanPath = url.split("?")[0];
      const urlExt = cleanPath.split(".").pop();
      ext = urlExt && urlExt.length <= 5 ? urlExt : "jpg";
      buffer = Buffer.from(await res.arrayBuffer());
    }

    const key = `${folder}/migrated-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    await r2Client.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      })
    );

    const publicBase = process.env.R2_PUBLIC_URL.replace(/\/+$/, "");
    return `${publicBase}/${key}`;
  } catch (err) {
    console.warn(`Failed migrating asset (${url.slice(0, 60)}):`, err.message);
    return url;
  }
}

async function fetchAll(table) {
  const { data, error } = await supabase.from(table).select("*");
  if (error) {
    console.warn(`Skipping ${table}: ${error.message}`);
    return [];
  }
  return data || [];
}

async function main() {
  console.log("Starting Supabase -> Neon migration...");
  console.log(`Cloudflare R2 asset migration: ${r2Enabled ? "ENABLED" : "DISABLED (keeping existing URLs)"}`);

  const teamsData = await fetchAll("teams");
  for (const t of teamsData) {
    const logoUrl = await migrateAssetUrl(t.logo_url, "team-logos");
    await sql`
      INSERT INTO teams (id, name, owner_name, is_playing_owner, total_purse, purse_remaining, logo_url, color_theme, group_name, created_at)
      VALUES (${t.id}, ${t.name}, ${t.owner_name}, ${t.is_playing_owner ?? false}, ${t.total_purse ?? 100000}, ${t.purse_remaining ?? 100000}, ${logoUrl}, ${t.color_theme}, ${t.group_name ?? "A"}, ${t.created_at ?? new Date().toISOString()})
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        owner_name = EXCLUDED.owner_name,
        is_playing_owner = EXCLUDED.is_playing_owner,
        total_purse = EXCLUDED.total_purse,
        purse_remaining = EXCLUDED.purse_remaining,
        logo_url = EXCLUDED.logo_url,
        color_theme = EXCLUDED.color_theme,
        group_name = EXCLUDED.group_name
    `;
  }
  console.log(`Migrated teams: ${teamsData.length}`);

  const playersData = await fetchAll("players");
  for (const p of playersData) {
    const photoUrl = await migrateAssetUrl(p.photo_url, "player-photos");
    await sql`
      INSERT INTO players (
        id, full_name, age, phone_number, wing_building, jersey_name, jersey_size, jersey_number,
        utr_number, playing_position, volleyball_experience, previous_tournament_experience,
        photo_url, instagram_id, base_price, status, auction_status, team_id, sold_price,
        email, password, gender, created_at
      )
      VALUES (
        ${p.id}, ${p.full_name}, ${p.age}, ${p.phone_number}, ${p.wing_building}, ${p.jersey_name},
        ${p.jersey_size}, ${p.jersey_number}, ${p.utr_number}, ${p.playing_position},
        ${p.volleyball_experience}, ${p.previous_tournament_experience}, ${photoUrl},
        ${p.instagram_id}, ${p.base_price ?? 0}, ${p.status ?? "pending_approval"},
        ${p.auction_status ?? "unsold"}, ${p.team_id}, ${p.sold_price},
        ${p.email}, ${p.password}, ${p.gender}, ${p.created_at ?? new Date().toISOString()}
      )
      ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        photo_url = EXCLUDED.photo_url,
        status = EXCLUDED.status,
        auction_status = EXCLUDED.auction_status,
        team_id = EXCLUDED.team_id,
        sold_price = EXCLUDED.sold_price
    `;
  }
  console.log(`Migrated players: ${playersData.length}`);

  const stateData = await fetchAll("auction_state");
  for (const s of stateData) {
    await sql`
      INSERT INTO auction_state (id, current_player_id, current_bid, current_bid_team_id, is_active, updated_at)
      VALUES (${s.id}, ${s.current_player_id}, ${s.current_bid ?? 0}, ${s.current_bid_team_id}, ${s.is_active ?? false}, ${s.updated_at ?? new Date().toISOString()})
      ON CONFLICT (id) DO UPDATE SET
        current_player_id = EXCLUDED.current_player_id,
        current_bid = EXCLUDED.current_bid,
        current_bid_team_id = EXCLUDED.current_bid_team_id,
        is_active = EXCLUDED.is_active,
        updated_at = EXCLUDED.updated_at
    `;
  }
  console.log(`Migrated auction_state: ${stateData.length}`);

  const orderData = await fetchAll("auction_order");
  for (const o of orderData) {
    await sql`
      INSERT INTO auction_order (id, player_id, sequence_number, is_completed)
      VALUES (${o.id}, ${o.player_id}, ${o.sequence_number}, ${o.is_completed ?? false})
      ON CONFLICT (player_id) DO UPDATE SET
        sequence_number = EXCLUDED.sequence_number,
        is_completed = EXCLUDED.is_completed
    `;
  }
  console.log(`Migrated auction_order: ${orderData.length}`);

  const bidsData = await fetchAll("bids");
  for (const b of bidsData) {
    await sql`
      INSERT INTO bids (id, player_id, team_id, amount, created_at)
      VALUES (${b.id}, ${b.player_id}, ${b.team_id}, ${b.amount}, ${b.created_at ?? new Date().toISOString()})
      ON CONFLICT (id) DO NOTHING
    `;
  }
  console.log(`Migrated bids: ${bidsData.length}`);

  const matchesData = await fetchAll("matches");
  for (const m of matchesData) {
    await sql`
      INSERT INTO matches (
        id, team_a_id, team_b_id, match_date, match_time, venue, status,
        sets_team_a, sets_team_b, points_team_a, points_team_b, current_set,
        live_feed, match_type, bracket_round, created_at, updated_at
      )
      VALUES (
        ${m.id}, ${m.team_a_id}, ${m.team_b_id}, ${m.match_date}, ${m.match_time},
        ${m.venue ?? "Eternia Arena"}, ${m.status ?? "scheduled"},
        ${m.sets_team_a ?? 0}, ${m.sets_team_b ?? 0},
        ${m.points_team_a ?? 0}, ${m.points_team_b ?? 0}, ${m.current_set ?? 1},
        ${JSON.stringify(m.live_feed ?? [])}::jsonb, ${m.match_type ?? "league"},
        ${m.bracket_round}, ${m.created_at ?? new Date().toISOString()}, ${m.updated_at ?? new Date().toISOString()}
      )
      ON CONFLICT (id) DO UPDATE SET
        status = EXCLUDED.status,
        sets_team_a = EXCLUDED.sets_team_a,
        sets_team_b = EXCLUDED.sets_team_b,
        points_team_a = EXCLUDED.points_team_a,
        points_team_b = EXCLUDED.points_team_b,
        current_set = EXCLUDED.current_set,
        live_feed = EXCLUDED.live_feed
    `;
  }
  console.log(`Migrated matches: ${matchesData.length}`);

  const standingsData = await fetchAll("team_standings");
  for (const st of standingsData) {
    await sql`
      INSERT INTO team_standings (team_id, played, wins, losses, sets_won, sets_lost, points, updated_at)
      VALUES (${st.team_id}, ${st.played ?? 0}, ${st.wins ?? 0}, ${st.losses ?? 0}, ${st.sets_won ?? 0}, ${st.sets_lost ?? 0}, ${st.points ?? 0}, ${st.updated_at ?? new Date().toISOString()})
      ON CONFLICT (team_id) DO UPDATE SET
        played = EXCLUDED.played,
        wins = EXCLUDED.wins,
        losses = EXCLUDED.losses,
        sets_won = EXCLUDED.sets_won,
        sets_lost = EXCLUDED.sets_lost,
        points = EXCLUDED.points,
        updated_at = EXCLUDED.updated_at
    `;
  }
  console.log(`Migrated team_standings: ${standingsData.length}`);

  console.log("Migration complete!");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
