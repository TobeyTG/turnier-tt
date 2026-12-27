import { useState } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronDown, Radio, Square } from "lucide-react";
import { useWatch } from "react-hook-form";
import { commands } from "@/bindings";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Button } from "@/components/ui/button";
import { tournamentQuery } from "@/queries";
import { cn } from "@/utils/cn";
import { confirm } from "@/utils/confirm";
import { errorMessage } from "@/utils/errorMessage";
import { formatTime } from "@/features/schedule/lib/formatTime";
import { useAutosave } from "../hooks/useAutosave";
import { useLiveProblem } from "../hooks/useLiveProblem";
import { useSaveTournament } from "../hooks/useSaveTournament";
import { DEFAULT_LIVE_HOST, textsOf } from "../lib/tournamentSchema";
import { AutosaveField } from "./AutosaveField";
import { SettingsSection } from "./SettingsSection";

const serverFields = ["live_url", "sync_token"] as const;
const hostOf = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/.*$/, "") || DEFAULT_LIVE_HOST;

export function LiveSection() {
  const { data: tournament } = useSuspenseQuery(tournamentQuery);
  const live = tournament.sync_data;
  const problem = useLiveProblem();
  const save = useSaveTournament();
  const saved = textsOf(tournament);
  const [open, setOpen] = useState(saved.live_url !== "" || saved.sync_token !== "");
  const { form, commit, field, focus } = useAutosave(live ? [] : serverFields, () => setOpen(true));
  const typed = useWatch({ control: form.control, name: serverFields }).map((value) => value.trim());
  const [url, key] = live ? [saved.live_url, saved.sync_token] : typed;
  const custom = url !== "" || key !== "";
  const host = hostOf(url);

  const test = useMutation({
    mutationFn: (server: { url: string; key: string; during: string }) =>
      commands.testConnection(server.url, server.key).then(() => "", errorMessage),
  });
  // An older result would contradict what the transmission itself says.
  const during = live ? (problem?.since ?? "live") : "off";
  const current = test.variables?.url === url && test.variables.key === key && test.variables.during === during;
  const tested = current ? test : undefined;

  const testServer = async () => {
    if (!live) for (const name of serverFields) if (!(await form.trigger(name))) return focus(name);
    test.mutate({ url, key, during });
  };
  const backToDefault = async () => {
    const sure = await confirm({
      title: "Standard-Server verwenden?",
      description: `Die Adresse und der Zugangsschlüssel deines eigenen Servers (${host}) werden gelöscht. Danach geht alles über ${DEFAULT_LIVE_HOST}.`,
      confirmLabel: "Adresse und Schlüssel löschen",
    });
    if (!sure) return;
    save.mutate(
      { live_url: "", sync_token: "" },
      {
        onSuccess: () => {
          for (const name of serverFields) form.resetField(name, { defaultValue: "" });
          setOpen(false);
        },
      },
    );
  };
  const start = async () => {
    for (const name of serverFields) if (!(await commit(name))) return focus(name);
    const sure = await confirm({
      title: "Live-Übertragung starten?",
      description: `Spielernamen, Vereine und Ergebnisse stehen dann öffentlich im Internet, auf ${host}. Jede Änderung geht ab jetzt automatisch raus.${tournament.self_scoring ? " Spieler können ihre Ergebnisse wieder selbst melden." : ""}`,
      confirmLabel: "Starten",
      destructive: false,
    });
    if (sure) save.mutate({ sync_data: true });
  };

  return (
    <SettingsSection
      title="Turnier-TT Live"
      description="Gruppen, KO-Bäume und Ergebnisse für alle auf dem Handy. Läuft, bis du es beendest, auch nach einem Neustart."
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-medium">{live ? `Live auf ${host}` : host}</span>
          {live &&
            (problem ? (
              <Status tone="bad">
                {problem.message} Seit {formatTime(new Date(problem.since).getTime())} Uhr.
              </Status>
            ) : (
              <Status tone="good">Alle Änderungen gehen raus</Status>
            ))}
          {tested?.isPending && <Status tone="waiting">Verbindung wird geprüft …</Status>}
          {tested?.isSuccess && (
            <Status tone={tested.data ? "bad" : "good"}>{tested.data || "Verbindung steht"}</Status>
          )}
        </div>
        <div className="flex gap-2">
          {!live && (
            <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
              Eigener Server
              <ChevronDown className={open ? "rotate-180" : undefined} />
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => void testServer()} disabled={tested?.isPending}>
            Verbindung testen
          </Button>
        </div>
      </div>
      {open && !live && (
        <div className="flex flex-col items-start gap-3">
          <div className="grid w-full items-start gap-4 sm:grid-cols-2">
            <AutosaveField
              type="url"
              autoComplete="off"
              placeholder="https://live.meinverein.de"
              {...field("live_url")}
            />
            <AutosaveField
              type="password"
              autoComplete="off"
              placeholder="Nur falls der Server einen verlangt"
              {...field("sync_token")}
            />
          </div>
          {custom && (
            <Button variant="ghost" size="sm" disabled={save.isPending} onClick={() => void backToDefault()}>
              Standard-Server verwenden
            </Button>
          )}
        </div>
      )}
      <div>
        {live ? (
          <ConfirmButton
            variant="outline"
            title="Live-Übertragung beenden?"
            description={`Neue Ergebnisse erscheinen dann nicht mehr im Internet. Was schon dort steht, bleibt.${tournament.self_scoring ? " Spieler können ihre Ergebnisse auch nicht mehr selbst melden, bis du wieder startest." : ""}`}
            confirmLabel="Beenden"
            disabled={save.isPending}
            onConfirm={() => save.mutate({ sync_data: false })}
          >
            <Square />
            Live-Übertragung beenden
          </ConfirmButton>
        ) : (
          <Button disabled={save.isPending} onClick={() => void start()}>
            <Radio />
            Live-Übertragung starten
          </Button>
        )}
      </div>
    </SettingsSection>
  );
}

const dots = { good: "bg-primary", bad: "bg-destructive", waiting: "animate-pulse bg-muted-foreground/40" };

function Status({ tone, children }: { tone: keyof typeof dots; children: React.ReactNode }) {
  return (
    <p role="status" className="flex items-baseline gap-2 text-muted-foreground">
      <span className={cn("size-2 shrink-0 rounded-full", dots[tone])} />
      <span>{children}</span>
    </p>
  );
}
