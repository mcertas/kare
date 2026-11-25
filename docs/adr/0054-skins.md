# ADR 0054 — Skins

- Status: Accepted
- Date: 2026-11-25

## Context

The same rig often needs several sets of drawings: another outfit, a hat or none, a front and a
back head. In kare each part that changes already lives in a switch layer, but keying every
switch for every variant is tedious and mixes "which costume" with "what happens over time".
Spine solves this with skins (a named set of attachments per slot). Moho has no direct
equivalent; switch layers there are keyed or driven by bones.

## Decision

1. **Data.** A group or bone layer (the character) gets optional `skins`, each
   `{ id, name, choices }`, where `choices` maps a switch layer id inside it to the child it shows, and an
   optional `activeSkin`. The file format stays 9; older versions ignore the fields and show the
   switches as keyed.
2. **Evaluation.** While resolving the scene, each layer passes the worn skin's choices down
   (`withSkinChoices`); an inner character's skin wins over an outer one's. A switch listed by
   the worn skin shows that child, before its bone driver, bone set and keys. A choice whose
   child is gone is ignored. `switchChildAt` and `skinOwnerFor` answer the same question for the
   panels.
3. **Editing, not a new mode.** **New skin** remembers the drawings the switches show now (the
   first skin takes every switch inside, later skins the switches the skins already control).
   While a skin is worn, picking a drawing in a switch it controls edits the skin instead of
   keying the switch. **Remove from skins** and **Add to skins** set which switches the skins
   control, so a lip-synced mouth can keep its keys.
4. **Not animated.** The worn skin is the same for the whole animation, like skins chosen at
   runtime in a game. Changing costume mid-shot stays a job for switch keys.
5. **Ids.** Copy/paste remaps the switch and child ids in the choices (skin ids stay, so the
   worn skin survives); wrapping a child in a warp layer or converting it to a symbol puts the
   new layer in its place.
6. **Export.** The Export dialog renders the document with another skin worn
   (`withActiveSkin`) and can queue each skin as a file. The game export (v2.14) will read the
   same structure.

## Consequences

- Skins only choose among switch children; they do not swap images inside a layer or change
  colors. That keeps one mechanism (switch layers) for "which drawing".
