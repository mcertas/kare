# ADR 0006 — Files, validation, and export

- Status: Accepted
- Date: 2026-10-30

## Context

With v0.6, projects are saved to and opened from files and exported as images/video
(Alpha 1). Saved files must be openable in newer versions later; corrupt or incomplete files
must not crash the application.

## Decision

1. **A separate, DOM-free `io` package.** File formats (reading, writing, validation,
   migration) are tested in Node. File picking, downloading, and export (canvas, WebCodecs)
   live in the UI (`app`).
2. **Two formats:** `.kare` (zip: `project.json` + images under `assets/`; images are not
   recompressed) and plain `.json` (images embedded as data URLs). When opening, the content
   is checked, not the extension (zip signature "PK").
3. **Opening order: JSON → migration → resolving assets → schema validation.** The schema is
   defined with `zod`; since objects are `looseObject`, unknown fields are preserved (fields
   added by a newer version are not lost when saving in an older version). Rules the schema
   cannot capture (uniqueness of IDs, keys being sorted) are checked separately. The error
   message gives the path of the broken field (`layers[0].opacity: ...`).
4. **`formatVersion` is independent of the application version.** `MIGRATIONS[n]` is the
   migration from n to n+1; a file saved with a newer format is rejected with an
   understandable error.
5. **Opening a file cannot be undone;** `DocumentStore.reset` clears the history.
6. **Video export is done frame by frame with WebCodecs**, and the timestamp is computed from
   the frame number (`frame × 1 000 000 / FPS` µs). This was chosen over real-time recording
   (MediaRecorder): no frames are dropped and the number of frames in the video exactly
   matches the editor. `mp4-muxer` / `webm-muxer` are used for the container.
7. **The renderer's `output` mode** produces the same drawing in export and in the player;
   its only difference from the editor is the absence of the workspace, the paper shadow, and
   the editor layer.
8. **PNG encoding with our own code** (zlib via `fflate`); the browser's `convertToBlob`
   took hundreds of milliseconds per frame in some environments.

## Consequences

- Format changes now require a migration function and a test (CLAUDE.md rule).
- In browsers without WebCodecs the video options appear disabled; GIF and PNG work
  everywhere.
- The player is a separate page (`player.html`) and does not contain editor code; embedding
  it requires only core + render + io.
