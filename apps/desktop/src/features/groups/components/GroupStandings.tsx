import { useDroppable } from "@dnd-kit/core";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { commands } from "@/bindings";
import { ContextActions, MoreActions } from "@/components/ActionMenu";
import { entrantOf } from "@/features/divisions/lib/labels";
import { impactOf, impactText, involving } from "@/features/matches/lib/impact";
import { divisionMatchesQuery, divisionQuery, standingsQuery } from "@/queries";
import { confirm } from "@/utils/confirm";
import type { Group } from "@/types/db";
import { cn } from "@/utils/cn";
import { entryMeta, groupLabel, playerName } from "@/utils/format";
import { DraggablePlayer } from "./DraggablePlayer";
import { type GroupSize, groupSizes } from "../lib/sizes";

interface GroupStandingsProps {
  group: Group;
  qualifying?: number;
  editable?: boolean;
  size?: GroupSize;
}

export function GroupStandings({ group, qualifying = 0, editable = false, size = "m" }: GroupStandingsProps) {
  const { data: standings } = useSuspenseQuery(standingsQuery(group.id));
  // Team tables: points 2:0 per win, 1:1 per draw; a "set" of a team match is one game.
  const { data: division } = useSuspenseQuery(divisionQuery(group.division_id));
  const team = !!division.team_system;
  const { setNodeRef, isOver } = useDroppable({
    id: `group-${group.id}`,
    data: { label: groupLabel(group.name) },
    disabled: !editable,
  });
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: async ({ playerId, name }: { playerId: number; name: string }) => {
      const matches = await queryClient.fetchQuery(divisionMatchesQuery(group.division_id));
      const impact = impactText(
        impactOf(matches.filter((m) => m.match.group_id === group.id).filter(involving(playerId))),
      );
      const ok = await confirm({
        title: `${name} aus ${groupLabel(group.name)} entfernen?`,
        description: impact || `${entrantOf(division.division_type)} hat in dieser Gruppe noch keine Spiele.`,
        confirmLabel: "Entfernen",
      });
      if (ok) await commands.removePlayerFromGroup(group.id, playerId);
    },
  });
  const s = groupSizes[size];
  const averageTtr = standings.length
    ? Math.round(
        standings.reduce((sum, { player, partner }) => sum + player.ttr + (partner?.ttr ?? 0), 0) / standings.length,
      )
    : 0;
  const advancing = Math.min(qualifying, standings.length);

  return (
    <section
      ref={setNodeRef}
      data-testid={`group-${group.name}`}
      className={cn("-m-2 rounded-lg p-2 transition-colors", isOver && "bg-primary/10 ring-2 ring-primary")}
    >
      <header className="flex items-baseline justify-between gap-3 border-b pb-1.5">
        <h3 className={cn("font-heading font-semibold", s.title)}>{groupLabel(group.name)}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          {standings.length} {team ? "Mannschaften" : "Spieler"} · Ø {averageTtr}
        </span>
      </header>
      {standings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Spieler hierher ziehen</p>
      ) : (
        <table className={cn("w-full table-fixed tabular-nums", s.numbers)}>
          <colgroup>
            <col className="w-7" />
            <col />
            {/* em, not rem: the display enlarges the numbers, and "124:100" must still fit. */}
            <col className="w-[3.5em]" />
            <col className="w-[3.5em]" />
            <col className="w-[5.5em]" />
            {editable && <col className="w-8" />}
          </colgroup>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1 text-left font-normal">#</th>
              <th className="py-1 text-left font-normal">{team ? "Mannschaft" : "Spieler"}</th>
              <th className="py-1 text-right font-normal">{team ? "Pkt." : "Sp."}</th>
              <th className="py-1 text-right font-normal">{team ? "Spiele" : "Sätze"}</th>
              <th className="py-1 text-right font-normal">{team ? "Sätze" : "Bälle"}</th>
              {editable && <th />}
            </tr>
          </thead>
          <tbody>
            {standings.map(({ position, player, partner, record }) => {
              const name = playerName(player, partner);
              const cell = (
                <div className="min-w-0">
                  <div className={cn("truncate font-medium", s.name)}>{name}</div>
                  <div className={cn("truncate text-muted-foreground", s.meta)}>{entryMeta(player, partner)}</div>
                </div>
              );
              const actions = [
                {
                  label: "Aus Gruppe entfernen",
                  destructive: true,
                  onSelect: () => remove.mutate({ playerId: player.id, name }),
                },
              ];
              const rowClass = cn(
                "group/row border-t first:border-t-0",
                advancing > 0 && position === advancing + 1 && "border-t border-dashed border-t-foreground/40",
              );
              const cells = (
                <>
                  <td className={cn(s.row, position <= qualifying ? "font-semibold" : "text-muted-foreground")}>
                    {position}
                  </td>
                  <td className={s.row}>
                    {editable ? (
                      <DraggablePlayer playerId={player.id} label={name}>
                        {cell}
                      </DraggablePlayer>
                    ) : (
                      cell
                    )}
                  </td>
                  <td className={cn(s.row, "text-right font-medium")}>
                    {team
                      ? `${record.matches_won * 2 + record.matches_drawn}:${record.matches_lost * 2 + record.matches_drawn}`
                      : `${record.matches_won}:${record.matches_lost}`}
                  </td>
                  <td className={cn(s.row, "text-right")}>
                    {record.sets_won}:{record.sets_lost}
                  </td>
                  <td className={cn(s.row, "text-right text-muted-foreground")}>
                    {record.balls_won}:{record.balls_lost}
                  </td>
                  {editable && (
                    <td className={cn(s.row, "text-right")}>
                      <MoreActions
                        actions={actions}
                        label={`${name} Aktionen`}
                        className="opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 data-[popup-open]:opacity-100"
                      />
                    </td>
                  )}
                </>
              );
              return editable ? (
                <ContextActions key={player.id} actions={actions} render={<tr className={rowClass} />}>
                  {cells}
                </ContextActions>
              ) : (
                <tr key={player.id} className={rowClass}>
                  {cells}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
