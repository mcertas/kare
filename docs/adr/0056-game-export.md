# ADR 0056 — Sprite sheets, clips and events for games

- Status: Accepted
- Date: 2026-11-25

## Context

People make game characters with kare and need them in an engine. Engines read frames from a
sprite sheet (one image with every frame) plus a description: where each frame is, how long it
lasts, which frames form an animation, and when to fire events such as footsteps. Several
description formats exist; Aseprite's JSON is the one most engine importers read (Phaser loads
it directly, Godot, Unity and Defold have importers). Spine-style skeletal export would need a
runtime per engine and is out of scope.

## Decision

1. **Clips and events live on markers.** A marker gets an optional `game`, either a clip
   (`kind: "clip"` with `loop` and an optional `next`) or an event (`kind: "event"`). A clip runs from its marker to the frame before the next
   clip marker (the last one to the end); its name is the label (unnamed clips are numbered,
   duplicates get `-2`). `next` is the clip a game plays when this one ends (a transition graph:
   jump → idle). An event's name is the label and its data the note. Core's `gameClips` and
   `gameEvents` read them; the format stays 9.
2. **Sprite sheet export.** A new export format renders the frames (range, skin and comp
   options apply) into one grid page with 2 px padding, as square as possible, at most
   8192 × 8192 px, transparent by default, and writes a .zip with the PNG and a JSON in
   Aseprite's "array" layout: `frames[]` with `frame`, `sourceSize` and `duration` (ms), and
   `meta.frameTags` for the clips (`repeat: "1"` for clips that don't loop). kare-only data
   (`fps`, clips with `loop` and `next`, `events`) goes under `meta.kare`, which other readers
   ignore. Frame numbers count from the first frame on the sheet.
3. **No trimming or packing yet.** Every frame has the full document size; this keeps the JSON
   trivial and the frames aligned. A trimmed, packed atlas can come later without changing the
   clip and event model.

## Consequences

- Markers keep their old uses (timing notes, lip sync) unless given a game role; the timeline
  shows the role with ▶ (clip), ↻ (looping clip) and ⚡ (event).
- Very long animations at full size do not fit one page; the dialog's error asks for a smaller
  size or a frame range rather than writing several pages.
