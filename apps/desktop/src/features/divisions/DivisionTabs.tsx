import { Link, useMatches } from "@tanstack/react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const tabs = [
  { to: "/divisions/$divisionId", label: "Übersicht" },
  { to: "/divisions/$divisionId/players", label: "Teilnehmer" },
  { to: "/divisions/$divisionId/groups", label: "Gruppen" },
  { to: "/divisions/$divisionId/ko", label: "KO" },
  { to: "/divisions/$divisionId/matches", label: "Spiele" },
  { to: "/divisions/$divisionId/settings", label: "Einstellungen" },
] as const;

/** Sub-navigation of a Spielklasse; every tab is a child route. */
export function DivisionTabs({ divisionId }: { divisionId: number }) {
  const active = useMatches({ select: (matches) => matches[matches.length - 1].fullPath.replace(/\/$/, "") });
  return (
    <Tabs value={active} className="mb-6">
      <TabsList variant="line">
        {tabs.map(({ to, label }) => (
          <TabsTrigger key={to} value={to} render={<Link to={to} params={{ divisionId }} />}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
