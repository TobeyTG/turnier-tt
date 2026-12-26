import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSuspenseQueries, useSuspenseQuery } from "@tanstack/react-query";
import { QrCode } from "@/components/QrCode";
import { CupTable } from "@/features/cup/components/CupTable";
import { GroupStandings } from "@/features/groups/components/GroupStandings";
import { Bracket, PlacementBrackets, Rounds } from "@/features/ko/components/Bracket";
import { useGroupPlaces } from "@/features/ko/hooks/useGroupPlaces";
import { roundLabel, stageLabel } from "@/features/matches/lib/status";
import {
  cupQuery,
  divisionMatchesQuery,
  divisionsQuery,
  groupsQuery,
  koMatchesQuery,
  liveUrlQuery,
  openMatchesQuery,
  participantsQuery,
  tournamentQuery,
} from "@/queries";
import type { MatchDetails } from "@/types/db";
import { formatTime } from "@/features/schedule/lib/formatTime";
import { playerName } from "@/utils/format";
import { cn } from "@/utils/cn";
import type { DisplayConfig } from "../lib/displays";
import { Fit } from "./Fit";
import { pageFor, rangeOf, slidesOf, type Page, type Slide } from "../lib/slides";

type ViewConfig = Pick<DisplayConfig, "content" | "divisions" | "interval" | "size">;

/** What a hall display shows, scaled to the space it gets: a whole screen or a small preview. Always light. */
export function DisplayView({ config, preview = false }: { config: ViewConfig; preview?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<Page>();
  useLayoutEffect(() => {
    const element = root.current!;
    const measure = () => {
      if (element.clientWidth && element.clientHeight)
        setScreen({ width: element.clientWidth, height: element.clientHeight });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);
  const page = screen && pageFor(screen, config.size);

  return (
    <div ref={root} className="light size-full overflow-hidden bg-background text-foreground">
      {page && (
        <div className="origin-top-left" style={{ ...page, transform: `scale(${screen.width / page.width})` }}>
          <Suspense>
            <Slides config={config} page={page} preview={preview} />
          </Suspense>
        </div>
      )}
    </div>
  );
}

const isWaiting = (m: MatchDetails) => !m.match.table_name && !!m.player1 && !!m.player2;

/** Planned matches by their time, then the others in playing order. */
const byTurn = (a: MatchDetails, b: MatchDetails) =>
  (a.match.planned_at ?? "9999").localeCompare(b.match.planned_at ?? "9999") ||
  (a.match.round ?? 0) - (b.match.round ?? 0) ||
  a.match.id - b.match.id;

function Slides({ config, page, preview }: { config: ViewConfig; page: Page; preview: boolean }) {
  const { data: all } = useSuspenseQuery(divisionsQuery);
  const divisions = all.filter((d) => config.divisions?.includes(d.id) ?? true);
  const [{ data: tournament }, { data: open }] = useSuspenseQueries({ queries: [tournamentQuery, openMatchesQuery] });
  const { data: liveUrl } = useSuspenseQuery(liveUrlQuery);
  const live = tournament.sync_data ? liveUrl : undefined;
  const groups = useSuspenseQueries({ queries: divisions.map((d) => groupsQuery(d.id)) });
  const matches = useSuspenseQueries({ queries: divisions.map((d) => divisionMatchesQuery(d.id)) });
  const ko = useSuspenseQueries({ queries: divisions.map((d) => koMatchesQuery(d.id)) });
  const participants = useSuspenseQueries({ queries: divisions.map((d) => participantsQuery(d.id)) });
  const waiting = open
    .filter((m) => isWaiting(m) && divisions.some((d) => d.id === m.match.division_id))
    .toSorted(byTurn);

  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTurn((value) => value + 1), config.interval * 1000);
    return () => clearInterval(id);
  }, [config.interval]);

  const slides = slidesOf({
    config,
    page,
    divisions: divisions.map((division, index) => ({
      division,
      groups: groups[index].data,
      matches: matches[index].data,
      ko: ko[index].data,
      entries: participants[index].data.length,
    })),
    tables: tournament.table_number || 10,
    waiting: waiting.length,
    live: !!live,
  });
  if (slides.length === 0)
    return (
      <div className="grid h-full place-content-center gap-8 px-20 text-center">
        <p className="font-heading text-6xl font-semibold text-muted-foreground">{tournament.name || "Turnier-TT"}</p>
        {preview && <p className="text-5xl">{whyEmpty(config, divisions.length, all.length)}</p>}
      </div>
    );
  const slide = slides[turn % slides.length];
  if (slide.kind === "live") return live && <LiveSlide url={live} />;
  const corner = config.content.includes("live") ? live : undefined;
  const entriesOf = (id: number) => participants[divisions.findIndex((d) => d.id === id)].data.length;

  return (
    <div className="relative flex h-full flex-col p-8">
      {corner && (
        <div className="absolute top-6 right-8 flex items-center gap-4 text-right text-xl leading-tight text-muted-foreground">
          <span>
            Live auf
            <br />
            dem Handy
          </span>
          <QrCode text={corner} className="w-28" />
        </div>
      )}
      <header className={cn("mb-7 text-center", corner && "min-h-24 px-64")}>
        <h1 className="font-heading text-5xl leading-tight font-semibold">{titleOf(slide)}</h1>
        {slide.part && (
          <div className="mt-1 flex items-baseline justify-center gap-6 text-2xl text-muted-foreground">
            <span>{rangeOf(slide, { entries: "division" in slide ? entriesOf(slide.division.id) : 0 })}</span>
            <PageNumbers {...slide.part} />
          </div>
        )}
      </header>
      <Suspense fallback={<div className="flex-1" />}>
        <Fit
          key={turn}
          max={slide.kind === "bracket" ? 2.2 : 1.4}
          width={slide.kind === "bracket" ? "natural" : "fill"}
        >
          <SlideBody slide={slide} open={open} waiting={waiting} />
        </Fit>
      </Suspense>
      {slides.length > 1 && (
        <div className="mx-auto mt-6 h-1.5 w-3/5 overflow-hidden rounded-full bg-muted">
          <div
            key={`${turn}-${config.interval}`}
            className="h-full animate-slide-progress bg-primary"
            style={{ animationDuration: `${config.interval}s` }}
          />
        </div>
      )}
    </div>
  );
}

