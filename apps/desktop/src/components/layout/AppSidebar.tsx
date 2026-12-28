import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CalendarClock,
  Download,
  LayoutDashboard,
  ListChecks,
  MonitorPlay,
  Settings,
  Table2,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { ContextActions } from "@/components/ActionMenu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useDivisionActions } from "@/features/divisions/hooks/useDivisionActions";
import { useLiveProblem } from "@/features/settings/hooks/useLiveProblem";
import { useHiddenPages } from "@/features/settings/hooks/useHiddenPages";
import { useUpdate } from "@/features/updates/hooks/useUpdate";
import { divisionsQuery, openMatchesQuery, tournamentQuery } from "@/queries";
import { cn } from "@/utils/cn";

const sections = [
  { to: "/", label: "Übersicht", icon: LayoutDashboard },
  { to: "/hall", label: "Turnierhalle", icon: Table2 },
  { to: "/schedule", label: "Zeitplan", icon: CalendarClock },
  { to: "/players", label: "Spieler", icon: Users },
  { to: "/cash", label: "Kasse", icon: Wallet },
] as const;

export function AppSidebar() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: openMatches } = useSuspenseQuery(openMatchesQuery);
  const [hidden] = useHiddenPages();
  const problem = useLiveProblem();
  const { data: update } = useUpdate();
  const liveLabel = problem
    ? "Live-Ergebnisse gestört"
    : tournament.sync_data
      ? "Live-Ergebnisse an"
      : "Live-Ergebnisse aus";
  const actionsOf = useDivisionActions();
  const running = new Set(openMatches.filter((m) => m.match.table_name).map((m) => m.match.division_id));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="group-data-[collapsible=icon]:overflow-visible group-data-[collapsible=icon]:p-0!"
              render={<Link to="/" aria-label="Turnier-TT" />}
            >
              <img
                src="/logo.svg"
                alt="Turnier-TT"
                className="h-9 w-auto group-data-[collapsible=icon]:hidden dark:hidden"
              />
              <img
                src="/logo-dark.svg"
                alt="Turnier-TT"
                className="hidden h-9 w-auto group-data-[collapsible=icon]:hidden! dark:block"
              />
              <img
                src="/logo-mark.svg"
                alt="Turnier-TT"
                className="hidden size-8 group-data-[collapsible=icon]:block"
              />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {sections
              .filter(({ to }) => !hidden.has(to))
              .map(({ to, label, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton
                    tooltip={label}
                    render={<Link to={to} activeOptions={{ exact: to === "/" }} activeProps={{ "data-active": "" }} />}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            {!hidden.has("/divisions") && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Spielklassen"
                  render={<Link to="/divisions" activeOptions={{ exact: true }} activeProps={{ "data-active": "" }} />}
                >
                  <Trophy />
                  <span>Spielklassen</span>
                </SidebarMenuButton>
                <SidebarMenuBadge>{divisions.length}</SidebarMenuBadge>
                <SidebarMenuSub>
                  {divisions.map((division) => (
                    <ContextActions key={division.id} actions={actionsOf(division)} render={<SidebarMenuSubItem />}>
                      <SidebarMenuSubButton
                        render={
                          <Link
                            to="/divisions/$divisionId"
                            params={{ divisionId: division.id }}
                            activeProps={{ "data-active": "" }}
                          />
                        }
                      >
                        <span className="truncate">{division.name}</span>
                        {running.has(division.id) && (
                          <span className="ml-auto size-2 shrink-0 rounded-full bg-primary" aria-label="läuft" />
                        )}
                      </SidebarMenuSubButton>
                    </ContextActions>
                  ))}
                </SidebarMenuSub>
              </SidebarMenuItem>
            )}
            {!hidden.has("/results") && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Ergebnisse"
                  render={<Link to="/results" activeProps={{ "data-active": "" }} />}
                >
                  <ListChecks />
                  <span>Ergebnisse</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          {update && (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip={`Version ${update.version} ist da`}
                render={<Link to="/changelog" activeProps={{ "data-active": "" }} />}
              >
                <Download />
                <span>Version {update.version} ist da</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Anzeigen" render={<Link to="/displays" activeProps={{ "data-active": "" }} />}>
              <MonitorPlay />
              <span>Anzeigen</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Einstellungen"
              render={<Link to="/settings" activeProps={{ "data-active": "" }} />}
            >
              <Settings />
              <span>Einstellungen</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="sm"
              tooltip={liveLabel}
              title={problem?.message}
              className={problem ? "text-destructive" : "text-muted-foreground"}
              render={<Link to="/settings/live" />}
            >
              <span className="flex size-4 shrink-0 items-center justify-center">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    problem ? "bg-destructive" : tournament.sync_data ? "bg-primary" : "bg-muted-foreground/40",
                  )}
                />
              </span>
              <span>{liveLabel}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
