import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { DEFAULT_BASE_PRICE } from "../lib/base-price";
import { DEFAULT_REGISTRATION_LIMIT } from "../lib/registration-limit";
import type { PointLog } from "@/lib/point-log";
import type { SetScore } from "@/lib/set-scores";

export const teams = pgTable("teams", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  owner_name: text("owner_name").notNull(),
  is_playing_owner: boolean("is_playing_owner").default(false),
  total_purse: integer("total_purse").default(100000),
  purse_remaining: integer("purse_remaining").default(100000),
  logo_url: text("logo_url"),
  color_theme: text("color_theme"),
  group_name: text("group_name").default("A"),
  /** Off for a team that sits this season out. It stays in past seasons and player history. */
  playing_this_season: boolean("playing_this_season").notNull().default(true),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

export const players = pgTable("players", {
  id: uuid("id").defaultRandom().primaryKey(),
  full_name: text("full_name").notNull(),
  age: integer("age"),
  phone_number: text("phone_number"),
  wing_building: text("wing_building"),
  jersey_name: text("jersey_name"),
  jersey_size: text("jersey_size"),
  jersey_number: integer("jersey_number"),
  utr_number: text("utr_number"),
  playing_position: text("playing_position"),
  volleyball_experience: text("volleyball_experience"),
  previous_tournament_experience: text("previous_tournament_experience"),
  photo_url: text("photo_url"),
  instagram_id: text("instagram_id"),
  base_price: integer("base_price").default(DEFAULT_BASE_PRICE),
  status: text("status").default("pending_approval"),
  auction_status: text("auction_status").default("unsold"),
  team_id: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
  sold_price: integer("sold_price"),
  previous_team_id: uuid("previous_team_id").references(() => teams.id, { onDelete: "set null" }),
  previous_sold_price: integer("previous_sold_price"),
  season_history: jsonb("season_history")
    .$type<
      Array<{
        season: string;
        team_id: string | null;
        team_name: string;
        team_logo_url?: string | null;
        sold_price: number | null;
        honor?: string | null;
      }>
    >()
    .default([]),
  confirmed_season: text("confirmed_season"),
  /** When the player entered the current season, which sets the order of the waitlist. */
  season_registered_at: timestamp("season_registered_at", { withTimezone: true, mode: "string" }),
  email: text("email").unique(),
  password: text("password"),
  gender: text("gender"),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

export const bids = pgTable("bids", {
  id: uuid("id").defaultRandom().primaryKey(),
  player_id: uuid("player_id").references(() => players.id, { onDelete: "cascade" }),
  team_id: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

export const auctionState = pgTable("auction_state", {
  id: integer("id").primaryKey().default(1),
  current_player_id: uuid("current_player_id").references(() => players.id, { onDelete: "set null" }),
  current_bid: integer("current_bid").default(0),
  current_bid_team_id: uuid("current_bid_team_id").references(() => teams.id, { onDelete: "set null" }),
  is_active: boolean("is_active").default(false),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

export const auctionOrder = pgTable("auction_order", {
  id: uuid("id").defaultRandom().primaryKey(),
  player_id: uuid("player_id")
    .unique()
    .references(() => players.id, { onDelete: "cascade" }),
  sequence_number: integer("sequence_number").notNull(),
  is_completed: boolean("is_completed").default(false),
});

export const matches = pgTable("matches", {
  id: uuid("id").defaultRandom().primaryKey(),
  team_a_id: uuid("team_a_id")
    .notNull()
    .references(() => teams.id, { onDelete: "cascade" }),
  team_b_id: uuid("team_b_id")
    .notNull()
    .references(() => teams.id, { onDelete: "cascade" }),
  match_date: date("match_date", { mode: "string" }),
  match_time: text("match_time"),
  venue: text("venue").default("Eternia Arena"),
  status: text("status").default("scheduled"),
  sets_team_a: integer("sets_team_a").default(0),
  sets_team_b: integer("sets_team_b").default(0),
  points_team_a: integer("points_team_a").default(0),
  points_team_b: integer("points_team_b").default(0),
  current_set: integer("current_set").default(1),
  set_scores: jsonb("set_scores").$type<SetScore[]>().notNull().default([]),
  point_log: jsonb("point_log").$type<PointLog>().notNull().default([]),
  match_type: text("match_type").default("league"),
  bracket_round: text("bracket_round"),
  /** When the first point was scored and when the match ended. Empty for results typed in by hand. */
  started_at: timestamp("started_at", { withTimezone: true, mode: "string" }),
  ended_at: timestamp("ended_at", { withTimezone: true, mode: "string" }),
  /** Where to watch the match on YouTube: each part of its live stream, then any highlights. */
  video_urls: jsonb("video_urls").$type<string[]>().notNull().default([]),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

/**
 * Private links that let a volunteer score one match. Kept apart from `matches`, whose rows are
 * sent to every visitor.
 */
export const scorerLinks = pgTable("scorer_links", {
  match_id: uuid("match_id")
    .primaryKey()
    .references(() => matches.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
});

export const teamStandings = pgTable("team_standings", {
  team_id: uuid("team_id")
    .primaryKey()
    .references(() => teams.id, { onDelete: "cascade" }),
  played: integer("played").default(0),
  wins: integer("wins").default(0),
  losses: integer("losses").default(0),
  sets_won: integer("sets_won").default(0),
  sets_lost: integer("sets_lost").default(0),
  points: integer("points").default(0),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

// Drizzle Relations
export const teamsRelations = relations(teams, ({ many, one }) => ({
  players: many(players, { relationName: "current_team" }),
  previousPlayers: many(players, { relationName: "previous_team" }),
  standings: one(teamStandings, {
    fields: [teams.id],
    references: [teamStandings.team_id],
  }),
  homeMatches: many(matches, { relationName: "team_a" }),
  awayMatches: many(matches, { relationName: "team_b" }),
}));

export const playersRelations = relations(players, ({ one, many }) => ({
  team: one(teams, {
    fields: [players.team_id],
    references: [teams.id],
    relationName: "current_team",
  }),
  previousTeam: one(teams, {
    fields: [players.previous_team_id],
    references: [teams.id],
    relationName: "previous_team",
  }),
  bids: many(bids),
  auctionOrder: one(auctionOrder, {
    fields: [players.id],
    references: [auctionOrder.player_id],
  }),
}));

export const bidsRelations = relations(bids, ({ one }) => ({
  player: one(players, {
    fields: [bids.player_id],
    references: [players.id],
  }),
  team: one(teams, {
    fields: [bids.team_id],
    references: [teams.id],
  }),
}));

export const matchesRelations = relations(matches, ({ one }) => ({
  team_a: one(teams, {
    fields: [matches.team_a_id],
    references: [teams.id],
    relationName: "team_a",
  }),
  team_b: one(teams, {
    fields: [matches.team_b_id],
    references: [teams.id],
    relationName: "team_b",
  }),
}));

export const teamStandingsRelations = relations(teamStandings, ({ one }) => ({
  team: one(teams, {
    fields: [teamStandings.team_id],
    references: [teams.id],
  }),
}));

export const leagueSettings = pgTable("league_settings", {
  id: integer("id").primaryKey().default(1),
  current_season_label: text("current_season_label").notNull().default("EVL 4.0"),
  registration_open: boolean("registration_open").notNull().default(true),
  auction_title: text("auction_title").notNull().default("EVL AUCTION"),
  squads_published: boolean("squads_published").notNull().default(false),
  squad_size: integer("squad_size").notNull().default(7),
  /** Places this season. Players who register after they are taken join the waitlist. */
  registration_limit: integer("registration_limit").notNull().default(DEFAULT_REGISTRATION_LIMIT),
  updated_at: timestamp("updated_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

export const seasonArchives = pgTable("season_archives", {
  id: uuid("id").defaultRandom().primaryKey(),
  season_name: text("season_name").notNull().unique(),
  winner_team_id: uuid("winner_team_id").references(() => teams.id, { onDelete: "set null" }),
  winner_team_name: text("winner_team_name").notNull(),
  winner_team_logo: text("winner_team_logo"),
  runner_up_team_id: uuid("runner_up_team_id").references(() => teams.id, { onDelete: "set null" }),
  runner_up_team_name: text("runner_up_team_name").notNull(),
  runner_up_team_logo: text("runner_up_team_logo"),
  standings_snapshot: jsonb("standings_snapshot").$type<unknown[]>().default([]),
  matches_snapshot: jsonb("matches_snapshot").$type<unknown[]>().default([]),
  rosters_snapshot: jsonb("rosters_snapshot").$type<unknown[]>().default([]),
  archived_at: timestamp("archived_at", { withTimezone: true, mode: "string" }).defaultNow(),
});

/** Phones that asked for alerts. No team means alerts for every team. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text("endpoint").primaryKey(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  team_id: uuid("team_id").references(() => teams.id, { onDelete: "cascade" }),
  match_alerts: boolean("match_alerts").notNull(),
  sold_alerts: boolean("sold_alerts").notNull(),
  created_at: timestamp("created_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
});

/** Alerts already sent, so a repeated delivery never alerts anyone twice. */
export const sentAlerts = pgTable("sent_alerts", {
  key: text("key").primaryKey(),
  sent_at: timestamp("sent_at", { withTimezone: true, mode: "string" }).notNull().defaultNow(),
});
