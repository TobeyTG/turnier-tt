# MKTT feature inventory

Everything MKTT can do, and where Turnier-TT stands. Goal ([ADR 0006](decisions/0006-mktt-compatibility.md)): every MKTT function is possible in Turnier-TT, often done better. MKTT's database and multi-program setup are not copied.

Status: ✅ done · 🟡 partial · ❌ missing · ➖ deliberately different

Sources:

- MKTT Turniermodul Handbuch, version 0.4, 2011 (Martin Koreis, TTVR)
- HTTV "Handlungsanleitung MKTT für die Turnierserie", 16.08.2022
- TTVN "Handlungsanleitung MKTT für die Turnierserie TTVN-Race", 6th edition, 19.01.2022
- HTTV "MKTT Cup-System", Turnierserien 2019
- TTTV "MKTT – Von der Vorbereitung bis zum Ergebnis in clickTT", training slides, 2016

More detail on MKTT functions will be added as it comes in.

## click-TT / nuLiga

| MKTT                                                                                                                  | Turnier-TT | Notes                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Import participants from `Turnierteilnehmer.xml` (nuTurnier), including tournament data and all Spielklassen          | ✅         | "click-TT importieren": classes, players, pairs, tournament data; waiting list reported, not entered                                                                             |
| Re-import participant XML to reconcile late entries ("Spielerabgleich"), also directly online                         | 🟡         | Re-import adds what is new, updates TTR/club and lists withdrawals to take out; no online fetch                                                                                  |
| Export results as XML for the click-TT Ergebnis-Importer, repeatable for multi-day tournaments, option "only singles" | ✅         | "click-TT-Export" on Ergebnisse: the imported file plus `<match>` per finished game (TournamentPortal.dtd), repeatable; w.o. left out. "Nur Einzel" leaves doubles and mixed out |
| Players imported from click-TT are locked so the export stays valid                                                   | ✅         | Name and birth year read-only for imported players (the export matches by them); TTR, club, classes stay editable                                                                |
| Flag "no click-TT licence" so other players/matches can still be exported                                             | ✅         | Not needed: matches with a player not from the click-TT file are left out automatically and counted                                                                              |
| Import nuLiga CSV downloads: Vereine, Spielberechtigungen, Rangliste (Q-TTR) as a searchable player database          | ✅         | "Spielerliste": any CSV, columns found by header; kept across tournaments                                                                                                        |
| —                                                                                                                     | 🟡         | Turnier-TT has its own CSV import (`last;first;club;class;year;ttr;gender`)                                                                                                      |

## Spielklassen and players

| MKTT                                                                                         | Turnier-TT | Notes                                                                                                          |
| -------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------- |
| Spielklassen with age and TTR limits, start fee                                              | ✅         | Limits enforced on new registrations (form and CSV); fee stored                                                |
| Einzel, Doppel, Mixed, Mannschaft                                                            | ✅         | Einzel, Doppel, Mixed and Mannschaft                                                                           |
| "Active" Spielklassen (only started classes show up)                                         | ➖         | Only drawn classes have matches, so the hall shows only started classes; the queue can be limited to one class |
| Create/edit/delete players manually, late entries                                            | ✅         |                                                                                                                |
| Players listed once per Spielklasse, filter by class, "without class", singles/doubles/mixed | ✅         | Filter by class, by kind (Einzel/Doppel/Mixed) and "Ohne Spielklasse"; partners count                          |
| Present / paid per Spielklasse, "all paid" button                                            | ✅         | `is_present`                                                                                                   |
| Seeding position ("Spieler setzen")                                                          | ✅         |                                                                                                                |
| Start numbers                                                                                | ✅         | "Startnummern vergeben" numbers new players by name, after the highest number; searchable                      |
| Pair doubles/mixed (gender-aware), find players without partner                              | ✅         | Pairs seeded by summed TTR; the draw waits for every partner                                                   |
| Assign players to teams                                                                      | ✅         | "Neue Mannschaft" in a team class: players in lineup order, one team per class per player                      |
| Hide club column (e.g. while seeding)                                                        | ✅         | Participants page                                                                                              |
| Participant count per class (registered / present)                                           | ✅         | Overview cards                                                                                                 |

## Registration desk

| MKTT                                                                                      | Turnier-TT | Notes                                                                                             |
| ----------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| Search player in the imported nuLiga database by name part or club, add with one click    | ✅         | "Aus der Spielerliste" in the new player form fills it in                                         |
| Register for singles/doubles/mixed, respecting age/TTR limits                             | ✅         | Limits respected; register from the Spielerliste                                                  |
| Cash desk: cash receipt, "club pays" collective invoice, cash book, reprint, cancellation | ✅         | "Kasse": collect, top up, cancel, late fees, receipts, club receipt, cash book with running total |

