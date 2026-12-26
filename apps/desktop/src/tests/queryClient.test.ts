import { onlineManager, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { queryClient } from "@/queryClient";

afterEach(() => onlineManager.setOnline(true));

it("saves and loads while the network is gone", async () => {
  onlineManager.setOnline(false);
  const calls: string[] = [];
  const run = (name: string) => async () => calls.push(name);
  void queryClient
    .getMutationCache()
    .build(queryClient, { mutationFn: run("save") })
    .execute(undefined);
  void queryClient.fetchQuery({ queryKey: ["load"], queryFn: run("load") });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(calls.toSorted()).toEqual(["load", "save"]);
});

it("loads what failed once the network is back", async () => {
  queryClient.mount();
  let reachable = true;
  let value = "old";
  const observer = new QueryObserver(queryClient, {
    queryKey: ["failed"],
    queryFn: async () => {
      if (!reachable) throw new Error("unreachable");
      return value;
    },
  });
  const stop = observer.subscribe(() => {});
  await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe("old"));

  onlineManager.setOnline(false);
  reachable = false;
  value = "new";
  await queryClient.invalidateQueries({ queryKey: ["failed"] });
  expect(observer.getCurrentResult().isError).toBe(true);

  reachable = true;
  onlineManager.setOnline(true);
  await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe("new"));
  stop();
  queryClient.unmount();
});
