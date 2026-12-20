# Turnier-TT docs

These documents cover the whole monorepo; most of them are about the desktop app (`apps/desktop`). The
live site and its WebSocket service are described in their READMEs ([web](../apps/web/README.md),
[ws](../apps/ws/README.md)).

| Document                             | What it is for                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| [architecture.md](architecture.md)   | How the app is built today, where we want to go, and the rules every change follows |
| [roadmap.md](roadmap.md)             | The migration plan in phases, with progress checkboxes and known bugs               |
| [mktt-features.md](mktt-features.md) | Every MKTT function and whether Turnier-TT has it                                   |
| [ui-concept.md](ui-concept.md)       | App structure, navigation, page layout and components for the UI redesign           |
| [decisions/](decisions/)             | Architecture Decision Records (ADRs): one short file per decision, why we made it   |

## Keeping this up to date

- Finishing a roadmap item: tick it in `roadmap.md` in the same commit.
- Making a decision that changes how code is structured: add an ADR (`decisions/NNNN-title.md`, next free number). Never rewrite an accepted ADR; supersede it with a new one.
- Diagrams are Mermaid inside Markdown, so they render on GitHub and in most editors and live next to the text they explain.
