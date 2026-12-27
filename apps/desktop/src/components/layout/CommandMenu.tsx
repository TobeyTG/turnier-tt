import { useState } from "react";
import { useFormatForDisplay, useHotkey } from "@tanstack/react-hotkeys";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ListChecks,
  MonitorPlay,
  Search,
  Settings,
  Table2,
  Trophy,
  User,
  Users,
  Wallet,
  CalendarClock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { settingsTabs } from "@/features/settings/lib/tabs";
import { divisionsQuery, individualPlayersQuery } from "@/queries";

const pages = [
  { to: "/", label: "Übersicht", icon: LayoutDashboard },
  { to: "/hall", label: "Turnierhalle", icon: Table2 },
  { to: "/schedule", label: "Zeitplan", icon: CalendarClock },
  { to: "/players", label: "Spieler", icon: Users },
  { to: "/cash", label: "Kasse", icon: Wallet },
  { to: "/divisions", label: "Spielklassen", icon: Trophy },
  { to: "/results", label: "Ergebnisse", icon: ListChecks },
  { to: "/displays", label: "Anzeigen", icon: MonitorPlay },
] as const;

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data: divisions = [] } = useQuery({ ...divisionsQuery, enabled: open });
  const { data: players = [] } = useQuery({ ...individualPlayersQuery, enabled: open });

  const formatHotkey = useFormatForDisplay();
  useHotkey("Mod+K", () => setOpen((value) => !value), { ignoreInputs: false });

  const select = (go: () => Promise<void>) => () => {
    setOpen(false);
    void go();
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-56 justify-start text-muted-foreground"
        onClick={() => setOpen(true)}
      >
        <Search />
        Suchen…
        <Kbd className="ml-auto">{formatHotkey("Mod+K")}</Kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Suche" description="Seite, Spielklasse oder Spieler">
        <Command>
          <CommandInput placeholder="Seite, Spielklasse oder Spieler suchen…" />
          <CommandList>
            <CommandEmpty>Nichts gefunden.</CommandEmpty>
            <CommandGroup heading="Seiten">
              {pages.map(({ to, label, icon: Icon }) => (
                <CommandItem key={to} onSelect={select(() => navigate({ to }))}>
                  <Icon />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Einstellungen">
              {settingsTabs.map(({ to, label, keywords }) => (
                <CommandItem
                  key={to}
                  value={`einstellungen ${label}`}
                  keywords={[...keywords]}
                  onSelect={select(() => navigate({ to }))}
                >
                  <Settings />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Spielklassen">
              {divisions.map((division) => (
                <CommandItem
                  key={division.id}
                  value={`klasse ${division.name}`}
                  onSelect={select(() =>
                    navigate({ to: "/divisions/$divisionId", params: { divisionId: division.id } }),
                  )}
                >
                  <Trophy />
                  {division.name}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading="Spieler">
              {players.map((player) => (
                <CommandItem
                  key={player.id}
                  value={`spieler ${player.last_name} ${player.first_name} ${player.club ?? ""}`}
                  onSelect={select(() => navigate({ to: "/players/$playerId", params: { playerId: player.id } }))}
                >
                  <User />
                  {player.last_name}, {player.first_name}
                  <span className="ml-auto text-xs text-muted-foreground">{player.club}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
