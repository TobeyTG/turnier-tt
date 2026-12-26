import { playersOf } from "@/features/hall/lib/fillTables";
import type { Division, MatchDetails } from "@/types/db";

export type Planned = { start: number; end: number; table: number };

export type Forecast = {
  matches: Map<number, Planned>;
  /** When each class is expected to finish; missing when nothing of it is left to play. */
  ends: Map<number, number>;
  /** Classes whose KO is not drawn yet but already counted, estimated from the groups. */
  estimatedKo: Set<number>;
};

type Job = {
  id: number;
  division: number;
  order: number;
  minutes: number;
  players: number[];
  after: number[];
};

const MINUTE = 60_000;

/** Without a setting of its own, a match lasts by its winning sets: 15, 20 or 30 minutes. */
export function matchMinutes(division: Division, ko: boolean) {
  if (division.match_minutes) return division.match_minutes;
  const sets = division.win_sets === 34 ? (ko ? 4 : 3) : (division.win_sets ?? 3);
  return sets <= 2 ? 15 : sets === 3 ? 20 : 30;
}

export function divisionStart(division: Division) {
  if (!division.date || !division.time) return 0;
  return new Date(`${division.date.slice(0, 10)}T${division.time}`).getTime();
}

/**
 * Plays the open matches through on paper, in the order of the hall's queue: each free table
 * takes the first match whose class has begun, whose players are free and whose earlier
 * matches (the KO feeders) are over. Running matches keep their table until they are due.
 * Matches in the Zeitplan keep their table and time, the others fill the gaps around them.
 * A `locked` table takes no match once the one running there is over.
 * A class still in its groups gets its KO estimated: one round after the other, after the groups.
 */
export function forecast(
  open: MatchDetails[],
  finished: MatchDetails[],
  divisions: Division[],
  tableCount: number,
  now: number,
  locked: ReadonlySet<number> = new Set(),
): Forecast {
  const byId = new Map(divisions.map((d) => [d.id, d]));
  const relevant = open.filter((m) => m.match.bracket !== "rematch" && byId.has(m.match.division_id ?? -1));
  const feeders = new Map<number, number[]>();
  for (const m of relevant) {
    for (const target of [m.match.parent_match_id, m.match.loser_match_id]) {
      if (target !== null) feeders.set(target, [...(feeders.get(target) ?? []), m.match.id]);
    }
  }
  const jobs: Job[] = relevant.map((m) => ({
    id: m.match.id,
    division: m.match.division_id!,
    order: m.match.round ?? 0,
    minutes: matchMinutes(byId.get(m.match.division_id!)!, m.match.match_type === "ko"),
    players: playersOf(m),
    after: feeders.get(m.match.id) ?? [],
  }));

  const estimatedKo = new Set<number>();
  let virtual = -1;
  for (const division of divisions) {
    if (division.system !== "groups_ko") continue;
    const mine = [...open, ...finished].filter((m) => m.match.division_id === division.id);
    if (mine.some((m) => m.match.match_type === "ko")) continue;
    const groupJobs = jobs.filter((j) => j.division === division.id).map((j) => j.id);
    const groups = new Set(mine.flatMap((m) => (m.group ? [m.group.id] : []))).size;
    const qualifiers = groups * Math.max(division.qualifying_places ?? 2, 1);
    if (groupJobs.length === 0 || qualifiers < 2) continue;
    estimatedKo.add(division.id);
    const size = 2 ** Math.ceil(Math.log2(qualifiers));
    let previous = groupJobs;
    for (let count = qualifiers - size / 2, round = 1; size >> round >= 1; round++) {
      const current = Array.from({ length: count }, () => ({
        id: virtual--,
        division: division.id,
        order: 100 + round,
        minutes: matchMinutes(division, true),
        players: [],
        after: previous,
      }));
      jobs.push(...current);
      previous = current.map((j) => j.id);
      count = size >> (round + 1);
    }
  }

  const tables = Array.from({ length: Math.max(tableCount, 1) }, () => now);
  const playerFree = new Map<number, number>();
  const matches = new Map<number, Planned>();
  const ends = new Map<number, number>();
  const occupy = (job: Job, start: number, end: number, table: number) => {
    matches.set(job.id, { start, end, table });
    tables[table - 1] = end;
    for (const p of job.players) playerFree.set(p, end);
    ends.set(job.division, Math.max(ends.get(job.division) ?? 0, end));
  };

  for (const m of relevant) {
    const table = Number(m.match.table_name);
    if (!m.match.table_name || !(table >= 1 && table <= tables.length)) continue;
    const job = jobs.find((j) => j.id === m.match.id)!;
    const called = m.match.match_date ? new Date(m.match.match_date).getTime() : now;
    occupy(job, called, Math.max(called + job.minutes * MINUTE, now), table);
  }

  for (const table of locked) if (table <= tables.length) tables[table - 1] = Infinity;

  const reserved = new Map<number, Planned[]>();
  for (const m of relevant) {
    const table = m.match.planned_table ?? 0;
    if (matches.has(m.match.id) || !m.match.planned_at || !(table >= 1 && table <= tables.length)) continue;
    const job = jobs.find((j) => j.id === m.match.id)!;
    const start = Math.max(new Date(m.match.planned_at).getTime(), now);
    const planned = { start, end: start + job.minutes * MINUTE, table };
    matches.set(job.id, planned);
    reserved.set(table, [...(reserved.get(table) ?? []), planned]);
    ends.set(job.division, Math.max(ends.get(job.division) ?? 0, planned.end));
  }

  const pending = jobs.filter((j) => !matches.has(j.id)).toSorted((a, b) => a.order - b.order || a.id - b.id);
  const readyAt = (job: Job) =>
    Math.max(
      divisionStart(byId.get(job.division)!),
      ...job.after.map((id) => matches.get(id)?.end ?? Infinity),
      ...job.players.map((p) => playerFree.get(p) ?? 0),
    );
  while (pending.length > 0) {
    const index = tables.indexOf(Math.min(...tables));
    const at = tables[index];
    if (!Number.isFinite(at)) break;
    const next = pending.findIndex((job) => readyAt(job) <= at);
    if (next >= 0) {
      const end = at + pending[next].minutes * MINUTE;
      const clash = reserved.get(index + 1)?.find((r) => r.start < end && r.end > at);
      if (clash) {
        tables[index] = clash.end;
        continue;
      }
      const [job] = pending.splice(next, 1);
      occupy(job, at, end, index + 1);
      continue;
    }
    const later = Math.min(...pending.map(readyAt).filter((time) => time > at));
    if (!Number.isFinite(later)) break;
    tables[index] = later;
  }

  for (const id of matches.keys()) if (id < 0) matches.delete(id);
  return { matches, ends, estimatedKo };
}