/** The pages of a class, the current one marked; too many for a row become `3 / 16`. */
function PageNumbers({ number, of }: { number: number; of: number }) {
  const current = "border-b-2 border-primary font-semibold text-primary";
  if (of > 12)
    return (
      <span className="tabular-nums">
        <span className={current}>{number}</span> / {of}
      </span>
    );
  return (
    <span role="img" aria-label={`Seite ${number} von ${of}`} className="flex gap-4 tabular-nums">
      {Array.from({ length: of }, (_, index) => (
        <span key={index} className={cn("px-0.5", index + 1 === number ? current : "opacity-50")}>
          {index + 1}
        </span>
      ))}
    </span>
  );
}

function whyEmpty({ content }: ViewConfig, chosen: number, all: number) {
  if (content.length === 0) return "Unter „Inhalt“ ist nichts angekreuzt.";
  if (all === 0) return "Es gibt noch keine Spielklasse.";
  if (chosen === 0) return "Es ist keine Spielklasse ausgewählt.";
  return "Davon gibt es noch nichts zu zeigen.";
}

function LiveSlide({ url }: { url: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-10 p-12 text-center">
      <h1 className="font-heading text-6xl font-semibold">Live-Ergebnisse</h1>
      <QrCode text={url} className="h-3/5 [&>svg]:h-full [&>svg]:w-auto" />
      <p className="text-3xl">Tabellen, KO-Bäume und deine Spiele auf dem Handy</p>
    </div>
  );
}

const titleOf = (slide: Exclude<Slide, { kind: "live" }>) =>
  slide.kind === "tables" ? "Tische" : slide.kind === "next" ? "Nächste Spiele" : slide.division.name;

function SlideBody({
  slide,
  open,
  waiting,
}: {
  slide: Exclude<Slide, { kind: "live" }>;
  open: MatchDetails[];
  waiting: MatchDetails[];
}) {
  switch (slide.kind) {
    case "groups":
      return (
        <>
          <div className="grid gap-x-14 gap-y-12" style={{ gridTemplateColumns: columnsOf(slide.columns) }}>
            {slide.groups.map((group) => (
              <GroupStandings
                key={group.id}
                group={group}
                qualifying={slide.division.qualifying_places ?? 0}
                size="l"
              />
            ))}
          </div>
          {slide.next && (
            <NextInClass matches={waiting.filter((m) => m.match.division_id === slide.division.id).slice(0, 4)} />
          )}
        </>
      );
    case "bracket":
      return slide.rounds === 0 ? <Bracket divisionId={slide.division.id} /> : <BracketSlide slide={slide} />;
    case "cup":
      return <CupSlide divisionId={slide.division.id} from={slide.from} count={slide.count} />;
    case "entries":
      return <EntriesSlide slide={slide} />;
    case "tables":
      return <TablesSlide slide={slide} open={open} />;
    case "next":
      return <NextSlide slide={slide} matches={waiting.slice(0, slide.count)} />;
  }
}

const columnsOf = (count: number) => `repeat(${count}, minmax(0, 1fr))`;

