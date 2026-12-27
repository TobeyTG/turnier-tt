import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { liveProblemQuery, tournamentQuery } from "@/queries";

/** Undefined while Turnier-TT Live is off or everything gets through. */
export function useLiveProblem() {
  const { data: live } = useSuspenseQuery({ ...tournamentQuery, select: (t) => t.sync_data });
  const { data: problem } = useQuery({ ...liveProblemQuery, enabled: live });
  return live && problem ? problem : undefined;
}
