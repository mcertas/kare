# ADR 0032 — Phoneme lip sync

- Status: Accepted
- Date: 2026-11-05

## Context

kare could lip-sync a switch layer from markers or from loudness. Moho users expect the
Preston Blair mouth set and Papagayo / Rhubarb files. There is no speech recognition in the
browser that works offline, and adding one (a large model) is out of scope.

## Decision

1. **One mouth set:** Preston Blair (`AI, E, O, U, etc, FV, L, MBP, WQ, rest`), matched to switch
   children by name, case-insensitive, with a few aliases. A missing mouth falls back to a
   similar one (`MOUTH_FALLBACK`), and the UI lists what was missing.
2. **From text, without recognition:** English words become mouth shapes by spelling rules (no
   dictionary, so no new dependency); the audio's loudness (already used for loudness lip sync)
   gives the voiced frames, and the shapes are spread over them evenly in order, with `rest` in
   silences and a minimum hold against flicker. Without audio the shapes are spaced evenly.
   Close, not exact; keys can be fixed by hand.
3. **Files for accuracy:** `parseLipSyncFile` reads Moho switch files (`MohoSwitch1`, 1-based
   frames, as exported by Papagayo), Rhubarb TSV (seconds) and Rhubarb JSON (`mouthCues`), and
   maps Rhubarb's letters to Preston Blair.
4. All ways write step keys through `keySwitchFromCues`, replacing keys only between the first
   and last cue. Everything is in `core` and pure; the app only reads the file and the audio.

## Consequences

- No file format change.
- Text lip sync is English-only and approximate.