function BracketSlide({ slide }: { slide: Slide & { kind: "bracket" } }) {
  const { data: matches } = useSuspenseQuery(koMatchesQuery(slide.division.id));
  const places = useGroupPlaces(slide.division.id);
  const page = slide.page;
  return (
    <div className="flex flex-col gap-10">
      {page && (
        <Rounds
          columns={page.columns}
          label={(index) => roundLabel(page.from + index + 1, slide.rounds)}
          note={(id) => slide.origins?.get(id)}
          places={page.from === 0 ? places : undefined}
        />
      )}
      <PlacementBrackets roots={slide.placements} matches={matches} />
    </div>
  );
}

function EntriesSlide({ slide }: { slide: Slide & { kind: "entries" } }) {
  const { data: participants } = useSuspenseQuery(participantsQuery(slide.division.id));
  const shown = participants
    .toSorted((a, b) => a.player.last_name.localeCompare(b.player.last_name, "de"))
    .slice(slide.from, slide.from + slide.columns * slide.rows);
  return (
    <section aria-label="Meldeliste" className="text-xl">
      <p className="mb-6 text-center text-muted-foreground">{participants.length} Meldungen</p>
      <ul
        className="grid grid-flow-col gap-x-10 gap-y-1"
        style={{
          gridTemplateColumns: columnsOf(slide.columns),
          gridTemplateRows: `repeat(${Math.min(slide.rows, shown.length)}, auto)`,
        }}
      >
        {shown.map((p) => (
          <li key={p.player.id} className="flex justify-between gap-3">
            <span className="truncate font-medium">{playerName(p.player, p.partner ?? undefined)}</span>
            <span className="truncate text-muted-foreground">{p.player.club}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CupSlide({ divisionId, from, count }: { divisionId: number; from: number; count: number }) {
  const { data: cup } = useSuspenseQuery(cupQuery(divisionId));
  return (
    <div className="mx-auto max-w-5xl text-lg">
      <p className="mb-4 text-center text-muted-foreground">
        Runde {cup.round} von {cup.rounds}
      </p>
      <CupTable rows={cup.standings.slice(from, from + count)} />
    </div>
  );
}

function TablesSlide({ slide, open }: { slide: Slide & { kind: "tables" }; open: MatchDetails[] }) {
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: columnsOf(slide.columns) }}>
      {slide.tables.map((table) => {
        const match = open.find((m) => m.match.table_name === String(table));
        return (
          <div key={table} aria-label={`Tisch ${table}`} className="h-34 rounded-xl border px-5 py-3 text-xl">
            <div className="flex justify-between gap-3 text-base text-muted-foreground">
              <span>Tisch {table}</span>
              <span className="truncate">{match?.division?.name}</span>
            </div>
            {match ? (
              <div className="mt-2 font-medium">
                <div className="truncate">{playerName(match.player1, match.partner1)}</div>
                <div className="truncate">{playerName(match.player2, match.partner2)}</div>
              </div>
            ) : (
              <div className="mt-2 text-muted-foreground">frei</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const versus = (m: MatchDetails) => `${playerName(m.player1, m.partner1)} – ${playerName(m.player2, m.partner2)}`;

function NextSlide({ slide, matches }: { slide: Slide & { kind: "next" }; matches: MatchDetails[] }) {
  return (
    <ul
      className="grid grid-flow-col gap-x-14 text-2xl"
      style={{
        gridTemplateColumns: columnsOf(slide.columns),
        gridTemplateRows: `repeat(${Math.min(slide.rows, matches.length)}, auto)`,
      }}
    >
      {matches.map((m) => (
        <li key={m.match.id} className="flex items-center justify-between gap-6 border-b py-3">
          <div className="min-w-0">
            <div className="truncate font-medium">{versus(m)}</div>
            <div className="truncate text-base text-muted-foreground">
              {m.division?.name} · {stageLabel(m)}
            </div>
          </div>
          {m.match.planned_at && (
            <span className="shrink-0 tabular-nums">
              {formatTime(new Date(m.match.planned_at).getTime())} · Tisch {m.match.planned_table}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function NextInClass({ matches }: { matches: MatchDetails[] }) {
  if (matches.length === 0) return null;
  return (
    <section aria-label="Nächste Spiele" className="mt-10 text-lg">
      <h2 className="mb-2 font-heading font-semibold">Nächste Spiele</h2>
      <ul className="grid grid-cols-2 gap-x-14 gap-y-1">
        {matches.map((m) => (
          <li key={m.match.id} className="flex justify-between gap-4">
            <span className="truncate">{versus(m)}</span>
            <span className="shrink-0 text-muted-foreground">{stageLabel(m)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
