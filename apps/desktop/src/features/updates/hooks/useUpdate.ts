import { useQuery } from "@tanstack/react-query";
import { useStored } from "@/hooks/useStored";
import { updateQuery } from "@/queries";

/** The newer version, if one was found. Asks once when the app starts, unless that is switched off. */
export function useUpdate() {
  const [stored, setStored] = useStored("update-check");
  const auto = stored !== "off";
  // "static" protects only a check that worked: without this, every change to the tournament would repeat a failed one.
  const query = useQuery({ ...updateQuery, enabled: ({ state }) => auto && state.status !== "error" });
  return { ...query, auto, setAuto: (on: boolean) => setStored(on ? null : "off") };
}
