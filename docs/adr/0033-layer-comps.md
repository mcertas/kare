# ADR 0033 — Layer comps

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.9 (scene layout) adds layer comps: named sets of layers, used to switch between versions
of a scene and to export parts of it (background, characters) separately, as in other animation
programs. ADR 0018 allows only optional additions in 1.x.

## Decision

1. **A comp is a visibility snapshot:** `doc.comps?: { id, name, layers: Id[] }[]`, where
   `layers` are the layers visible when the comp was saved (or updated). Layers not in the list,
   including layers added later, are hidden in the comp; IDs of deleted layers are ignored. The
   comp lists what is in it, so a new layer does not silently appear in an older comp.
2. **Showing a comp is a normal command** (`applyComp`): it sets `visible` on every layer, one
   undo step. There is no "current comp" stored in the document; the UI marks the comp whose
   visibility matches the layers (`compMatches`).
3. **Exporting a comp does not touch the document:** `withComp(doc, compId)` is a pure function
   that returns the document with the comp's visibility; the exporter renders that copy and adds
   the comp's name to the file name. Project (.json) export always writes the document as it is.
4. Comps belong to the main document; the section is hidden while an action is being edited.

## Consequences

- kare 1.0–1.8 ignore `comps` and keep it when saving.
- A comp only stores visibility; opacity, order or other settings are not part of it.
