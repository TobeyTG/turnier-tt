import { playerTable, groupTable, matchTable, matchSetTable, teamGameTable } from "@/db/schema";
import { InferSelectModel } from "drizzle-orm";

export type Player = Omit<InferSelectModel<typeof playerTable>, "birth_year" | "gender"> & {
  /** In a doubles class. */
  partner?: Player;
};
export type GroupType = InferSelectModel<typeof groupTable>;
export type Match = InferSelectModel<typeof matchTable>;
export type MatchSet = InferSelectModel<typeof matchSetTable>;
export type TeamGame = InferSelectModel<typeof teamGameTable>;
