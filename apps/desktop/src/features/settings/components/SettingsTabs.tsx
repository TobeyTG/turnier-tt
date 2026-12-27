import { Link, useMatches } from "@tanstack/react-router";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { settingsTabs } from "../lib/tabs";

export function SettingsTabs() {
  const active = useMatches({ select: (matches) => matches[matches.length - 1].fullPath.replace(/\/$/, "") });
  return (
    <Tabs value={active} className="mb-6">
      <TabsList variant="line" className="-ml-2.5">
        {settingsTabs.map(({ to, label }) => (
          <TabsTrigger key={to} value={to} nativeButton={false} render={<Link to={to} />}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
