"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { answerReport, findMatch, reportResult, type MatchView } from "@/backend/report";
import { button, input } from "@/components/ui/button";
import type { SetScore } from "@/utils/score";

const noop = () => () => {};

const isUnknownPin = (data?: Result) => !!data && "error" in data && data.error === "Diese PIN gibt es nicht.";

const primary = button({ className: "w-full" });
const secondary = button({ variant: "outline", className: "w-full" });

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
  const { data, isPending } = useQuery({
    queryKey,
    queryFn: () => findMatch(tournamentId, pin),
    // Every wrong PIN counts against all phones on the hall's Wi-Fi, so ask for one only once.
    enabled: ({ state }) => pin.length === 6 && !isUnknownPin(state.data),
    refetchInterval: 10_000,
    // Keeps asking by itself; the error page would forget the PIN just typed.
    throwOnError: false,
  });
  const save = (result: Awaited<ReturnType<typeof findMatch>>) => queryClient.setQueryData(queryKey, result);

  useEffect(() => {
    if (data && !("error" in data)) localStorage.setItem(storageKey, pin);
  }, [data, pin, storageKey]);

  const logout = () => {
    localStorage.removeItem(storageKey);
    setPin("");
  };

  if (pin.length !== 6 || isUnknownPin(data)) {
    return (
      <PinForm
        error={data && "error" in data ? data.error : undefined}
        onPin={(next) => {
          void queryClient.resetQueries({ queryKey: ["report", tournamentId, next] });
          setPin(next);
        }}
      />
    );
  }
  if (isPending || !data) return <p className="text-muted-foreground">Einen Moment …</p>;
  if ("error" in data) return <Notice text={data.error} onBack={logout} />;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        Angemeldet als <span className="font-medium text-foreground">{data.you}</span> ·{" "}
        <button type="button" className="-my-3 cursor-pointer py-3 underline" onClick={logout}>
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
          className={`${input} text-center font-heading text-2xl tracking-[0.4em]`}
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
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <button className={primary} disabled={value.length !== 6}>
        Weiter
      </button>
    </form>
  );
}

function Notice({ text, onBack }: { text: string; onBack?: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4 shadow-xs">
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
    onError: () => setError("Keine Verbindung. Versuch es gleich nochmal."),
  });
  const report = match.report;
  // What this side reported last, to correct it or after the other side turned it down.
  const [mine, setMine] = useState<string>();
  const own = report?.side === match.side && !report.confirmed;
  const current = report ? (own ? report.result : undefined) : mine;
  if (mine !== current) setMine(current);
  const opponent = match.names[match.side === 1 ? 1 : 0];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-heading text-xl font-semibold">Tisch {match.table}</h2>
        <p className="text-sm text-muted-foreground">{match.division}</p>
        <p className="mt-1 font-medium">
          {match.names[0]} – {match.names[1]}
        </p>
      </div>

      {!report && mine && (
        <p role="status">
          Deine Meldung wurde nicht bestätigt. Einigt euch und meldet neu, oder geht zum Turniertisch.
        </p>
      )}
      {!report || editing ? (
        <SetsForm
          match={match}
          reported={mine}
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
            onConfirm={(opponentPin) =>
              run.mutate(async () => {
                const answer = await answerReport(tournamentId, opponentPin, match.id, true);
                // The answer is the opponent's view; this phone stays with its own.
                return "error" in answer ? answer : findMatch(tournamentId, pin);
              })
            }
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
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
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
        className={`${input} text-center tracking-[0.3em]`}
        inputMode="numeric"
        maxLength={6}
        placeholder="PIN Gegner"
        aria-label="PIN des Gegners"
        value={value}
        onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))}
      />
      <button className={button({ className: "shrink-0" })} disabled={busy || value.length !== 6}>
        Bestätigen
      </button>
    </form>
  );
}

function SetsForm({
  match,
  reported,
  busy,
  onSubmit,
}: {
  match: MatchView;
  /** Like `11:7 9:11 11:5`, to start from. */
  reported?: string;
  busy: boolean;
  onSubmit: (sets: SetScore[]) => void;
}) {
  const max = match.winSets * 2 - 1;
  const [rows, setRows] = useState<string[][]>(() => {
    const sets = reported?.split(" ").map((set) => set.split(":")) ?? [];
    return Array.from({ length: max }, (_, i) => sets[i] ?? ["", ""]);
  });
  const sets = rows.filter(([a, b]) => a !== "" || b !== "").map(([a, b]) => [Number(a), Number(b)] as SetScore);
  // An empty field would count as 0.
  const halfFilled = rows.some(([a, b]) => (a === "") !== (b === ""));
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
        <span className="min-w-0 self-end text-center font-medium wrap-break-word">{match.names[0]}</span>
        <span className="min-w-0 self-end text-center font-medium wrap-break-word">{match.names[1]}</span>
        {rows.map((row, index) => (
          <SetRow key={index} index={index} row={row} onChange={set} />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Bis {match.winSets} Gewinnsätze. Nicht gespielte Sätze leer lassen.
      </p>
      <button className={primary} disabled={busy || halfFilled || sets.length < match.winSets}>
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
          className={`${input} text-center tabular-nums`}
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
