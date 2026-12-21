"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { answerReport, findMatch, reportResult, type MatchView } from "@/backend/report";
import type { SetScore } from "@/utils/score";

const noop = () => () => {};

const field =
  "h-11 w-full rounded-md border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primary =
  "h-11 w-full rounded-md bg-primary px-4 font-medium text-primary-foreground disabled:opacity-50 cursor-pointer";
const secondary = "h-11 w-full rounded-md border px-4 font-medium cursor-pointer disabled:opacity-50";

export default function Report({ tournamentId, initialPin }: { tournamentId: string; initialPin?: string }) {
  const storageKey = `pin-${tournamentId}`;
  const [entered, setPin] = useState(initialPin);
  const stored = useSyncExternalStore(
    noop,
    () => localStorage.getItem(storageKey) ?? "",
    () => "",
  );
  const pin = entered ?? stored;
  const queryClient = useQueryClient();
  const queryKey = ["report", tournamentId, pin];
  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => findMatch(tournamentId, pin),
    enabled: pin.length === 6,
    refetchInterval: 10_000,
  });
  const save = (result: Awaited<ReturnType<typeof findMatch>>) => queryClient.setQueryData(queryKey, result);

  useEffect(() => {
    if (data && !("error" in data)) localStorage.setItem(storageKey, pin);
  }, [data, pin, storageKey]);

  const logout = () => {
    localStorage.removeItem(storageKey);
    setPin("");
  };

  if (pin.length !== 6 || (data && "error" in data && data.error === "Diese PIN gibt es nicht.")) {
    return <PinForm error={data && "error" in data ? data.error : undefined} onPin={setPin} />;
  }
  if (isLoading || !data) return <p className="text-muted-foreground">Einen Moment …</p>;
  if ("error" in data) return <Notice text={data.error} onBack={logout} />;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        Angemeldet als <span className="font-medium text-foreground">{data.you}</span> ·{" "}
        <button type="button" className="cursor-pointer underline" onClick={logout}>
          andere PIN
        </button>
      </p>
      {data.match ? (
        <MatchReport key={data.match.id} tournamentId={tournamentId} pin={pin} match={data.match} onResult={save} />
      ) : (
        <Notice text="Du spielst gerade nicht. Sobald du an einen Tisch gerufen wirst, erscheint dein Spiel hier." />
      )}
    </div>
  );
}

function PinForm({ error, onPin }: { error?: string; onPin: (pin: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onPin(value.trim());
      }}
    >
      <label className="flex flex-col gap-2 font-medium">
        Deine PIN
        <input
          className={`${field} text-center font-heading text-2xl tracking-[0.4em]`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={value}
          onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))}
          aria-describedby="pin-help"
        />
      </label>
      <p id="pin-help" className="text-sm text-muted-foreground">
        Sechs Ziffern, du hast sie bei der Anmeldung bekommen.
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button className={primary} disabled={value.length !== 6}>
        Weiter
      </button>
    </form>
  );
}

function Notice({ text, onBack }: { text: string; onBack?: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4">
      <p>{text}</p>
      {onBack && (
        <button type="button" className={secondary} onClick={onBack}>
          Zurück
        </button>
      )}
    </div>
  );
}

/** "Anna Alt gewinnt 3:1", from sets written as player1:player2. */
function verdict(result: string, names: [string, string]) {
  const sets = result.split(" ").map((set) => set.split(":").map(Number));
  const won = sets.filter(([a, b]) => a > b).length;
  const lost = sets.length - won;
  return won > lost ? `${names[0]} gewinnt ${won}:${lost}` : `${names[1]} gewinnt ${lost}:${won}`;
}

type Result = Awaited<ReturnType<typeof findMatch>>;

