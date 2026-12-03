# ADR 0064 — Animated visibility of layers and bones

- Status: Accepted
- Date: 2026-12-03

## Context

Animators asked to hide a layer or a bone on some frames, as Moho 12 allows: a prop that
appears, a character who leaves, a hand swapped for another drawing. kare's layers had only a
stored `visible` flag, the same on every frame, and bones had only `hidden`, which hides the
bone on the canvas while editing.

## Decision

1. **One step channel per layer or bone:** `animation.visibility[<id>]`, values `"visible"` or
   `"hidden"`. Layer and bone ids share one id space, so one record holds both. Values are
   strings, like switch, bone-parent and layer-order channels, so they never blend; no new value
   type is added. The channel address is `{ kind: "visibility", id }`; keys are moved, copied
   and deleted by the generic key commands.
2. **The stored flag stays.** A layer is drawn only if `visible` is true and the channel says
   `"visible"` at the layer's own frame (layer time applies). The stored flag works as a switch
   for every frame.
3. **The eye button follows Moho:** on frame 0 of a layer without a channel it changes the
   stored flag; on other frames (or once a channel exists) it writes a key at that frame.
   Alt+click always changes the stored flag. If a stored-hidden layer gets a key, the hidden
   state moves into the channel (all existing values become hidden and a frame 0 key is
   `"hidden"`) and the stored flag turns on, so the other frames look the same.
4. **A hidden bone hides what it moves:** layers bound to it, and shapes whose points are all
   owned by it. A point's owner is its rigid binding, else the bone with its largest painted
   weight; flexi-bound points have no owner. "All points" (not "any") keeps an arm shape visible
   when only its hand bone is hidden. Bones have no stored flag, so a key is written on frame 0
   too; a channel left with only visible keys is removed.
5. **Optional field, no format bump.** Older 2.x versions ignore it, and the layer stays
   visible (stability rules in `docs/file-format.md`).

## Consequences

- `evaluate` hides layers through the resolved `visible` flag (renderers, export and onion skin
  already use it) and leaves hidden shapes out of `shapes`. Tools see the same scene.
- Visibility keys are not written while editing an action: actions animate values, not
  visibility.
- Delete, copy/paste, library and symbol conversion carry or remove the channels with their
  layers and bones.
