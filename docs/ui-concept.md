# UI concept

Status: structure and navigation accepted and implemented (routes under `src/routes/_app`, features under `src/features`). Visual design (colors, type, component look) is deliberately left open and gets its own design-system pass later; the shadcn defaults are placeholders until then.

How the app is structured, how you move around in it, and which components every screen is built from.

## Problems today

- **Navigation:** a macOS-style floating dock at the bottom with icons only. You can't see where you are, and the dock covers content.
- **Hidden context:** the selected Spielklasse lives in a zustand store. Groups, KO and match list each have their own Spielklasse select, and they can disagree.
- **Flat routes:** `/groups`, `/ko` and `/results` are top-level routes, even though they belong to a Spielklasse. The division detail page is a list of `<p>` tags, and create and edit are two separate pages.
- **No design system:** hardcoded colors (`bg-green-600`, `text-gray-800`, `border-4 border-gray-200`), hand-rolled buttons and tables, and a different layout on every page.
- **Motion everywhere:** fade-ins on every page load make the app feel slow during a tournament.

## Principles

1. **Built for the tournament desk:** dense, calm, keyboard-friendly. The main user works under time pressure with a full hall.
2. **The URL is the state:** the Spielklasse is in the path, filters are in search params. Back and forward work, and so do reloads.
3. **One component per job:** one page layout, one data table, one form pattern, one status badge. No page styles its own buttons.
4. **Only theme tokens:** `bg-primary`, `text-muted-foreground`, `border`. No raw Tailwind colors outside `components/ui`.

## Structure

One database file is one tournament, so the tournament is the root, with no tournament picker.

```mermaid
graph TD
  Root[Turnier] --> Dash[Übersicht /]
  Root --> Hall[Turnierhalle /hall]
  Root --> Players[Spieler /players]
  Root --> Divs[Spielklassen /divisions]
  Root --> Results[Ergebnisse /results]
  Root --> Settings[Einstellungen /settings]
  Divs --> New[Neu /divisions/new]
  Divs --> Div[Spielklasse /divisions/$id]
  Div --> DOverview[Übersicht]
  Div --> DPlayers[Teilnehmer /players]
  Div --> DGroups[Gruppen /groups]
  Div --> DKo[KO /ko]
  Div --> DMatches[Spiele /matches]
  Div --> DSettings[Einstellungen /settings]
  Display[Anzeige /display: second screen, no app shell]
```

| Route                     | Today                   | What's on it                                                                                         |
| ------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| `/`                       | two buttons             | Dashboard: progress per Spielklasse (open / running / done), table occupancy, quick actions          |
| `/hall`                   | `/matches`              | Match queue plus table plan, drag and drop, result entry. The screen used most during the tournament |
| `/players`                | `/players`              | All players in a data table: search, filter by class / present / paid, bulk "present", CSV import    |
| `/divisions`              | `/division/list`        | Spielklassen in a data table with status, player count and date                                      |
| `/divisions/new`          | `/division/create`      | `DivisionForm`                                                                                       |
| `/divisions/$id`          | `/division/$divisionId` | Layout with tabs. The index shows key facts and progress                                             |
| `/divisions/$id/players`  | `PlayerDivisionViewer`  | Participants of this class: present, paid, seeding position                                          |
| `/divisions/$id/groups`   | `/groups`               | Draw, drag-and-drop groups, standings                                                                |
| `/divisions/$id/ko`       | `/ko`                   | Bracket                                                                                              |
| `/divisions/$id/matches`  | –                       | All matches of this class (data table), including results                                            |
| `/divisions/$id/settings` | `/division/update/$id`  | The same `DivisionForm`, plus delete in a danger zone                                                |
| `/results`                | `/results`              | All results in a data table. Filters for class, group and player are search params. Correct a result |
| `/settings`               | sheet                   | A full page: tournament, printing, Turnier-TT Live, tables                                           |
| `/display`                | `/show-results`         | Unchanged route idea, gets its own large display layout                                              |

This also covers two roadmap phase 5 items: one `DivisionForm`, and the selected division in the URL instead of zustand.

## Navigation

**Primary: a collapsible sidebar on the left** (shadcn `Sidebar`). It is the standard for desktop admin tools, it shows every section with a label, and it collapses to icons when the hall view needs the width.

```
┌──────────────┬─────────────────────────────────────────────────┐
│ ▣ Turnier-TT │ Spielklassen › Herren A › Gruppen      ⌘K  ⚙︎   │
│              ├─────────────────────────────────────────────────┤
│ ⌂ Übersicht  │ Herren A                     [Auslosen] [⋯]     │
│ ▦ Turnierhalle│ 24 Spieler · Gruppe → KO · Sa 10:00            │
│ 👤 Spieler    │ ─────────────────────────────────────────────── │
│ 🏆 Spielkl.   │ Übersicht  Teilnehmer  [Gruppen]  KO  Spiele  ⚙ │
│   Herren A ● │                                                  │
│   Damen      │   ┌ Gruppe A ─────┐  ┌ Gruppe B ─────┐           │
│   Jugend U15 │   │ 1 Müller  2:0 │  │ 1 Schmidt 2:0 │           │
│ ✓ Ergebnisse │   │ 2 Meier   1:1 │  │ 2 Weber   1:1 │           │
│              │   └───────────────┘  └───────────────┘           │
│ ─────────    │                                                  │
│ 🖥 Anzeige    │                                                  │
│ ⚙ Einstell.  │                                                  │
│ ● Live sync  │                                                  │
└──────────────┴─────────────────────────────────────────────────┘
```

