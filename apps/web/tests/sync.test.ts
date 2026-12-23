import { expect, test } from "bun:test";
import { syncSchema } from "@/types/client";

process.env.DATABASE_URL ??= "postgres://unused";
const { clientIp } = await import("@/backend/access");

const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
const parse = (destination_table: string, method: string, data: unknown) =>
  syncSchema.safeParse({ tournament: { uuid }, events: [{ destination_table, method, data }] });

test("a sync takes only rows the app could have sent", () => {
  const set = { id: 1, match_id: 2, set_number: 1, player1_score: 11, player2_score: 5 };
  expect(parse("set", "INSERT", { ...set, extra: "x" }).data?.events[0].data).toEqual(set);
  expect(parse("set", "INSERT", { ...set, id: "1" }).success).toBe(false);
  expect(parse("set", "INSERT", { ...set, match_id: undefined }).success).toBe(false);
  expect(parse("group", "INSERT", { id: 1, division_id: 1, name: "x".repeat(256) }).success).toBe(false);
  expect(parse("set", "TRUNCATE", set).success).toBe(false);
  expect(parse("set", "DELETE", { id: 1 }).success).toBe(true);
  expect(parse("from_a_newer_app", "INSERT", { any: 1 }).success).toBe(true);
});

const ip = (value: string) => clientIp(new Headers({ "x-forwarded-for": value }));

test("the address is what our proxy saw, and an IPv6 line counts as one", () => {
  expect(ip("6.6.6.6, 203.0.113.7")).toBe("203.0.113.7");
  expect(ip("::ffff:203.0.113.7")).toBe("203.0.113.7");
  expect(ip("2001:db8:1:2::9")).toBe(ip("2001:0db8:1:2:aaaa:bbbb:cccc:dddd"));
  expect(ip("2001:db8:1:3::9")).not.toBe(ip("2001:db8:1:2::9"));
});
