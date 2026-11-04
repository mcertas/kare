# ADR 0004 — Layer tree and transforms

- Status: Accepted
- Date: 2026-10-30

## Context

v0.4 brings layer types (vector, group, image), nested groups, and layer transforms. In
v0.2–v0.3 there was an assumption that "document coordinates = world coordinates"; tools and
hit-testing relied on that assumption.

## Decision

1. **Layers form a tree.** `GroupLayer.children` holds the child layers; each array is in
   bottom-to-top drawing order. Tree operations are pure functions in `core/src/layers.ts`
   and leave unchanged branches as the same object.
2. **The transform is stored parametrically** (`x, y, rotation°, scaleX, scaleY, pivotX,
pivotY`), not as a matrix. This way each one can become a separate animation channel in
   v0.5. The matrix is computed in the order `T(x+pivot) · R · S · T(−pivot)`.
3. **`evaluate` flattens the tree** and gives each layer its world matrix, combined
   visibility, and combined opacity. The renderer draws only this list; groups remain in the
   list (for the transform tool) but are not drawn.
4. **Tools work in layer coordinates.** The editor converts the pointer event with the
   inverse world matrix of the active layer (`point`, `pixelSize`); `worldPoint` is also
   provided for tools that need world coordinates. The editor layer (overlay) is converted
   back to world space for drawing. This way the v0.2–v0.3 tools work unchanged on
   transformed layers.
5. **Editability comes from the tree:** a layer is editable if it and all of its parent
   groups are visible and unlocked.
6. **For handles of constant on-screen size**, every time the view is drawn the editor is
   told the world equivalent of one screen pixel (`setViewPixelSize`); the place where the
   handles are drawn and the place where they are clicked come from the same computation.

## Consequences

- Drawing, selection, handle editing, and painting work on a transformed layer without extra
  code.
- Group opacity is applied for now by multiplying it into the child layers (true group
  opacity requires drawing to an intermediate canvas); this is noted as a known limitation.
- Shear is not supported; the transform model was deliberately kept simple.
