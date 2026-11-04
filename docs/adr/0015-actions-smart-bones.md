# ADR 0015 — Actions and smart bones

- Status: Accepted
- Date: 2026-11-03

## Context

v0.12 brings Moho's smart bone system: short pose animations (actions) are driven by a bone's
angle (e.g. turning the dial raises the eyebrow). Acceptance criteria: an action must blend
correctly at different values; the action blend must not conflict with the channel system.

## Decision

1. **Action = a separate `Animation` in the document.** `KareDocument.actions[]`, each
   `{ id, name, duration, animation, driver }`. The channel structure is the same as the main
   animation; this way key, interpolation, and curve operations work unchanged on actions too.
   Switch channels are not used in an action.
2. **Driver: the bone's own angle.** `driver { boneId, from, to }`; as the angle goes from
   `from` to `to`, the action advances linearly from its frame 0 to its last frame, and stays
   at the end outside the range. The angle is read from the main channels, before actions and
   constraints are applied: actions do not drive each other and a bone is not affected by the
   action it drives; cycles cannot occur.
3. **Additive blend.** The action's effect is the difference of its channels' value at the
   selected frame from frame 0; the differences are added to the bones' own values (before
   constraints), to the points' animated positions (before the bone transform), and to the
   layer properties. The differences of multiple actions are summed. The action's frame 0 is
   the rest pose; its difference is zero.
4. **Own value and displayed value are separate.** `ResolvedBone.ownValues`,
   `ResolvedLayer.transform` / `ownOpacity`, and `ResolvedVectorLayer.pointOffsets` do not
   include the action differences; tools and panels write according to them. This way the
   action's contribution is not written to the main keys (no conflict with the channel
   system).
5. **Editing is done through a view.** `actionView(doc, id)` replaces the animation with the
   action's, the duration with the action's length, and empties the action list. While editing
   an action, the editor gives tools this view; the commands the tools produce are applied to
   the view, and `commitActionView` writes the result (channels to the action, the layer tree
   to the document) as a single undoable command. None of the existing tools and commands
   needs to know about actions.
6. **The action's frame 0 is locked.** The auto-key rule would write a value without a channel
   to the stored value at frame 0; that would change the rest pose. While editing an action,
   the editor does not apply changes at frame 0 and opens the action at its frame 1; the main
   animation's frame is saved.

## Consequences

- File format 6 (migration: `actions: []`).
- Since the player and export use `evaluate`, they show actions without extra code.
- When a bone is deleted, its channels in actions are removed, and the actions it drives are
  left without a driver.
- The UI gives the panels the document being edited with `createEditingStore`; the timeline
  and panels edit the action without separate code. The action list and dials work with the
  main document.
