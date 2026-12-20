import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, ListChecks, Search, Settings, Table2, Trophy, User, Users } from "lucide-react";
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
import { divisionsQuery, playersQuery } from "@/queries";

const pages = [
  { to: "/", label: "Übersicht", icon: LayoutDashboard },
  { to: "/hall", label: "Turnierhalle", icon: Table2 },
  { to: "/players", label: "Spieler", icon: Users },
  { to: "/divisions", label: "Spielklassen", icon: Trophy },
  { to: "/results", label: "Ergebnisse", icon: ListChecks },
  { to: "/settings", label: "Einstellungen", icon: Settings },
] as const;

/** ⌘K / Ctrl+K: jump to a page, Spielklasse or player. */
export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data: divisions = [] } = useQuery({ ...divisionsQuery, enabled: open });
  const { data: players = [] } = useQuery({ ...playersQuery, enabled: open });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
        <Kbd className="ml-auto">Strg K</Kbd>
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
                  onSelect={select(() => navigate({ to: "/players", search: { player: player.id } }))}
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
