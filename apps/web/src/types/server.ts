import { playerTable, groupTable, matchTable, matchSetTable } from "@/db/schema";
import { InferSelectModel } from "drizzle-orm";

export type Player = InferSelectModel<typeof playerTable>;
export type GroupType = InferSelectModel<typeof groupTable>;
export type Match = InferSelectModel<typeof matchTable>;
export type MatchSet = InferSelectModel<typeof matchSetTable>;
