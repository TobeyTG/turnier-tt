import { expect, test } from "bun:test";
import { pushSubscriptionSchema } from "@/types/client";
import { newCalls, withPartners } from "@/utils/calls";

const match = { id: "m", division_id: "d", player1: "a", player2: "b", table_name: "4", done: 0 };
const call = { id: "m", division_id: "d", table: "4", sides: ["a", "b"] };

const at = (table_name: string | null) => [{ id: "m", table_name, player1: "a", player2: "b" }];

test("a match is called once, and again when it moves to another table", () => {
  expect(newCalls([match], [])).toEqual([call]);
  expect(newCalls([match], at(null))).toEqual([call]);
  expect(newCalls([match], at("4"))).toEqual([]);
  expect(newCalls([match], at("3"))).toEqual([call]);
});

test("a player swapped into a called match is told, the other one not again", () => {
  const before = [{ id: "m", table_name: "4", player1: "x", player2: "b" }];
  expect(newCalls([match], before)).toEqual([{ ...call, sides: ["a"] }]);
});

test("a finished match or one taken off its table is no call", () => {
  expect(newCalls([{ ...match, done: 1 }], [])).toEqual([]);
  expect(newCalls([{ ...match, table_name: null }], at("4"))).toEqual([]);
});

test("partners are called too, but only in the class they play together", () => {
  const pairs = [
    { division_id: "d", player_id: "a", partner_id: "c" },
    { division_id: "d", player_id: "b", partner_id: null },
    { division_id: "d", player_id: "x", partner_id: "y" },
    { division_id: "other", player_id: "b", partner_id: "z" },
  ];
  expect(withPartners([call], pairs)).toEqual([{ call, players: ["a", "c", "b"] }]);
});

const ok = (endpoint: string) =>
  pushSubscriptionSchema.safeParse({ endpoint, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }).success;

test("the server only sends to push services", () => {
  expect(ok("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
  expect(ok("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
  expect(ok("https://web.push.apple.com/x")).toBe(true);
  expect(ok("https://wns2-by3p.notify.windows.com/w/?token=x")).toBe(true);
  expect(ok("https://jmt17.google.com/fcm/send/x")).toBe(true);
  expect(ok("https://fcm.googleapis.com:22/x")).toBe(false);
  expect(ok("https://fcm.googleapis.com/fcm/send/x?1")).toBe(false);
  for (const other of ["x#1", "./x", "%78", "/x", "a\\x"])
    expect(ok(`https://fcm.googleapis.com/fcm/send/${other}`)).toBe(false);
  expect(ok("https://fcm.googleapis.com/fcm/send/dQw4-_x:APA91bH")).toBe(true);
  expect(ok("https://updates.push.services.mozilla.com/wpush/v2/gAAAAA-_x=")).toBe(true);
  expect(ok("https://wns2-by3p.notify.windows.com/w/?token=x&1")).toBe(false);
  expect(ok("https://u:p@fcm.googleapis.com/x")).toBe(false);
  expect(ok("http://fcm.googleapis.com/x")).toBe(false);
  expect(ok("https://localhost/x")).toBe(false);
  expect(ok("https://evilpush.apple.com/x")).toBe(false);
  expect(ok("https://fcm.googleapis.com.evil.com/x")).toBe(false);
  expect(ok("https://fcm.googleapis.com@evil.com/x")).toBe(false);
});
