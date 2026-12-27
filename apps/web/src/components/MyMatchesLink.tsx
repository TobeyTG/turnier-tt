"use client";

import { useSyncExternalStore } from "react";
import { myPlayerKey } from "@/utils/me";

/** Straight to the player this phone looked up last, or to the search. */
export default function MyMatchesLink({ tournamentId }: { tournamentId: string }) {
  const me = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(myPlayerKey(tournamentId)),
    () => null,
  );
  return (
    // A full page load, as in FindPlayer.
    <a
      href={`/tournament/${tournamentId}/spieler${me ? `/${encodeURIComponent(me)}` : ""}`}
      className="mb-3 flex h-11 items-center justify-center rounded-md border px-4 font-medium"
    >
      Meine Spiele
    </a>
  );
}