function MatchReport({
  tournamentId,
  pin,
  match,
  onResult,
}: {
  tournamentId: string;
  pin: string;
  match: MatchView;
  onResult: (result: Result) => void;
}) {
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState(false);
  const run = useMutation({
    mutationFn: (action: () => Promise<Result>) => action(),
    onSuccess: (result) => {
      if ("error" in result) return setError(result.error);
      setError(undefined);
      setEditing(false);
      onResult(result);
    },
  });
  const report = match.report;
  const opponent = match.names[match.side === 1 ? 1 : 0];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-lg border p-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-muted font-heading text-lg font-semibold">
          {match.table}
        </span>
        <span className="min-w-0">
          <span className="block font-medium">
            {match.names[0]} – {match.names[1]}
          </span>
          <span className="block text-sm text-muted-foreground">{match.division}</span>
        </span>
      </div>

      {!report || editing ? (
        <SetsForm
          match={match}
          busy={run.isPending}
          onSubmit={(sets) => run.mutate(() => reportResult(tournamentId, pin, match.id, sets))}
        />
      ) : report.confirmed ? (
        <Notice text={`Bestätigt: ${report.result}. Der Turniertisch übernimmt das Ergebnis gleich.`} />
      ) : report.side === match.side ? (
        <div className="flex flex-col gap-3">
          <p>
            Gemeldet: <span className="font-heading font-semibold tabular-nums">{report.result}</span>. Jetzt muss{" "}
            {opponent} bestätigen: auf dem eigenen Handy mit der eigenen PIN, oder hier.
          </p>
          <OpponentConfirm
            busy={run.isPending}
            onConfirm={(opponentPin) => run.mutate(() => answerReport(tournamentId, opponentPin, match.id, true))}
          />
          <button type="button" className={secondary} onClick={() => setEditing(true)}>
            Ergebnis ändern
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p>
            {opponent} meldet: <span className="font-medium">{verdict(report.result, match.names)}</span>
            <span className="block font-heading font-semibold tabular-nums">{report.result}</span>
            Stimmt das?
          </p>
          <button
            type="button"
            className={primary}
            disabled={run.isPending}
            onClick={() => run.mutate(() => answerReport(tournamentId, pin, match.id, true))}
          >
            Stimmt, bestätigen
          </button>
          <button
            type="button"
            className={secondary}
            disabled={run.isPending}
            onClick={() => run.mutate(() => answerReport(tournamentId, pin, match.id, false))}
          >
            Stimmt nicht
          </button>
          <p className="text-sm text-muted-foreground">
            Bei „Stimmt nicht“ wird die Meldung gelöscht. Einigt euch und meldet neu, oder geht zum Turniertisch.
          </p>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function OpponentConfirm({ busy, onConfirm }: { busy: boolean; onConfirm: (pin: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm(value);
      }}
    >
      <input
        className={`${field} text-center tracking-[0.3em]`}
        inputMode="numeric"
        maxLength={6}
        placeholder="PIN Gegner"
        aria-label="PIN des Gegners"
        value={value}
        onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))}
      />
      <button className={`${primary} w-auto shrink-0`} disabled={busy || value.length !== 6}>
        Bestätigen
      </button>
    </form>
  );
}

function SetsForm({
  match,
  busy,
  onSubmit,
}: {
  match: MatchView;
  busy: boolean;
  onSubmit: (sets: SetScore[]) => void;
}) {
  const max = match.winSets * 2 - 1;
  const [rows, setRows] = useState<string[][]>(() => Array.from({ length: max }, () => ["", ""]));
  const sets = rows.filter(([a, b]) => a !== "" || b !== "").map(([a, b]) => [Number(a), Number(b)] as SetScore);
  const set = (row: number, side: number, value: string) =>
    setRows((all) => all.map((r, i) => (i === row ? r.map((v, j) => (j === side ? value.replace(/\D/g, "") : v)) : r)));

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(sets);
      }}
    >
      <div className="grid grid-cols-[3rem_1fr_1fr] items-center gap-2 text-sm">
        <span />
        <span className="truncate text-center font-medium">{match.names[0]}</span>
        <span className="truncate text-center font-medium">{match.names[1]}</span>
        {rows.map((row, index) => (
          <SetRow key={index} index={index} row={row} onChange={set} />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Bis {match.winSets} Gewinnsätze. Nicht gespielte Sätze leer lassen.
      </p>
      <button className={primary} disabled={busy || sets.length < match.winSets}>
        Ergebnis melden
      </button>
    </form>
  );
}

function SetRow({
  index,
  row,
  onChange,
}: {
  index: number;
  row: string[];
  onChange: (row: number, side: number, value: string) => void;
}) {
  return (
    <>
      <span className="text-muted-foreground">Satz {index + 1}</span>
      {[0, 1].map((side) => (
        <input
          key={side}
          className={`${field} text-center tabular-nums`}
          inputMode="numeric"
          maxLength={2}
          aria-label={`Satz ${index + 1}, ${side === 0 ? "links" : "rechts"}`}
          value={row[side]}
          onChange={(event) => onChange(index, side, event.target.value)}
        />
      ))}
    </>
  );
}