- The active Spielklassen are listed under "Spielklassen" in the sidebar: one click to the class you're running. A status dot shows whether matches are running.
- The sync status from roadmap phase 4 (online / pending events) goes in the sidebar footer.

**Breadcrumbs: yes, in the top bar, as orientation rather than the main way around.** They matter inside a Spielklasse (`Spielklassen › Herren A › Gruppen`). The Spielklasse crumb is a dropdown that switches to the same tab in another class, which replaces the Spielklasse selects on the groups, KO and match pages today. Breadcrumbs come from TanStack Router's `staticData` / `loader` per route (`useMatches()`), with no manual config per page.

**Tabs inside a Spielklasse.** Each tab is a child route, so links and back work.

**Command palette, `⌘K` / `Ctrl+K`** (shadcn `Command`): jump to a player, Spielklasse or match by typing. "Müller" goes straight to his match, which is faster than any menu under pressure.

**Keyboard:** `⌘K` opens the palette, `G` then `H` goes to the hall, `/` focuses the table search, and Enter in the result dialog saves.

## Page anatomy

Every page uses the same frame:

```
PageHeader   title · meta line · primary action · overflow menu (⋯)
Toolbar      search · filters (faceted) · view options          (optional)
Content      DataTable | cards | bracket | form
```

`PageHeader` and `Toolbar` are two small components in `components/layout/`. Pages never set their own padding, background or title styles.

## Components

### Data tables: TanStack Table, yes

One `DataTable` built on `@tanstack/react-table` (headless) and the shadcn `Table` markup:

- sorting, a global search box, faceted filters (Spielklasse, gender, present, status)
- column visibility, row selection with a bulk action bar ("Anwesend", "Bezahlt", "Löschen")
- filter and sort state synced to the route's search params
- an empty state and skeleton rows built in
- no pagination by default, because a tournament has at most a few hundred rows. Rows are sticky-header and scroll inside the page, and virtualization is added only if a list ever feels slow

Used for: players, division participants, Spielklassen, results, division matches. Each screen supplies only a `columns.tsx`.

Not used for: group standings (a small fixed `Table`, 4–6 rows), the KO bracket (custom), the hall table plan (cards).

### shadcn components to add

| Component                                        | For                                                      |
| ------------------------------------------------ | -------------------------------------------------------- |
| `sidebar`, `breadcrumb`, `separator`             | app shell                                                |
| `table`, `input`, `badge`, `tooltip`             | `DataTable`, filters, status                             |
| `tabs`                                           | Spielklasse sub-navigation                               |
| `card`, `empty`, `skeleton`                      | dashboard, groups, hall tables, loading and empty states |
| `command`, `kbd`                                 | `⌘K` palette                                             |
| `field`, `input-group`, `switch`, `toggle-group` | `DivisionForm`, settings                                 |
| `scroll-area`                                    | match queue, sidebar                                     |

Removed: `floating-dock`, `@tabler/icons-react` (lucide is the shadcn icon set), and page-level `motion` animations (motion stays only for drag-and-drop feedback).

### Status, one vocabulary

A `StatusBadge` with fixed meanings, used everywhere:

| Status  | Match               | Table    | Spielklasse  |
| ------- | ------------------- | -------- | ------------ |
| neutral | offen               | frei     | Vorbereitung |
| primary | läuft (with timer)  | belegt   | läuft        |
| muted   | beendet             | gesperrt | beendet      |
| warning | Spieler beschäftigt | –        | –            |

## Key screens

**Turnierhalle (`/hall`).** The tournament runs here.

```
┌ Warteschlange ─────────────┐ ┌ Tische ──────────────────────────────┐
│ [Suche] [Klasse ▾] [Runde ▾]│ │ ┌ 1 ─────────┐ ┌ 2 ─────────┐ ┌ 3 ─┐ │
│ ● Herren A · Gr. A · R1     │ │ │ Müller     │ │   frei     │ │ 🔒 │ │
│   Müller – Meier            │ │ │ Meier      │ │            │ │    │ │
│ ◐ Damen · KO · VF           │ │ │ ⏱ 12:40    │ │            │ │    │ │
│   Weber – Schulz  (busy)    │ │ └────────────┘ └────────────┘ └────┘ │
└─────────────────────────────┘ └──────────────────────────────────────┘
```

- The queue is a dense list with status color and a "player busy" warning. Its filters are search params.
- The tables are cards in the hall layout, and they get bigger on wide screens.
- Drag a match onto a table, or select a match and press a table number.
- Click a running table to open the result dialog: short notation input (`4 -5 9`), a live preview of the set scores, and Enter to save.

**Spielklasse › Gruppen.** Cards per group with a standings `Table`. Before the draw there's an empty state with an "Auslosen" button, and drag and drop stays.

**Dashboard.** One card per active Spielklasse (progress bar, open / running / done, next action), plus a hall occupancy strip.

## Rollout

Each step ships on its own and the app stays usable:

1. **Shell:** sidebar, breadcrumbs, `PageHeader`, and moving the routes to the new structure (old URLs redirect). Remove the dock and the page animations.
2. **`DataTable`**, first used on players.
3. **Spielklasse layout with tabs:** one `DivisionForm`, division id in the URL, remove the zustand store.
4. **Turnierhalle** redesign.
5. **Results**, the settings page, the dashboard, and `⌘K`.

The page routes are being edited for the Rust migration right now (phase 3), so step 1 should start after that work is merged, to avoid conflicts.