## Draw and systems

| MKTT                                                                                                                        | Turnier-TT | Notes                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Systems: Gruppe; Vorrunde Gruppe → Endrunde Gruppe; Vorrunde Gruppe → Endrunde KO; KO                                       | ✅         | "Spielsystem" per class: Gruppen → KO, nur Gruppen, nur KO, Doppel-KO (optional final rematch), Cup; Gruppe → Gruppe as a follow-up class       |
| Number of groups, qualifying places                                                                                         | ✅         |                                                                                                                                                 |
| Group draw: seeded players first, rest random, **players of the same club in different groups** (also district/association) | ✅         | Snake seeding, then by TTR with club separation; district/association not yet                                                                   |
| Same-club players in one group meet in round 1                                                                              | ✅         |                                                                                                                                                 |
| Manual draw by drag & drop, remove from group, delete empty group                                                           | ✅         |                                                                                                                                                 |
| Group names A–Z, numbers above 26                                                                                           | ✅         |                                                                                                                                                 |
| Add/remove players after matches were generated; unplayed matches regenerate                                                | ✅         | Played and called matches are kept                                                                                                              |
| Endrunde: take over placed players from Vorrunde, carry over Vorrunde results, extra Trostrunde groups                      | ✅         | "Endrunde"/"Trostrunde als Spielklasse" take over the placed players, seeded by group place, and the Vorrunde matches of players who meet again |
| KO size from player count; enlarge manually for directly qualified players                                                  | ✅         | Size automatic; "Direkt ins KO" per participant adds top seeds who skip the groups                                                              |
| KO draw by seeding with byes placed by seeding                                                                              | ✅         | Group winners seeded, runners-up in the other half                                                                                              |
| Change the KO draw by hand                                                                                                  | ✅         | "Bearbeiten" on the KO tab swaps first-round players by drag & drop; "Leeren Baum anlegen" to place everyone by hand                            |
| KO random draw                                                                                                              | ✅         |                                                                                                                                                 |
| KO draw from group placings                                                                                                 | ✅         |                                                                                                                                                 |
| "Score byes" so following matches become available                                                                          | ✅         | Byes are resolved when the bracket is drawn                                                                                                     |
| Play out 3rd place, play out all places                                                                                     | ✅         | "Im KO alle Plätze ausspielen": the losers of every round play on in brackets of their own, byes settled automatically                          |
| **Cup-System** (Swiss style, 6 rounds, 9–16 players): pairing rules, byes, withdrawals, Buchholz ranking                    | ✅         | Cup tab; rules from ADR 0006; withdrawn players lose by walkover                                                                                |
| 5–8 players: automatic round robin instead of Cup-System                                                                    | ✅         | The Cup tab offers "Als Gruppe spielen": one group, everyone against everyone                                                                   |
| Checks before draw: 5–16 players, ≥ 2 clubs, < 50 % of players from one club                                                | ➖         | 9–16 players enforced; club rules and 5–8 players shown as warnings                                                                             |
| Deactivate a player (injury), irreversible, remaining matches lost by walkover                                              | ✅         | "Zurückziehen" on the participants page; KO matches they would reach resolve too                                                                |
| Team tournaments                                                                                                            | ✅         | All six systems of WO E 6, a Spielbericht per team match with lineup checks, win point or all games, draws                                      |

## Group ranking

| MKTT                                                                     | Turnier-TT | Notes                                                                           |
| ------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------- |
| Groups: match ratio, set ratio, direct comparison, balls (handbook 2011) | ➖         | We follow the DTTB/ITTF rules (direct comparison before overall sets); ADR 0005 |
| Cup-System: wins, Buchholz, Feinbuchholz, set difference, sets won       | ✅         |                                                                                 |

## Running the tournament

