import { expect, test } from "bun:test";
import { notifyClients, subscribe } from "@/backend/live";

test("open browsers hear of a sync at once and of a burst's end, closed ones not at all", async () => {
  let open = 0;
  let closed = 0;
  subscribe(() => open++);
  const unsubscribe = subscribe(() => closed++);
  unsubscribe();

  notifyClients();
  expect(open).toBe(1);
  notifyClients();
  notifyClients();
  await Bun.sleep(1100);

  expect(open).toBe(2);
  expect(closed).toBe(0);
});
