import type { CupRow_Serialize as CupRow } from "@/bindings";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { entryMeta, playerName } from "@/utils/format";

/** The Cup ranking: wins, Buchholz, Feinbuchholz, sets. */
export function CupTable({ rows }: { rows: CupRow[] }) {
  return (
    <Table aria-label="Cup-Tabelle">
      <TableHeader>
        <TableRow>
          <TableHead className="w-12">Platz</TableHead>
          <TableHead>Spieler</TableHead>
          <TableHead className="text-right">Siege</TableHead>
          <TableHead className="text-right">Buchholz</TableHead>
          <TableHead className="text-right">Feinbuchholz</TableHead>
          <TableHead className="text-right">Sätze</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ standing, player, partner }) => (
          <TableRow key={player.id}>
            <TableCell className="font-medium tabular-nums">{standing.position}</TableCell>
            <TableCell>
              <div className="font-medium">{playerName(player, partner)}</div>
              <div className="text-xs text-muted-foreground">{entryMeta(player, partner)}</div>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">{standing.wins}</TableCell>
            <TableCell className="text-right tabular-nums">{standing.buchholz}</TableCell>
            <TableCell className="text-right tabular-nums">{standing.feinbuchholz}</TableCell>
            <TableCell className="text-right tabular-nums">
              {standing.sets_won}:{standing.sets_lost}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