| MKTT                                                                                           | Turnier-TT | Notes                                                                                                                            |
| ---------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Table plan matching the hall layout                                                            | ✅         | "Anordnen" in the hall: a grid of up to 20 × 20, empty rows and columns are aisles                                               |
| Call match by drag & drop onto a table, take it back                                           | ✅         |                                                                                                                                  |
| "Fill free tables" automatically (by list order or schedule)                                   | ✅         | Planned matches first, each to its planned table when free; otherwise queue order. Busy players skipped; locked tables stay free |
| Match list colours: free, running, player busy, same club, same district                       | 🟡         | Busy, rest and same-club badges in the queue; no district data                                                                   |
| Timer since call on each table                                                                 | ✅         |                                                                                                                                  |
| Hover info: group, clubs, TTR                                                                  | ❓         |                                                                                                                                  |
| Show player rest times                                                                         | ✅         | Queue badge "seit n min Pause" for the first 10 minutes after a match                                                            |
| Planned time/table columns when a schedule exists                                              | ✅         | Hall queue shows "10:20 · T3" for planned matches, "≈ 14:20" forecast for the rest                                               |
| Result entry in click-TT short notation (`4`, `-5`, `-13`); separators space, comma, semicolon | ✅         | Also explicit `11:7`; invalid sets rejected                                                                                      |
| Different number of winning sets per class (3 or 4)                                            | ✅         | 2, 3, 4, or 3 in groups / 4 in KO                                                                                                |
| Walkover flag; double-click winner for 3:0                                                     | ✅         | "Kampflos (w.o.)" in the result dialog: minimum sets at 11:0, shown as w.o.                                                      |
| Saving recalculates group / advances KO immediately                                            | ✅         | One transaction; KO correction refused once the next match is played                                                             |
| Prompt "round finished, create next round?"                                                    | ✅         | Toast with "KO auslosen" after the last group match                                                                              |
| Results list, filter by class/group/player, correct a result                                   | ✅         |                                                                                                                                  |

## Printing

| MKTT                                                                          | Turnier-TT | Notes                                                                                                  |
| ----------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------ |
| Score sheet on call, several formats                                          | 🟡         | 2× A5, 4× A6 or 1× A6 per computer; printing on call fixed A6 (Windows print system, CUPS elsewhere)   |
| Print score sheets in advance: per group, per round, all unprinted (KO)       | ✅         | "Zettel" per Spielklasse: not printed yet or all, narrowed to one group or round                       |
| Mark printed sheets, reprint from context menu                                | ✅         | Printing marks them; tables reprint from their menu                                                    |
| Group table printout (portrait ≤ 9 players, landscape ≥ 10), group match plan | ✅         | "Drucken" per Spielklasse: tables with match plan and results; landscape page for groups of 10 or more |
| KO bracket printout                                                           | ✅         | Own landscape page; brackets of 32 and more are shrunk to fit                                          |
| Participant list, placement list                                              | ✅         | Per Spielklasse on the print page; places 1–4 also on the KO tab                                       |
| Certificates for decided places, 2 per doubles pair, custom layout            | ✅         | "Urkunden" per Spielklasse up to place 1–8, one per player; heading, pre-printed paper, top margin     |
| Print everything as PDF                                                       | ✅         | Print pages go through the system print dialog, which saves PDF too                                    |
| Blank score sheets                                                            | ✅         | "Leere Zettel" in the hall                                                                             |

## Display and multiple devices

| MKTT                                                                                       | Turnier-TT | Notes                                                                               |
| ------------------------------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------- |
| Display mode on extra monitors, any number, rotating, configurable interval (default 20 s) | ✅         | Anzeigen: saved per computer, each full screen on its own monitor                   |
| Choose classes per display, Vorrunde/Endrunde, "next matches" under groups                 | ✅         | Classes per display (an Endrunde is a class of its own); next 4 matches             |
| Display table occupancy, registered players                                                | ✅         | Optional "Tische" slide; classes not drawn yet show their entry list                |
| Smartphone view in the local network                                                       | ➖         | Turnier-TT Live website instead                                                     |
| Several organiser PCs on one MySQL database, manual "reload"                               | ✅         | Network mode: other computers connect to the host, no database server, live updates |

## Schedule, statistics, data

| MKTT                                                                                                                                      | Turnier-TT | Notes                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schedule per day: time slots per table (different grids possible), fill group/round to the right, print                                   | ✅         | "Zeitplan": grid of times x tables, drag or pick per cell, "Zeile ab hier vervollständigen" like MKTT's "Runde vervollständigen", proposal from the forecast that keeps planned cells, double-booked players marked, printable; finish time per class |
| Statistics: registered/present, progress per class (played/running/open), markers for "Vorrunde done", "certificates missing", "finished" | ✅         | Overview: registered/present, open/running/played, phase, "beendet" and "Urkunden fehlen"                                                                                                                                                             |
| Backup and restore                                                                                                                        | ✅         | Settings → Sicherung; older backups are migrated on restore                                                                                                                                                                                           |
| Clean up / delete data                                                                                                                    | ✅         | "Alle Daten löschen"                                                                                                                                                                                                                                  |
| Show association instead of club                                                                                                          | ❌         |                                                                                                                                                                                                                                                       |

## Already better than MKTT

- No MySQL server, ODBC driver or licence activation; a single installer.
- Runs on Windows, macOS and Linux, printing without a dialog on all three.
- Live results on the internet (Turnier-TT Live) instead of only in the local network.
- Self-scoring: players report their result on their phone with a personal PIN, the opponent confirms with theirs, and the desktop app takes it over by itself.
- Offline-first: works without internet and syncs later.
