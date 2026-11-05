# ADR 0028 — Pose library and content library

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.6 adds Moho's pose library (named bone poses) and a content library (reusable
characters and props across projects). The file format stays at 8 (ADR 0018).

## Decision

1. **Poses live on the bone layer**: `BoneLayer.poses = [{ id, name, bones: { boneId: values }
}]`, saved from the bones' own values (`ownValues`, before actions and constraints).
   `applyPose` writes, through the normal `setBoneValues` auto-key rule, only the values that
   differ on that frame, as one undo step. Copying a bone layer moves poses to the new bone
   ids.
2. **A library item is a one-layer document.** `packageLayer` builds a `KareDocument` with the
   layer, its channels, the brushes and textures its shapes use, and the actions that touch it
   (channels cut to the layer; the smart bone is kept only if it is inside). Because it is an
   ordinary document, it is validated with the same schema and stored with the same `.kare`
   zip writer (`.karelib` on disk, assets included); old items are migrated like projects.
3. **Inserting** reuses paste: `insertPackage` pastes the layer with new ids (`pasteLayer` now
   returns its id maps and can keep the name), moves the actions' channels and smart bones to
   the new ids, and adds missing brushes and textures by id — one undo step.
4. **Storage is per browser**, in its own IndexedDB database (`kare-library`), separate from
   autosave, with a 160 px PNG preview of frame 0 rendered by the normal renderer.

## Consequences

- kare 1.0–1.5 ignore poses. A `.karelib` file opens in any kare version that reads its
  format as a project with one layer.
- The library does not sync between browsers or computers; export and import move it.
