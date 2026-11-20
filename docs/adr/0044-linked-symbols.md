# ADR 0044 — Linked symbols

- Status: Accepted
- Date: 2026-11-20

## Context

Animators reuse parts: the same character several times in a scene, a wheel on every car, a
flickering light. Copy and paste duplicates the layers, so a later change has to be made in
every copy. A linked symbol is edited once and every instance follows. Symbol instances are a
new layer type, which format 8 readers can't ignore, so they belong in format 9 (ADR 0018).

## Decision

1. **A symbol is a small document inside the document**: `symbols: [{ id, name, layers,
animation, duration }]`. Its layers keep IDs that are unique across the whole document, so
   points, bones and shapes are addressed the same way as everywhere else; its channels live in
   its own `animation`, with the same structure as the document's.
2. **`SymbolLayer` (`type: "symbol"`) is an instance**: `symbolId` and an optional `loop`.
   Everything a layer has (transform, opacity, effects, blend, layer time, parallax, binding to
   a bone as a whole) applies to the whole symbol. The symbol's frame is the instance's own frame
   wrapped to the symbol's duration (or held on its last frame with `loop: false`).
3. **Evaluation resolves an instance as a group** (with `symbolId`) and the symbol's layers as
   its children, evaluated in the symbol's view of the document at the symbol's frame. The
   resolved IDs of the content are prefixed with the instance ID (`<instance>/<layer>`), because
   several instances show the same layers; the renderer, masks, effects and exports need no
   changes. Content gets the instance's parallax.
4. **Edit Symbol reuses the view mechanism of action editing.** `symbolDocument` gives the
   symbol as a document (its layers, channels and duration; shared brushes, textures and
   symbols; no actions, audio, markers, clips, comps or camera). While `EditorState.symbolId` is
   set, the editor, panels and timeline work on that view, and every command is applied to it
   and written back with `commitSymbolView` as one undo step. Entering remembers the main frame
   and active layer; Done restores them.
5. **Convert to symbol** moves the active layer and its channels into a new symbol (length =
   the document's duration) and puts an instance with its pivot in the middle of the content in
   the same place, so nothing moves. It is refused for layers inside bone, switch or warp layers
   and for layers containing symbols; the app warns when actions or bone bindings would stop
   working.
6. **Library items take their symbols along**, and inserting one adds the symbols the document
   doesn't have yet (by ID), so instances stay linked within a project.

## Consequences

- Symbols can't contain symbols yet (instances inside a symbol draw nothing), and actions
  (smart bones) are not applied inside symbols.
- Copying an instance makes another linked instance; there is no "detach" yet.
- Tools address the active layer by its document ID; the prefixed IDs of instance content are
  for drawing only, so instance content is edited only through Edit Symbol.
