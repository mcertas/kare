# ADR 0047 — Rigging PSD characters with layer tags

- Status: Accepted
- Date: 2026-11-23

## Context

PSD import (ADR 0039) brings a painted character in as pictures and groups, but the rig
(bones, bindings, switch layers) has to be built by hand afterwards. Spine shows a faster
workflow: tags written in Photoshop layer names describe the rig, and the importer builds it.
kare 2.3 adopts the idea with its own small set of tags that map onto kare's existing layer
types and bindings. No code or tag syntax table is copied; the tags are named after kare's
own concepts.

## Decision

1. **Tags are `[name]` in layer and group names**, case-insensitive, anywhere in the name;
   they are removed from the imported names. Unknown tags are reported and ignored.
   Supported: `[bone]`, `[origin]`, `[flex]`, `[switch]`, `[merge]`, `[mask]`, `[ignore]`.
2. **`[bone]` builds a skeleton.** If any bone is made, the import root is a bone layer
   (named after the file) instead of a group. Each `[bone]` item gets a bone whose parent is
   the nearest `[bone]` above it, so nested groups make a chain. Bones are placed in the
   setup pose in PSD canvas coordinates (the bone layer's own coordinates; the root is then
   fitted to the page like before):
   - with an `[origin]` layer directly inside the group, the bone starts at its center and
     points to the middle of the group's own drawing (child `[bone]` groups excluded), with
     twice that distance as its length (shoulder → elbow);
   - without one, it starts in the middle of the drawing and runs along its longer side, half
     as long. The user fixes places on frame 0, where moving bones keeps bound pictures still
     (Moho's setup pose).
3. **Binding.** Every picture is bound to the nearest `[bone]` above it (rigidly, as a whole
   layer); with `[flex]` on it or a group above it, it is flexi-bound to all bones instead
   (ADR 0046). Pictures with no bone above stay unbound.
4. **Other tags map to existing layers:** `[switch]` → switch layer, `[mask]` → group masked
   by its bottom layer (shown), `[merge]` → one image composited in the importer (source-over
   with opacities; blend modes inside are merged as Normal, with a warning), `[ignore]` and
   `[origin]` → not imported.
5. **Two steps and a window.** The file is read once (`readPsdFile`) and built with options
   (`buildPsdImport`), so the Import PSD window can show a summary (pictures, bones, bending
   pictures, switch layers, masks, merged groups, ignored and hidden) and update it at once
   when **Skip hidden layers** changes. Nothing changes in the document until **Import**; the
   import stays one undo step.
6. **No format change.** The result uses only existing layer types and bindings.

## Consequences

- A character prepared in Photoshop (or any program that saves PSD) arrives rigged.
- Bone placement without `[origin]` is a guess; the guide recommends `[origin]` dots on joints.
- Re-importing an updated PSD while keeping the rig is the next step (2.3, part 3).
