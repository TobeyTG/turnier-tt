import { index, pgTable, varchar, serial, integer, boolean, timestamp, primaryKey } from "drizzle-orm/pg-core";

export const divisionTable = pgTable(
  "division",
  {
    id: varchar("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    division_type: varchar("division_type", { length: 255 }),
    gender: varchar("gender", { length: 255 }),
    birth_year_from: integer("birth_year_from"),
    birth_year_till: integer("birth_year_till"),
    date: varchar("date", { length: 255 }),
    time: varchar("time", { length: 255 }),
    ttr_from: integer("ttr_from"),
    ttr_until: integer("ttr_until"),
    win_sets: integer("win_sets"),
    start_money: integer("start_money"),
    late_registration_fee: integer("late_registration_fee"),
    winning_points: integer("winning_points"),
    ko_rounds: integer("ko_rounds"),
    play_out_third_place: boolean("play_out_third_place"),
    play_out_all_ko_places: boolean("play_out_all_ko_places"),
    ko_troust_round: boolean("ko_troust_round"),
    qualifying_places: integer("qualifying_places"),
    tournament_id: varchar("tournament_id")
      .notNull()
      .references(() => tournamentTable.uuid, { onDelete: "cascade" }),
  },
  (t) => [index().on(t.tournament_id)],
);

export const tournamentTable = pgTable("tournament", {
  id: serial("id"),
  uuid: varchar("uuid", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  place: varchar("place", { length: 255 }).notNull(),
  print_on_shout: boolean("print_on_shout").notNull(),
  sync_data: boolean("sync_data").notNull(),
  self_scoring: boolean("self_scoring").notNull().default(false),
});

export const playerTable = pgTable(
  "player",
  {
    id: varchar("id").primaryKey(),
    first_name: varchar("first_name", { length: 255 }).notNull(),
    last_name: varchar("last_name", { length: 255 }).notNull(),
    club: varchar("club", { length: 255 }),
    birth_year: integer("birth_year").notNull(),
    ttr: integer("ttr").notNull(),
    gender: varchar("gender", { length: 50 }).notNull(),
    tournament_id: varchar("tournament_id")
      .notNull()
      .references(() => tournamentTable.uuid, { onDelete: "cascade" }),
  },
  (t) => [index().on(t.tournament_id)],
);

export const playerDivisionTable = pgTable(
  "player_division",
  {
    player_id: varchar("player_id")
      .notNull()
      .references(() => playerTable.id, { onDelete: "cascade" }),
    division_id: varchar("division_id")
      .notNull()
      .references(() => divisionTable.id, { onDelete: "cascade" }),
    tournament_id: varchar("tournament_id")
      .notNull()
      .references(() => tournamentTable.uuid, { onDelete: "cascade" }),
    partner_id: varchar("partner_id"),
    is_present: boolean("is_present"),
    set_position: integer("set_position"),
  },
  (t) => [
    primaryKey({ columns: [t.player_id, t.division_id] }),
    index().on(t.division_id),
    index().on(t.tournament_id),
  ],
);

export const groupTable = pgTable(
  "group",
  {
    id: varchar("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    division_id: varchar("division_id")
      .notNull()
      .references(() => divisionTable.id, { onDelete: "cascade" }),
  },
  (t) => [index().on(t.division_id)],
);

export const groupPlayerTable = pgTable(
  "group_player",
  {
    player_id: varchar("player_id")
      .notNull()
      .references(() => playerTable.id, { onDelete: "cascade" }),
    group_id: varchar("group_id")
      .notNull()
      .references(() => groupTable.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.player_id, t.group_id] }), index().on(t.group_id)],
);

export const matchTable = pgTable(
  "match",
  {
    id: varchar("id").primaryKey(),
    player1: varchar("player1").references(() => playerTable.id, { onDelete: "cascade" }),
    player2: varchar("player2").references(() => playerTable.id, { onDelete: "cascade" }),
    division_id: varchar("division_id")
      .notNull()
      .references(() => divisionTable.id, { onDelete: "cascade" }),
    group_id: varchar("group_id").references(() => groupTable.id),
    match_date: varchar("match_date"),
    table_name: varchar("table_name"),
    done: boolean("done").notNull(),
    winner: varchar("winner").references(() => playerTable.id, { onDelete: "cascade" }),
    parent_match_id: varchar("parent_match_id"),
    round: integer("round"),
    match_type: varchar("match_type", { length: 10 }).notNull(),
    /** Best place of the (placement) bracket the match is in; 1 or null for the main bracket. */
    place: integer("place"),
    /** Double KO: "losers", "final" or "rematch"; null in the winners bracket. */
    bracket: varchar("bracket", { length: 10 }),
    walkover: boolean("walkover").notNull().default(false),
  },
  (t) => [
    index().on(t.player1),
    index().on(t.player2),
    index().on(t.winner),
    index().on(t.division_id),
    index().on(t.group_id),
  ],
);

export const matchSetTable = pgTable(
  "match_set",
  {
    id: varchar("id").primaryKey(),
    match_id: varchar("match_id")
      .notNull()
      .references(() => matchTable.id, { onDelete: "cascade" }),
    set_number: integer("set_number").notNull(),
    player1_score: integer("player1_score").notNull(),
    player2_score: integer("player2_score").notNull(),
  },
  (t) => [index().on(t.match_id)],
);

/** One game of a team match, with who played it. */
export const teamGameTable = pgTable(
  "team_game",
  {
    id: varchar("id").primaryKey(),
    match_id: varchar("match_id")
      .notNull()
      .references(() => matchTable.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    /** Like `11:7 9:11 11:5`, home first. */
    sets: varchar("sets", { length: 100 }).notNull(),
    /** 1 home, 2 away. */
    winner: integer("winner").notNull(),
    home: varchar("home", { length: 255 }).notNull(),
    away: varchar("away", { length: 255 }).notNull(),
  },
  (t) => [index().on(t.match_id)],
);

/** Kept apart from `player` so no public query can hand a PIN to the browser. */
export const playerPinTable = pgTable(
  "player_pin",
  {
    player_id: varchar("player_id")
      .primaryKey()
      .references(() => playerTable.id, { onDelete: "cascade" }),
    tournament_id: varchar("tournament_id")
      .notNull()
      .references(() => tournamentTable.uuid, { onDelete: "cascade" }),
    pin: varchar("pin", { length: 6 }).notNull(),
  },
  (t) => [index().on(t.tournament_id)],
);

/** A result a player reported; the desktop app takes it over once the opponent confirmed it. */
export const reportTable = pgTable(
  "report",
  {
    match_id: varchar("match_id")
      .primaryKey()
      .references(() => matchTable.id, { onDelete: "cascade" }),
    tournament_id: varchar("tournament_id")
      .notNull()
      .references(() => tournamentTable.uuid, { onDelete: "cascade" }),
    /** The match's id in the desktop app. */
    local_id: integer("local_id").notNull(),
    /** Sets as player1:player2, e.g. `11:7 9:11 11:4`. */
    result: varchar("result", { length: 100 }).notNull(),
    /** 1 or 2: the side that reported; the other side confirms. */
    side: integer("side").notNull(),
    confirmed: boolean("confirmed").notNull().default(false),
    created_at: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index().on(t.tournament_id)],
);

/** Who may sync a tournament. Outlives the tournament, so a deleted one cannot be taken over. */
export const tournamentOwnerTable = pgTable(
  "tournament_owner",
  {
    tournament_id: varchar("tournament_id").primaryKey(),
    secret_hash: varchar("secret_hash", { length: 64 }).notNull(),
    /** For the limit of tournaments per address; emptied when the tournament is deleted or no longer active. */
    ip: varchar("ip", { length: 64 }),
    last_sync: timestamp("last_sync", { withTimezone: true }).notNull().defaultNow(),
    rows: integer("rows").notNull().default(0),
  },
  (t) => [index().on(t.ip)],
);

/** A browser that wants to hear when a player is called. One browser may follow several players. */
export const pushSubscriptionTable = pgTable(
  "push_subscription",
  {
    /** The push service's address for this browser; whoever knows it may unsubscribe. */
    endpoint: varchar("endpoint", { length: 2000 }).notNull(),
    player_id: varchar("player_id")
      .notNull()
      .references(() => playerTable.id, { onDelete: "cascade" }),
    p256dh: varchar("p256dh", { length: 100 }).notNull(),
    auth: varchar("auth", { length: 50 }).notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.endpoint, t.player_id] }), index().on(t.player_id)],
);
