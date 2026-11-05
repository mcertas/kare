# ADR 0027 — Action clips

- Status: Accepted
- Date: 2026-11-05

## Context

Actions (ADR 0015) were played only by a smart bone. Moho can also place an action on the
main timeline, as a linked reference or as a copy of its keys. The file format stays at 8
(ADR 0018).

## Decision

1. **Clips are document-level data**: `KareDocument.clips = [{ id, actionId, start, repeat,
speed }]`. A clip belongs to the main animation (hidden while an action is edited).
2. **A clip plays like a smart bone action.** `activeActions` adds one entry per clip whose
   range covers the frame, with the action frame `((frame − start) × speed) mod duration`
   (`clipFrame`; between repeats the last frame is used, then frame 0 again). The additive
   blend (difference to the action's frame 0) is the same as for smart bones, so bones, points,
   layer properties and warps work, clips and smart bones add up, and the renderer, player and
   exports need nothing new. Outside its range a clip has no effect.
3. **Insert copy** is a command, not data: `insertActionCopy` writes the action's keys (with
   their own values and interpolations) into the main channels at `start + r × duration`.
4. Deleting an action deletes its clips.

## Consequences

- kare 1.0–1.5 ignore clips.
- A clip's frame is fractional when its speed is not 100%; channels are evaluated between keys
  as usual.
