import { pgTable, varchar, serial, integer, boolean } from "drizzle-orm/pg-core";

export const divisionTable = pgTable("division", {
  id: serial("id").primaryKey(),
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
  tournament_id: varchar("tournament_id").notNull(),
});


export const tournamentTable = pgTable("tournament", {
  id: serial("id").primaryKey(),
  uuid: varchar("uuid", { length: 36 }).unique(),
  name: varchar("name", { length: 255 }).notNull(),
  place: varchar("place", { length: 255 }).notNull(),
  print_on_shout: boolean("print_on_shout").notNull(),
  sync_data: boolean("sync_data").notNull(), 
});
