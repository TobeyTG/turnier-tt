import { Link, useMatches } from "@tanstack/react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const tabs = [
  { to: "/divisions/$divisionId", label: "Übersicht" },
  { to: "/divisions/$divisionId/players", label: "Teilnehmer" },
  { to: "/divisions/$divisionId/cup", label: "Cup" },
  { to: "/divisions/$divisionId/groups", label: "Gruppen" },
  { to: "/divisions/$divisionId/ko", label: "KO" },
  { to: "/divisions/$divisionId/matches", label: "Spiele" },
  { to: "/divisions/$divisionId/settings", label: "Einstellungen" },
] as const;

/** Sub-navigation of a Spielklasse; every tab is a child route. */
export function DivisionTabs({ divisionId, cup }: { divisionId: number; cup: boolean }) {
  const stages: string[] = cup
    ? ["/divisions/$divisionId/groups", "/divisions/$divisionId/ko"]
    : ["/divisions/$divisionId/cup"];
  const active = useMatches({ select: (matches) => matches[matches.length - 1].fullPath.replace(/\/$/, "") });
  return (
    <Tabs value={active} className="mb-6">
      <TabsList variant="line">
        {tabs
          .filter(({ to }) => !stages.includes(to))
          .map(({ to, label }) => (
            <TabsTrigger key={to} value={to} render={<Link to={to} params={{ divisionId }} />}>
              {label}
            </TabsTrigger>
          ))}
      </TabsList>
    </Tabs>
  );
}
