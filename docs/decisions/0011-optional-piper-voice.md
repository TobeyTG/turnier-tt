# 0011: A better voice as an optional download, run as a separate program

Status: accepted, 2026-12-26.

## Context

Announcements use the operating system's voice. It is hard to understand in a loud hall, and on many Linux systems
the web view has no speech output at all. Player names must stay on the computer, and the hall has no reliable
internet, so an online voice is out.

[Piper](https://github.com/OHF-Voice/piper1-gpl) speaks German well and works offline. It is GPL-3.0; Turnier-TT is
and stays MIT.

## Decision

The user can download Piper in the settings. Turnier-TT starts it as its own process, hands it the text and gets a
WAV file back.

- **Nothing of Piper is in the repository or the installer**, and we do not host it. The app downloads it from the
  projects that publish it. So we neither link nor distribute GPL code. A process of its own that
  only gets text and returns a WAV file counts as a separate program by the usual reading
  ([FSF](https://www.gnu.org/licenses/gpl-faq.html#MereAggregation)). The one line of Python that starts it is ours.
- **The `speech` crate** owns the download, the checks and the process. It knows neither Tauri nor the tournament.
- **Piper is published ready-made only as a Python package.** The voice gets a Python of its own
  ([python-build-standalone](https://github.com/astral-sh/python-build-standalone)) in the app's data folder. Its pip
  installs Piper from PyPI. Nothing is installed on the system.
- **Everything is pinned.** Python and the voice by SHA-256 in `speech/src/sources.rs`, every package by the hashes in
  `speech/requirements.txt`. pip takes ready-made packages only and runs no build scripts.
- **The voice is Thorsten, "medium".** All recordings it was trained from are CC0, those of its base voice too.
  For the model file itself Piper states no licence of its own; the repository that hosts it is marked MIT, and we only
  link to it. Whether a model takes over the licence of its recordings is unsettled
  ([Piper on licensing](https://github.com/OHF-Voice/piper1-gpl/blob/v1.9.2/docs/LICENSING.md)); this voice is on
  Piper's [list for commercial use](https://github.com/OHF-Voice/piper1-gpl/blob/v1.9.2/docs/COMMERCIAL_USE.md).
  "high" was trained from the Lessac voice, whose recordings are licensed for research only.
- **No telemetry.** ONNX Runtime, which Piper computes with, reports its use to Microsoft by default. Turnier-TT
  switches that off for every start.
- **It counts as installed only once it has spoken.** A missing system library or a virus scanner shows up then, not
  during the first match.
- **If the voice is missing or fails, the system's voice speaks.** If there is none either, the app says so.

Rejected:

- The standalone programs of the archived `rhasspy/piper` (2023): they crash on the current Thorsten voice, and the
  macOS ones lack their libraries.
- Building and hosting our own programs: we would distribute GPL code and take on its duties, for four systems.
- A permanently running Piper: starting it for each call took 0.4 to 1.4 seconds on CI's computers, less than the gong
  before it. On an old tournament laptop it still has to be measured.

## Consequences

- 150 to 175 MB to download and up to 400 MB on disk, for those who want it.
- Available on Windows x64, Linux x64 and Macs with Apple silicon from macOS 14. ONNX Runtime has no current package
  for Intel Macs.
- The voice was built before the comparison over loudspeakers that issue #24 asks for. It has to be made up for before
  a release.
- Windows needs the Microsoft Visual C++ runtime, which most computers have. The setup says so if it may be missing.
- A virus scanner may look twice at a program that downloads and starts another one. It only happens on request.
- To update Piper, change the pinned files. The app then deletes the old voice and offers the download
  again. Say so in `docs/next-release.md`, so that nobody notices only in the hall.
- CI downloads the voice on all three systems and lets it speak whenever the crate changes.
- The `piper` crate in `Cargo.lock` is an unrelated library for pipes (MIT or Apache-2.0).
