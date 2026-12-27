# 0011: A better voice as an optional download

Status: accepted, 2026-12-27.

## Context

Announcements use the operating system's voice. It is hard to understand in a loud hall, and on many Linux systems
the web view has no speech output at all. Player names must stay on the computer, and the hall has no reliable
internet, so an online voice is out. Turnier-TT is and stays MIT.

## Decision

The user can download [Supertonic 3](https://huggingface.co/supertone-oss-archive/supertonic-3) in the settings, with the man's
voice "M1".

- **It was chosen by ear and by measurement.** Ten calls with 40 first and last names were given to a speech
  recognition (Whisper "small"), once as they are and once with artificial reverberation and noise as loud as the
  voice. Understood in the noise: Piper's "Thorsten" 3 to 8, Kyutai's Pocket TTS 11, Supertonic's five tested voices
  26 to 38. The way Turnier-TT runs it: 36.
- **Only Rust runs it.** The `speech` crate computes the voice with [RTen](https://github.com/robertknight/rten), a
  runtime for ONNX models written in Rust (MIT or Apache-2.0). There is no Python, no other program and no C++
  library, so it works on every system Turnier-TT is built for.
- **Nothing of the voice is in the repository or the installer**, and we do not host it. The app downloads six files
  from Hugging Face, pinned by revision and SHA-256 in `speech/src/sources.rs`.
- **The model has a licence of its own**, OpenRAIL-M: free, also to pass on, but with rules for its use, which we must
  hand on to our users. The settings therefore link to it and say that downloading accepts it. One rule is that
  people can tell a machine is speaking. In the hall only the organiser can see to that, so the settings and the Handbuch
  ask for it.
- **It is loaded for each call.** That takes a fraction of the second a call needs; keeping it would hold 400 MB of
  memory all day.
- **If the voice is missing or fails, the system's voice speaks.** If there is none either, the app says so.

Rejected:

- [Piper](https://github.com/OHF-Voice/piper1-gpl) with "Thorsten": built first, then dropped, because the user
  understood half of it. It is also GPL-3.0 and needed a Python of its own.
- ONNX Runtime, which the makers' Rust example uses: a C++ library that has no current package for Intel Macs, needs
  macOS 14 and on Windows the Visual C++ runtime, and reports its use to Microsoft unless told not to.

## Consequences

- 400 MB to download and on disk, for those who want it, and about 400 MB of memory while it speaks.
- A call takes about a second on two cores of the developer's computer, less than the gong before it. On an old
  tournament laptop it still has to be measured.
- The recognition only stands in for ears in a real hall. The comparison over loudspeakers that issue #24 asks for is
  still to be done before a release.
- Supertone has archived the project, so there will be no improvements. We download from the archive its README names,
  `supertone-oss-archive`. If that disappears, the licence allows us to host a copy, with the licence next to it.
- The web view on Linux plays sound through GStreamer. The AppImage therefore brings its plugins
  (`bundleMediaFramework`), and on Debian and Ubuntu the web view asks for them. `release.yml` picks the few that play
  sound: Tauri would take all there are, and two of them, which draw video as text, bring libraries under the GPL.
- To change the voice, change the pinned files. The app then deletes the old one and offers the download again. Say so
  in `docs/next-release.md`, so that nobody notices only in the hall.
- CI downloads the voice on all three systems and lets it speak whenever the crate changes.
