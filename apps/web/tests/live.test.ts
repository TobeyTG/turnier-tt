import { expect, test } from "bun:test";
import { notifyClients, subscribe } from "@/backend/live";

test("a burst of syncs reaches every open browser once, and closed ones not at all", async () => {
  let open = 0;
  let closed = 0;
  subscribe(() => open++);
  const unsubscribe = subscribe(() => closed++);
  unsubscribe();

  notifyClients();
  notifyClients();
  notifyClients();
  await Bun.sleep(400);

  expect(open).toBe(1);
  expect(closed).toBe(0);
});
