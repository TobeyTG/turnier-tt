import { Suspense } from "react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MonitorPlay, MonitorX, Plus, Trash2 } from "lucide-react";
import { commands, type Monitor } from "@/bindings";
import { PageHeader } from "@/components/layout/PageHeader";
import { OptionSelect } from "@/components/OptionSelect";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { contentLabels, contents, newDisplay, sizeLabels, type DisplayConfig } from "@/features/display/lib/displays";
import { useDisplays } from "@/features/display/hooks/useDisplays";
import { DisplayView } from "@/features/display/components/DisplayView";
import { divisionsQuery, monitorsQuery, openDisplaysQuery, tournamentQuery } from "@/queries";
import { confirm } from "@/utils/confirm";

export const Route = createFileRoute("/_app/displays")({
  staticData: { title: "Anzeigen" },
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.query(monitorsQuery), queryClient.query(openDisplaysQuery)]),
  component: DisplaysPage,
});

const open = (display: DisplayConfig) => commands.openDisplay(display.id, display.name || "Anzeige", display.monitor);

function DisplaysPage() {
  const { displays, add, update, remove } = useDisplays();
  const { data: monitors } = useSuspenseQuery(monitorsQuery);
  const { data: running } = useSuspenseQuery(openDisplaysQuery);
  const allRunning = displays.every((d) => running.includes(d.id));
  const toggleAll = useMutation({
    mutationFn: async () => {
      const results = await Promise.allSettled(
        allRunning
          ? displays.map((d) => commands.closeDisplay(d.id))
          : displays.filter((d) => !running.includes(d.id)).map(open),
      );
      const failed = results.find((r) => r.status === "rejected");
      if (failed) throw failed.reason;
    },
  });
  const create = () => {
    const taken = new Set(displays.map((d) => d.monitor));
    const free = monitors.find((m) => !m.current && !taken.has(m.id));
    add(newDisplay(`Anzeige ${displays.length + 1}`, free?.id ?? null));
  };
  const createButton = (
    <Button onClick={create}>
      <Plus />
      Neue Anzeige
    </Button>
  );

  return (
    <>
      <PageHeader title="Anzeigen" description="Für Beamer und Fernseher in der Halle. Gilt für diesen Rechner.">
        {displays.length > 1 && (
          <Button variant="outline" disabled={toggleAll.isPending} onClick={() => toggleAll.mutate()}>
            {allRunning ? <MonitorX /> : <MonitorPlay />}
            {allRunning ? "Alle schließen" : "Alle öffnen"}
          </Button>
        )}
        {displays.length > 0 && createButton}
      </PageHeader>
      {displays.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MonitorPlay />
            </EmptyMedia>
            <EmptyTitle>Noch keine Anzeige</EmptyTitle>
            <EmptyDescription>
              Leg für jeden Bildschirm eine an, z. B. KO-Baum auf dem Beamer und Tische auf dem Fernseher.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{createButton}</EmptyContent>
        </Empty>
      ) : (
        displays.map((display) => (
          <DisplaySection
            key={display.id}
            display={display}
            monitors={monitors}
            running={running.includes(display.id)}
            onChange={(change) => update(display.id, change)}
            onRemove={() => remove(display.id)}
          />
        ))
      )}
    </>
  );
}

const intervals = { "10": "10 Sekunden", "20": "20 Sekunden", "30": "30 Sekunden", "60": "1 Minute" } as const;

interface DisplaySectionProps {
  display: DisplayConfig;
  monitors: Monitor[];
  running: boolean;
  onChange: (change: Partial<DisplayConfig>) => void;
  onRemove: () => void;
}

const WINDOW = "window";

/** Windows calls its screens `\\.\DISPLAY2`. */
const screenName = (id: string) => id.replace(/^\\\\\.\\DISPLAY/, "Bildschirm ");

