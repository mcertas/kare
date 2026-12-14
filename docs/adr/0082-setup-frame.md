# ADR 0082 — Frame 0 is the setup frame; the animation runs from frame 1

- Status: Accepted
- Date: 2026-12-11
- Changes: the frame range of kare 1.x–2.26 (frames 0 to `duration − 1` played and exported)

## Context

Since 1.x frame 0 has been the bones' setup pose, as in Moho, but playback, looping and every export
still included it. In a rigged animation this showed the setup pose once per loop and as the first
frame of every video, GIF, sprite sheet and web page. The owner noticed it while playing an
animation. In Moho frame 0 is shown in the timeline but kept out of playback and the render range
(1 to the end frame by default; it can be included on purpose).

## Decision

1. **Frames 0 to `meta.duration`**; `duration` is the last frame (Moho's end frame). Frame 0 is the
   setup frame; frames 1 to `duration` are the animation. The number of played frames, and so the
   length in seconds, equals `duration`. The core helpers are in `frames.ts` (`SETUP_FRAME`,
   `FIRST_FRAME`, `lastFrame`, `playedFrameCount`, `clampFrame`).
2. **Playback** starts on frame 1 (from frame 0 or the last frame) and loops back to frame 1. The
   editor can still go to frame 0 (Home), for rigging.
3. **Export** of every format exports frames 1 to `duration` by default; a frame range may start at
   0 to include the setup frame. The scene chain (player, "All scenes") leaves out every scene's
   setup frame; scene audio is shifted to match.
4. **Symbols** follow the same rule: their frames 1 to `duration` loop; frame 0 shows on frame 0.
5. **New content starts on frame 1**: new audio tracks, and image sequences and videos imported on
   frame 0. Loops that run over every frame (baking physics and constraints, the exposure sheet)
   cover 0 to `duration`; the motion path shows 1 to `duration`.
6. **The timeline shows frame 0 darker**, with a hint on the ruler, and the frame readout says
   "setup" there.

## Consequences

- The file format is unchanged (format 10); only the meaning of `duration` changed. Old files play
  one frame longer, holding their last key; the examples were adjusted so their loops are seamless.
- Keys on frame 0 keep working as starting values, as in Moho.