function DisplaySection({ display, monitors, running, onChange, onRemove }: DisplaySectionProps) {
  const { data: divisions } = useSuspenseQuery(divisionsQuery);
  const { data: live } = useSuspenseQuery({ ...tournamentQuery, select: (t) => t.sync_data });
  const { id, name, content, monitor } = display;
  const chosen = display.divisions;
  const screen = monitors.find((m) => m.id === monitor);
  const ratio = screen ? screen.width / screen.height : 16 / 9;
  const start = useMutation({ mutationFn: open });
  const close = useMutation({ mutationFn: () => commands.closeDisplay(id) });
  const identify = useMutation({ mutationFn: () => commands.identifyMonitors() });
  const chooseScreen = (value: string) => {
    const next = value === WINDOW ? null : value;
    onChange({ monitor: next });
    if (running) start.mutate({ ...display, monitor: next });
  };
  const removeDisplay = async () => {
    const ok = await confirm({
      title: `„${name}“ löschen?`,
      description:
        "Die Einstellungen dieser Anzeige gehen verloren, und ihr Fenster schließt sich. Das Turnier bleibt.",
      confirmLabel: "Löschen",
    });
    if (!ok) return;
    close.mutate();
    onRemove();
  };
  const screens: Record<string, string> = {
    ...Object.fromEntries(
      monitors.map((m, index) => [
        m.id,
        `${index + 1}: ${screenName(m.id)} · ${m.width} × ${m.height}${m.current ? " (dieser hier)" : ""}`,
      ]),
    ),
    ...(monitor && !screen ? { [monitor]: `${screenName(monitor)} (nicht angeschlossen)` } : {}),
    [WINDOW]: "Eigenes Fenster",
  };

  return (
    <section
      aria-label={name}
      className="grid grid-cols-1 items-start gap-x-10 gap-y-6 border-b py-8 last:border-b-0 first-of-type:pt-0 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]"
    >
      <div className="flex flex-col gap-3">
        <div
          inert
          className="overflow-hidden rounded-lg border"
          style={{ aspectRatio: ratio, maxWidth: `${24 * ratio}rem` }}
        >
          <Suspense>
            <DisplayView config={display} preview />
          </Suspense>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => (running ? close.mutate() : start.mutate(display))}>
            {running ? <MonitorX /> : <MonitorPlay />}
            {running ? "Schließen" : "Öffnen"}
          </Button>
          {running && (
            <span className="ml-1 flex items-center gap-2 text-sm text-muted-foreground">
              <span className="size-2 rounded-full bg-primary" />
              Läuft
            </span>
          )}
          <Button variant="destructive" className="ml-auto" onClick={() => void removeDisplay()}>
            <Trash2 />
            Löschen
          </Button>
        </div>
      </div>
      <FieldGroup className="gap-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`name-${id}`}>Name</FieldLabel>
            <Input id={`name-${id}`} value={name} onChange={(e) => onChange({ name: e.target.value })} />
          </Field>
          <Field>
            <div className="flex items-center justify-between">
              <FieldLabel>Bildschirm</FieldLabel>
              {monitors.length > 1 && (
                <Button
                  variant="link"
                  className="h-auto p-0 leading-none text-muted-foreground"
                  disabled={identify.isPending}
                  onClick={() => identify.mutate()}
                >
                  Welcher ist das?
                </Button>
              )}
            </div>
            <OptionSelect
              aria-label="Bildschirm"
              options={screens}
              value={monitor ?? WINDOW}
              onValueChange={chooseScreen}
            />
          </Field>
          <Field>
            <FieldLabel>Schrift</FieldLabel>
            <OptionSelect
              aria-label="Schrift"
              options={sizeLabels}
              value={display.size}
              onValueChange={(size) => onChange({ size })}
            />
          </Field>
          <Field>
            <FieldLabel>Seite wechseln alle</FieldLabel>
            <OptionSelect
              aria-label="Seite wechseln alle"
              options={intervals}
              value={String(display.interval) as keyof typeof intervals}
              onValueChange={(value) => onChange({ interval: Number(value) })}
            />
          </Field>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <CheckList
            legend="Inhalt"
            id={`content-${id}`}
            options={contents.map((key) => ({
              key,
              label: key === "live" && !live ? `${contentLabels[key]} (Live ist aus)` : contentLabels[key],
            }))}
            checked={content}
            onChange={(next) => onChange({ content: contents.filter((key) => next.includes(key)) })}
          />
          {divisions.length > 1 && (
            <CheckList
              legend="Spielklassen"
              id={`divisions-${id}`}
              options={divisions.map((d) => ({ key: d.id, label: d.name }))}
              checked={chosen ?? divisions.map((d) => d.id)}
              onChange={(next) => onChange({ divisions: divisions.every((d) => next.includes(d.id)) ? null : next })}
            />
          )}
        </div>
      </FieldGroup>
    </section>
  );
}

interface CheckListProps<K extends string | number> {
  legend: string;
  id: string;
  options: { key: K; label: string }[];
  checked: readonly K[];
  onChange: (checked: K[]) => void;
}

function CheckList<K extends string | number>({ legend, id, options, checked, onChange }: CheckListProps<K>) {
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <FieldGroup className="gap-2">
        {options.map(({ key, label }) => (
          <Field key={key} orientation="horizontal">
            <Checkbox
              id={`${id}-${key}`}
              checked={checked.includes(key)}
              onCheckedChange={(on) => onChange(on ? [...checked, key] : checked.filter((k) => k !== key))}
            />
            <FieldLabel htmlFor={`${id}-${key}`} className="font-normal">
              {label}
            </FieldLabel>
          </Field>
        ))}
      </FieldGroup>
    </FieldSet>
  );
}
