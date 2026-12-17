# File format

The file format version (`formatVersion`) is an integer independent of the application
version. Every time it is bumped, this document is updated and a migration function and its
test are added.

## Version history

| formatVersion | App   | Change                                                                            |
| ------------- | ----- | --------------------------------------------------------------------------------- |
| 1             | v0.6  | First stable format.                                                              |
| 2             | v0.8  | Bone layer (`type: "bone"`), bone channels and binding to bones.                  |
| 3             | v0.9  | Switch layer, `animation.switches`, audio tracks (`audio`), markers (`markers`).  |
| 4             | v0.10 | Optional interpolation settings on keys (`params`); new interpolation types.      |
| 5             | v0.11 | Bone area of influence (`strength`), flexi-binding, weights and bone constraints. |
| 6             | v0.12 | Actions (`actions`): pose animations driven by a bone's angle.                    |
| 7             | v0.13 | Brush strokes (`style.brush`) and imported brushes (`brushes`).                   |
| 8             | v0.14 | Warp layer (`type: "warp"`): a mesh that bends its child layers (Smart Warp).     |
| 9             | v2.0  | Raster layer, linked symbols (`symbols`, `type: "symbol"`), scenes (`scenes`).    |
| 10            | v2.24 | Particle layer (`type: "particles"`): rain, snow, dust, sparks.                   |

Migration 1 → 2: an empty `bones: {}` is added to the `animation` object; nothing else changes.
Migration 2 → 3: an empty `switches: {}` is added to the `animation` object, and empty
`audio: []` and `markers: []` to the document; nothing else changes.
Migration 3 → 4: the structure does not change (the new field is optional); only the version
is bumped.
Migration 4 → 5: every bone gets `strength: length × 0.5` (bones that already have the field
are left alone). Old files have no flexi-bindings, so the appearance does not change.
Migration 5 → 6: an empty `actions: []` is added to the document.
Migration 6 → 7: an empty `brushes: []` is added to the document; existing strokes stay plain.
Migration 7 → 8: the structure does not change (the new layer type does not exist in old
files); only the version is bumped.
Migration 8 → 9: the structure does not change (raster layers do not exist in old files); only
the version is bumped. Format 9 is the first format that kare 1.x cannot open.
Migration 9 → 10: the structure does not change (particle layers do not exist in old files);
only the version is bumped. kare 2.23 and older cannot open format 10.

## Release channels (kare 2.26)

kare has two release channels ([ADR 0070](adr/0070-release-channels.md)): **stable** (tags like
`v2.26.0`) and **beta** (tags like `v2.26.0-1`, published as GitHub pre-releases).

- **Stable** releases follow the rules below: a file format change bumps `formatVersion`, ships
  with its migration and sample file, and is listed under [Version history](#version-history).
- **Betas** may already write the next `formatVersion`. A file saved with a beta opens in that
  beta, in later betas and in the stable release that follows, but older stable releases refuse
  it with "This file was saved with a newer version of kare". A format introduced in a beta does
  not change again before its stable release, so files saved with a beta keep opening.

## Stability (kare 1.0)

Format 8 is the kare 1.0 file format and stays the same for the whole 1.x series
([ADR 0018](adr/0018-format-freeze.md)):

- 1.x releases may only add **optional** fields whose default keeps the old behavior. Older
  1.x versions ignore and keep such fields, so a file saved by a newer 1.x still opens and
  round-trips in an older one.
- Anything an older version cannot ignore (a new layer type, a new required field, a changed
  meaning) bumps `formatVersion` and ships only in 2.0. Older versions refuse such a file
  with "This file was saved with a newer version of kare".
- The migration chain from format 1 is never shortened. `packages/io/test/fixtures/` holds a
  real sample file from each format version (written by that release); the tests open, render
  and re-save all of them.

## formatVersion 10

Format 10 (kare 2.24) adds the particle layer ([ADR 0066](adr/0066-particle-layer.md)) to
format 9:

- `{ "type": "particles", ...layer fields, "particles": { ... } }`. `particles` holds
  `emitter` (`{ "x", "y", "width" ≥ 0, "height" ≥ 0 }`, layer coordinates; particles are born
  at random points in it), `rate` (particles per second, ≥ 0), `life` (seconds, > 0; each
  particle lives 70–100 % of it), `speed` (units per second) and `speedVariance` (0–1),
  `direction` (degrees, 0 right, 90 down) and `spread` (0–360), `gravity` (units per second²,
  positive down), `wobble` (side-to-side sway in units), `size`, `sizeEnd` (≥ 0) and
  `sizeVariance` (0–1), `color` and `colorEnd` (`#rrggbb`, blended over the life),
  `opacity` (0–1), `fade` (boolean), `shape` (`"dot"`, `"streak"` or `"square"`), `seed`
  (integer) and `preroll` (boolean: the effect has already been running for one life on frame 0).
- The simulation is stateless: the particles alive at a time are computed from their birth times
  (`k / rate`) and random numbers derived from `seed` and `k`, at the layer's own time (layer
  time applies). The layer's transform, opacity, visibility keys and effects apply as usual.
- The rate can be animated (kare 2.24, still format 10) with the layer channel `rate` in
  `animation.layers`; with a channel, `particles.rate` is only the value used without one.
  Particle `k` is then born when the running total of births (the rate read on every frame,
  averaged between two frames, starting from ½) reaches `k`; before frame 0, with `preroll`,
  the rate of frame 0 applies. Older versions ignore the channel and use the stored rate.
- Optional `sprite` (kare 2.25, still format 10): `{ "layerId", "align": "spin" | "heading" }`.
  Each particle then draws that vector layer's shapes (as they are on the frame), their bounding
  box centered on the particle, its longer side scaled to the particle's size and turned by its
  angle; `spin` gives the random turning of squares, `heading` the direction of motion. If the
  layer is missing or empty, `shape` is used. Older versions ignore it and draw `shape`.
- Optional `emitterShape` (kare 2.24, still format 10): `{ "paths": [{ "points": [{ "x", "y" }…],
"closed" }…], "mode": "area" | "outline" }`, shapes flattened to polygons in the layer's
  coordinates. With it, particles are born inside the closed paths (even-odd, `area`) or on the
  paths (`outline`; also when no path is closed) instead of in `emitter`, which then holds the
  paths' bounding box. Older versions ignore it and use that box. Its optional `source` (kare
  2.25) is `{ "layerId", "shapeIds": [...] }`: when that vector layer and at least one of the
  shapes exist, the paths are rebuilt on every frame from the shapes as they are on that frame,
  mapped from the source layer's stored transform to the particle layer's; otherwise `paths`
  is used.
- Optional brush `grain` (kare 2.26, still format 10) in brush settings (a shape's
  `style.brush.settings` and a brush's `defaults`): `{ "textureId", "mode": "paper" | "stamp",
"scale" > 0, "depth" 0–1, "invert", "brightness"? -1–1, "contrast"? -1–3 }`. `textureId` is a built-in grain (`builtin:paper`,
  `builtin:canvas`, `builtin:noise`, `builtin:rough`) or the id of one of the document's
  `textures`. The stroke's stamps are masked by the texture: its light parts (transparent counts
  as light) remove `depth` of the paint, reversed with `invert`. In `paper` mode the texture is
  tiled in layer coordinates, one texture pixel being `scale` units; in `stamp` mode every stamp
  carries it, one tile being `scale` times the brush image's longer side. The optional
  `brightness` and `contrast` (0 when missing) change each texture pixel's lightness `v`
  (after `invert`) to `(v − 0.5) × (1 + contrast) + 0.5 + brightness`, clamped to 0–1. Older
  versions ignore it and draw the stroke without grain.
- Optional brush `dual` (kare 2.26, still format 10) in brush settings: `{ "brushId", "mode":
"intersect" | "subtract", "size" > 0, "spacing" > 0, "scatter" ≥ 0, "angleJitter" ≥ 0,
"sizeJitter" 0–1 }`. A second tip (a built-in brush or one of the document's `brushes`) is
  stamped along the same stroke with diameter `size` × the stroke width, `spacing` in % of that
  diameter, and the jitter and scatter as in brush settings (its random numbers come from the
  shape's seed plus `~dual`). Its stamps' shape (dark, opaque parts) masks the stroke: `intersect`
  keeps paint only where the second tip stamps, `subtract` removes it there. Older versions
  ignore it and draw with the main tip only.
- Optional document `palette` (kare 2.26, still format 10): `{ "swatches": [{ "id", "name" }…],
"sets": [{ "id", "name", "colors": { swatchId: "#rrggbb" } }…] (at least one), "active" }`.
  A shape style may link its fill and stroke to a swatch with optional `fillSwatch` and
  `strokeSwatch`. The shape's `fill`/`stroke` always holds the swatch's color in the active set,
  so older versions (which ignore the palette and the links) show the same colors; kare updates
  those copies when a swatch color or the active set changes. A link to a missing swatch is
  ignored.
- Optional brush `wet` (kare 2.26, still format 10) in brush settings: `{ "mix" 0–1,
"dilution" 0–1, "charge" ≥ 0 }`. Used only when Paint Brush paints a raster layer (the stroke
  is baked into pixels); vector strokes ignore it. Each stamp averages the pixels under it as
  they were before the stroke and mixes them into the brush's paint (`mix` per stamp at 25 %
  spacing, adjusted for other spacings); the stamp's opacity is multiplied by `1 − dilution`
  and, with `charge` > 0, fades to nothing over `charge` × the brush size of travel. Older
  versions ignore it.
- Optional document `perspective` (kare 2.26, still format 10), also in a scene's `content`:
  `{ "kind": 1 | 2 | 3, "vanishing": [{ "x", "y" }, { "x", "y" }, { "x", "y" }] }`. The scene's
  perspective guide for the editor ([ADR 0077](adr/0077-perspective-guide.md)): `kind` vanishing
  points are used (the first one, two or all three), in world coordinates; the others are kept for
  when the kind changes. The horizon is the horizontal line through the first point (kind 1) or
  the line through the first two. It is never drawn in exports or the player; older versions
  ignore it.

## formatVersion 9

Format 9 (kare 2.0) adds the raster layer ([ADR 0043](adr/0043-raster-layer.md)), linked
symbols ([ADR 0044](adr/0044-linked-symbols.md)) and scenes ([ADR 0045](adr/0045-scenes.md))
to format 8.

Bones were added to the format finalized in v0.6 in v0.8, the switch layer and audio in v0.9,
key interpolation settings in v0.10, flexi-binding and bone constraints in v0.11, actions in
v0.12, brushes in v0.13, and the warp layer in v0.14. The type definition is in
`packages/core/src/document.ts` (`KareDocument`), the validation schema in
`packages/io/src/schema.ts`. Changes follow the stability rules above; a breaking change bumps `formatVersion` and adds a
migration to `packages/io/src/migrate.ts`.

### File types

- **`.kare`** — a zip archive: `project.json` (the JSON below) and an `assets/` folder. The
  `src` field of image layers is a path such as `assets/<layerId>.png` in the package, and
  each non-empty raster drawing is `assets/<layerId>-<drawingId>.png`; they are converted to
  the file's contents when opened.
- **`.json`** — the same JSON in a single file; images are data URLs in `src`.

Every `src` (images, raster drawings, audio, brushes, textures) must be embedded: a `data:` URL,
a package path that turns into one, or `""` for an empty raster drawing. Since kare 2.21.1 a
file with any other `src` (a web address such as `https://…`, a `file:` or `blob:` URL, a bare
file name) is rejected when opened, so opening a file never loads anything from outside it.
kare never wrote such links, so files made with kare are not affected; `formatVersion` stays
the same.

### Validation rules

- All fields in the schema are required and must have the stated type; unknown fields are
  preserved.
- Layer, shape, contour, point (including warp mesh points) and bone IDs are unique across the
  document.
- A warp mesh has `(cols + 1) × (rows + 1)` points.
- A bone's `parentId` must be a bone in the same bone layer (or `null`); the bone tree cannot
  contain a cycle.
- The keys of a channel are in ascending frame order and unique.
- If `formatVersion` is greater than the one this version supports, the file is not opened.

```json
{
  "formatVersion": 8,
  "id": "doc_x8k2m1q9z0ab",
  "meta": { "name": "Untitled", "fps": 24, "width": 1920, "height": 1080, "duration": 240 },
  "animation": {
    "layers": {
      "lyr_3fj9a0c1b2de": {
        "x": {
          "keys": [
            { "frame": 0, "value": 0, "interpolation": "ease" },
            { "frame": 24, "value": 600, "interpolation": "linear" }
          ]
        }
      }
    },
    "points": {},
    "switches": {},
    "bones": {}
  },
  "layers": [
    {
      "id": "lyr_3fj9a0c1b2de",
      "type": "vector",
      "name": "Layer 1",
      "visible": true,
      "locked": false,
      "opacity": 1,
      "transform": {
        "x": 0,
        "y": 0,
        "rotation": 0,
        "scaleX": 1,
        "scaleY": 1,
        "pivotX": 960,
        "pivotY": 540
      },
      "shapes": [
        {
          "id": "shp_q1w2e3r4t5y6",
          "style": {
            "fill": "#ffc83d",
            "stroke": "#16171b",
            "strokeWidth": 4,
            "fillRule": "evenodd"
          },
          "contours": [
            {
              "id": "ctr_a1",
              "closed": true,
              "points": [
                {
                  "id": "pt_a1",
                  "x": 0,
                  "y": 0,
                  "mode": "corner",
                  "handleIn": { "x": 0, "y": 0 },
                  "handleOut": { "x": 0, "y": 0 }
                },
                {
                  "id": "pt_a2",
                  "x": 100,
                  "y": 0,
                  "mode": "smooth",
                  "handleIn": { "x": -20, "y": -30 },
                  "handleOut": { "x": 40, "y": 60 }
                },
                {
                  "id": "pt_a3",
                  "x": 50,
                  "y": 80,
                  "mode": "auto",
                  "handleIn": { "x": 0, "y": 0 },
                  "handleOut": { "x": 0, "y": 0 }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

- `meta.duration` is the **last frame** of the animation (Moho's end frame). Frames run from 0 to
  `duration`; frame 0 is the setup frame, and frames 1 to `duration` play and are exported
  (kare 2.27+, format unchanged). Before 2.27 kare played and exported frames 0 to
  `duration − 1`; such files open unchanged and play one frame longer, holding their last key.
  A new audio track starts on frame 1.
- `animation` (at the top level of the document):
  `{ "layers": { "<layerId>": { "x": Channel, "rotation": Channel, ... } }, "points": { "<pointId>": Channel }, "bones": { ... } }`.
  Channel: `{ "keys": [{ "frame": 0, "value": 0, "interpolation": "linear" }, ...] }` — keys
  are sorted by frame and unique. Layer properties: `x`, `y`, `rotation`, `scaleX`, `scaleY`,
  `opacity` (numbers). A point channel's value is `{ "x": .., "y": .. }`. Interpolation types:
  `linear`, `ease`, `ease-in`, `ease-out`, `step`, `bezier`, `bounce`, `elastic`, `back`; an
  unknown type is treated as linear. The optional `params` on a key (an array of numbers) are
  the settings for the transition from that key to the next; if absent, the type's defaults
  are used: for `bezier`, like CSS `cubic-bezier`, `[x1, y1, x2, y2]` (default
  `[0.42, 0, 0.58, 1]`); for `elastic`, `[amplitude, period]` (`[1, 0.3]`); for `back`,
  `[overshoot]` (`[1.70158]`). A property that has a channel takes its value from the channel;
  the value stored on the layer/point is ignored.
- `layers`: drawing order, bottom to top. `shapes`: bottom to top within the same layer.
- Every layer has an `opacity` (0–1) and a `transform`:
  `{ "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1, "pivotX": 960, "pivotY": 540 }`.
  `rotation` is in degrees; the pivot is in the layer's own coordinates. Order of
  transformation: scale around the pivot, rotation around the pivot, then translation by
  (x, y).
- Layer types: `vector` (`shapes`), `group` (`children`: child layers, bottom to top),
  `image` (`src`: data URL, `width`, `height`; the image covers the area (0,0)–(width,height)
  in layer coordinates), `bone` (`bones`: the skeleton, `children`: child layers, like a
  group), `switch`, `warp`, `raster` and `symbol` (below).
- Warp layer: `{ "type": "warp", "children": [...], "mesh": { "x", "y", "width",
"height", "cols", "rows", "points": [{ "id", "x", "y" }, ...] } }`. Child layers are moved
  like a group and bent by the mesh. The rest mesh divides the rectangle `x, y, width, height`
  (in the warp layer's coordinates) into `cols × rows` (1–32) equal cells; `points` are the
  stored positions of the corners, row by row (left to right, top to bottom). Mesh points are
  animated like shape points, with `animation.points` channels and with actions. Every point
  in a child vector layer, after the bone transform, is moved by the Catmull-Rom bicubic
  interpolation of the corners' displacement from rest (corners outside the mesh are extended
  linearly from the edge; a point outside the mesh takes the displacement of the nearest
  edge). Handles rotate with the derivative of the warp at that point. With nested warp
  layers, the inner one is applied first. Image layers are warped too: the image's area is
  divided into a mesh of 24 cells along the long edge, its corners are moved by the same warp,
  and each cell is drawn as two triangles.
- Optional `net` on a warp layer's `mesh` (kare 2.28, still format 10,
  [ADR 0089](adr/0089-drawn-warp-mesh.md)): `{ "points": [{ "id", "x", "y", "restX", "restY" }, ...],
"edges": [["<pointId>", "<pointId>"], ...] }`. When present it replaces the grid: `restX, restY` is where
  the point was drawn, `x, y` its stored position, animated with `animation.points` like grid points.
  The rest points are triangulated so that every edge is a side of a triangle, and each triangle is moved
  linearly. A point outside the triangles is moved by the outer sides (by the edges if there are no
  triangles): each side maps its surroundings with a stretch along the side and a turn, weighted by
  1 / distance⁴. Images are divided into 40 cells along the long edge. Older versions ignore `net` and
  show the layer with its (unmoved) grid.
- Raster layer (format 9): `{ "type": "raster", "width", "height", "drawings": [{ "id",
"src" }, ...], "current": "<drawingId>" | null }`. `width` and `height` are whole pixels
  (1–8192); each drawing is a PNG data URL (`""` = empty) that covers (0,0)–(width,height) in
  layer coordinates, like an image layer (warps bend it the same way). On each frame one
  drawing is shown: the value (a drawing ID) of the `animation.switches[<layerId>]` channel on
  that frame if there is one, otherwise `current`, and if that is missing too, the first
  drawing. Like a switch channel, keys are not interpolated (`"step"`). Drawing IDs only need
  to be unique within their layer.
- Symbols (format 9, optional): `"symbols": [{ "id", "name", "layers": [...], "animation",
"duration" }]` on the document. A symbol is a small timeline of its own: `layers` is a layer
  tree like the document's, `animation` holds the channels of those layers (same structure as
  the document's), and `duration` is its last frame (≥ 1; frames 1 to `duration` loop, frame 0
  is its setup frame, kare 2.27+). IDs inside symbols are unique
  across the whole document. Since 2.4 a symbol may contain symbol layers (nested symbols,
  format unchanged; 2.0–2.3 draw them empty); a symbol must not contain itself, directly or
  through other symbols, and readers draw at most 8 levels.
- Symbol layer (format 9): `{ "type": "symbol", "symbolId", "loop"?: boolean }`, an instance of
  the symbol `symbolId`. Its own transform, opacity, effects and layer time apply to the whole
  symbol; the symbol's frame is the instance's frame (after layer time) wrapped to the symbol's
  frames 1 to `duration`, or with `loop: false` held on the last frame; on frame 0 and before
  it, the symbol shows its frame 0. A missing symbol draws nothing.
- Scenes (format 9, optional): `"scenes": [{ "id", "name", "content"? }]`, in playing order.
  The document's own `layers`, `animation`, `audio`, `markers`, `actions`, `clips`,
  `comps`, `camera` and `meta.duration` are the **active** scene; its entry in the list has no
  `content`. Every other entry has `content: { "duration", "layers", "animation", "audio",
"markers", "actions", "clips"?, "comps"?, "camera"? }` with the same structures. Exactly one
  entry has no content. IDs are unique across all scenes. Page size, frame rate, brushes,
  textures and symbols are shared by all scenes. Without the field the project has one scene.
  In a `.kare` package, images and sounds of other scenes are stored in `assets/` like the
  active scene's.
- `audio`: audio tracks, `{ "id", "name", "src", "startFrame", "volume", "muted" }`. `src` is
  a data URL in JSON and `assets/<audioId>.<extension>` in a `.kare` package (mp3, wav, ogg,
  m4a, aac, weba, flac). `startFrame` is the frame where the audio starts (≥ 0), `volume` is
  0–1. Audio is not drawn; it is played during playback.
- `markers`: timeline markers, `{ "id", "frame", "label", "note" }`. Order is irrelevant.
  Optional `game` (kare 2.14): `{ "kind": "clip", "loop": boolean, "next"?: string }` (the
  marker starts a named clip for game exports, running to the next clip marker; `next` names the
  clip to play after it) or `{ "kind": "event" }` (an event named by the label, with the note as
  data) (ADR 0056).
- Switch layer: `{ "type": "switch", "children": [...], "current": "<layerId>" | null }`. On
  each frame only one of its child layers is visible: the value (a child layer ID) of the
  `animation.switches[<switchId>]` channel on that frame if there is one, otherwise `current`,
  and if that is missing too or the child no longer exists, the last (topmost) child in the
  array. Switch channel values are not interpolated: a key stays in effect until the next one
  (the keys are written as `"step"`).
- Bone: `{ "id", "name", "parentId", "x", "y", "angle", "length", "scale", "color", "hidden",
"strength" }`.
  A root bone's `x`, `y` are in layer coordinates and its `angle` is relative to the layer;
  for a child bone they are in the parent bone's coordinates (the x axis runs along the
  parent, from the parent's origin). `angle` is in degrees; the bone extends `length` from its
  origin; `scale` scales the bone and its children proportionally. The bone's matrix in the
  layer: parent's matrix × translate(x, y) × rotate(angle) × scale(scale). `color` is
  `#rrggbb`; a `hidden` bone is hidden in the editor. `strength` (≥ 0, not animated) is the
  radius of the area of influence in flexi-binding, in bone units (before scaling, like
  length); a bone with 0 does not affect flexi-bound points.
  Optional `constraints` (not animated): `minAngle` / `maxAngle` (degrees, angle limit
  relative to the parent), `follow: { "boneId", "ratio" }` (the followed bone's own angle's
  difference from its rest angle × `ratio` is added to the angle), `target: { "boneId",
"chain", "softness"? }` (IK: the bone and its `chain − 1` ancestors rotate so that the bone's
  tip reaches the target bone's origin; `softness` is 0–0.5, and the tip approaches the target
  softly within this fraction of the chain length at its end; kare 2.15+: optional `bend`
  `"clockwise"` | `"counterclockwise"` fixes which way a two-bone chain bends, and
  `stretch: true` lengthens every bone of the chain by the same ratio, moving each chain
  child's origin with it, when the target is beyond reach; kare 2.27+: with `stretch`,
  `squash: true` also shortens them by the same ratio, down to 1%, when the target is closer), `transform: { "boneId", "rotate",
"translate", "scale", "offsetAngle", "offsetX", "offsetY", "offsetScale" }` (kare 2.15+: the
  bone takes the target bone's angle, origin and uniform scale in the bone layer, mixed by
  `rotate` / `translate` / `scale` in 0–1; the offsets are in the target bone's coordinates,
  `offsetScale` > 0 multiplies its scale), `path: { "layerId", "shapeId", "chain", "position",
"rotate" }` (kare 2.15+: the bone and its `chain − 1` ancestors line up along the first
  contour of that shape, in the bone layer's coordinates, top bone first at `position` (share
  of the path length; wraps on a closed path, clamps on an open one), each spaced by its own
  length and turned toward the path by `rotate` in 0–1; a missing path is ignored). Order:
  follow, limit, IK (in array order), path (in array order), transform (in array order). The IK target cannot be a bone in the chain or a child of the top of the
  chain; the transform target cannot be the bone or its descendant; a constraint that refers to
  an invalid or nonexistent bone is ignored. Channels give the
  bone's own values; constraints do not change the rest pose.
- Optional `animation.shapes` (kare 1.1+ / 1.3): `{ "<shapeId>": { "fill": Channel, "stroke":
Channel, "strokeWidth": Channel } }`, each part optional. Color values are `#rrggbb` or
  `"none"` (no fill / no line); two colors blend in RGB with the key's interpolation, `"none"`
  holds until the next key. `strokeWidth` is a number ≥ 0. A channel replaces the stored style
  value, like other channels. kare 1.0–1.2 ignore the field (colors stay as stored).
- Optional `mask` on a group layer (kare 1.4): `{ "show": boolean }`. The group's bottom child
  layer is the mask: the other children are clipped to its filled area (closed contours of
  shapes with a fill, nonzero rule; a container uses all its descendants, an image its
  rectangle). The mask layer is drawn only if `show` is true; a hidden mask layer turns the
  mask off. kare 1.0–1.3 ignore the field.
- Optional `patch` on a vector layer (kare 1.4): `true` makes it a patch layer. It is not drawn;
  inside its filled area, the layers below it in the same parent are drawn again with fills
  only (no strokes or brushes). kare 1.0–1.3 draw it as a normal layer.
- Optional `blend` on any layer (kare 1.4): `"normal" | "multiply" | "screen" | "overlay" |
"darken" | "lighten" | "add"`; missing means `normal`.
- Optional `effects` on any layer (kare 1.4): `{ "shadow"?: { "x", "y", "blur" (≥ 0), "color"
(#rrggbb), "opacity" (0–1) }, "blur"?: number ≥ 0, "motionBlur"?: integer 0–30 }`. Sizes are
  in document units; `motionBlur` is a number of earlier frames. A layer with a blend mode,
  shadow or blur (and a container with opacity below 1) is drawn on its own and then composited.
  kare 1.0–1.3 ignore both fields.
- Color effects in `effects` (kare 2.23), all optional: `"hue"` (degrees, missing 0),
  `"saturation"` and `"brightness"` (factors ≥ 0, missing 1), `"tint": { "color" (#rrggbb),
"amount" (0–1) }` and `"glow": { "color" (#rrggbb), "blur" (≥ 0, document units), "opacity"
(0–1) }`. The layer's pixels are tinted (painted with the color by the amount, alpha kept),
  then hue, saturation and brightness are applied (as the CSS filters `hue-rotate`, `saturate`,
  `brightness`), then blur; the glow is a blurred copy in the glow color behind the layer. Layer
  channels `hue`, `saturation`, `brightness`, `tint` (the amount) and `glow` (the opacity) in
  `animation.layers` animate them; a tint or glow channel without the setting uses white
  (`#ffffff`) and `{ "color": "#ffe066", "blur": 20 }`. Older versions ignore them (ADR 0065).
- Optional `pin` (boolean) and `squash` (`{ "volume": 0–1 }`) on a bone (kare 1.7). A pin bone has
  length 0. With `squash`, a bone whose length differs from its stored length deforms its bound
  points by `(length / stored, (length / stored)^-volume)` in bone coordinates.
- Optional `skins` and `activeSkin` on a group or bone layer (kare 2.12): `skins` is
  `[{ "id", "name", "choices": { "<switchLayerId>": "<childLayerId>" } }]`; `activeSkin` is the
  id of the skin worn (none if missing). The worn skin decides which child a listed switch layer
  shows, before its keys, bone driver and bone set; a choice whose child is gone is ignored. An
  inner layer's skin wins over an outer one's (ADR 0054).
- Optional `animatedOrder` (boolean) on a group, bone or warp layer, and optional
  `animation.layerOrder` (kare 2.12): `{ "<layerId>": channel }` with string values: the
  container's child ids bottom to top, separated by single spaces; step keys. While
  `animatedOrder` is true the children are drawn in that order: listed children fill the slots
  of the listed children in the value's order, unlisted ones keep their slot, unknown ids are
  ignored. In a masked group the bottom child stays the mask. Without the flag the keys are kept
  but not applied (ADR 0053).
- Optional `animation.visibility` (kare 2.23): `{ "<layerId or boneId>": channel }` with values
  `"visible"` or `"hidden"`; step keys (a value holds until the next key, whatever the
  interpolation). A layer is drawn only if its stored `visible` is true and its channel says
  `"visible"` at the layer's own frame. A bone that is `"hidden"` hides the layers bound to it
  (`layerBindings`) and the shapes whose points are all owned by it (`pointBindings`, else the
  bone with the largest `pointWeights` entry); flexi-bound points have no owner and keep a
  shape visible. Older versions ignore the field (everything stays visible) (ADR 0064).
- Optional `animation.boneParents` (kare 1.7): `{ "<boneId>": channel }` with values a bone id or
  `""` (root), step keys; it overrides the bone's `parentId` from that key on. The setup pose
  (rest) always uses `parentId`.
- Optional `physics` on a bone (kare 2.13): `{ "stiffness": 0–1, "damping": 0–1, "gravity": −1–1 }`.
  The bone's tip is simulated as a damped spring toward its animated tip from frame 0 (at rest)
  onward, with the bone length kept; the resulting angle is added after delays. Pin bones and
  bones of length 0 are not simulated (ADR 0055).
  Since kare 2.23 `physics` may also hold `"angle": false` (no swing), `"position": {
"stiffness", "damping" }` (the bone's start is a damped spring toward its animated start; the
  offset is added to the bone's `x`/`y` in its parent's coordinates; pin bones too) and
  `"scale": { "stiffness", "damping" }` (the tip may move along the bone with its own spring,
  0.5–2 times the length; the ratio multiplies the bone's `scale`). Older versions ignore
  them and keep only the swing.
- Optional `set` (string) and `delay` (`{ "frames": integer 0–60, "amount": 0–1 }`) on a bone, and
  `activeSet` on a bone layer (kare 1.7). The active set is the bone layer's switch channel
  (`animation.switches[<boneLayerId>]`, values set names), else `activeSet`, else the first set;
  bones of other sets are hidden and don't deform. A switch layer inside the bone layer whose
  child is named like the active set shows that child. kare 1.0–1.6 ignore these fields.
- Optional `driver` on a switch layer (kare 1.7): `{ "boneId", "from", "to" }`. The bone's angle
  (main channels) between `from` and `to` picks the child, from the last in the array (top of the
  list) to the first; the switch channel and `current` are then ignored. kare 1.0–1.6 ignore
  these fields.
- Optional `poses` on a bone layer (kare 1.6): `[{ "id", "name", "bones": { "<boneId>": { "x",
"y", "angle", "length", "scale" } } }]`. Saved poses; kare 1.0–1.5 ignore them.
- A **library file** (`.karelib`, kare 1.6) is a `.kare` file whose document has exactly the
  library item's layer at the top level, its channels, the brushes and textures it uses and the
  actions that move it (cut to its channels). It is validated like any project.
- Optional `clips` on the document (kare 1.6): `[{ "id", "actionId", "start": integer ≥ 0,
"repeat": integer ≥ 1, "speed": number > 0 }]`. The action plays from `start`, `repeat` times
  at `speed`; like a smart bone action, its difference to its frame 0 is added to the
  animation. kare 1.0–1.5 ignore it.
- Optional `camera` on the document (kare 1.10): `{ "x", "y", "zoom" (> 0), "rotation" }`, the
  scene camera's stored values (default 0, 0, 1, 0), and optional `animation.camera` with number
  channels `x`, `y`, `zoom`, `rotation`. The camera frame is the page size; `x` / `y` move
  its center away from the page center (document units), `zoom` 2 shows half the width, and
  `rotation` (degrees, clockwise) turns the camera, so the scene appears turned the other way.
  Every layer is drawn as the camera sees it (page = scale and turn around the camera center).
  kare 1.0–1.9 ignore both and show the whole page.
- Optional `parallax` on any layer (kare 1.10): number (−10–10, default 1). How much the camera
  affects the layer and its children: the layer is drawn as if the camera's `x`, `y` and
  `rotation` were multiplied by it and its `zoom` raised to its power (0 = fixed on the
  screen). A child's own value replaces its parent's. kare 1.0–1.9 ignore it.
- Optional `guide` on any layer (kare 1.14): `true` makes it a guide layer, drawn faded in the
  editor and never in exports, the player or onion skins; on a group it applies to all of its
  children. kare 1.0–1.13 ignore it and draw the layer normally.
- Optional `comps` on the document (kare 1.9): `[{ "id", "name", "layers": [layer ids] }]`,
  layer comps in the order they were made. `layers` lists the layers that are visible in the
  comp; every other layer (also one added later) is hidden in it, and IDs of deleted layers are
  ignored. Showing a comp sets each layer's `visible`; exporting a comp renders the document
  with that visibility. kare 1.0–1.8 ignore it.
- Optional `note` on a vector layer (kare 1.9) makes it a note layer: `{ "content", "x", "y",
"width" (> 0), "size" (> 0), "color" (#rrggbb) }`. `x` / `y` (layer coordinates) is the top-left
  corner of the note; the text wraps to `width` by an average letter width (0.55 × `size`), and
  the height follows from the number of lines. Notes are drawn only in the editor, never in
  exports or the player. kare 1.0–1.8 open the file and show the layer empty.
- Optional `text` on a vector layer (kare 1.8) makes it a text layer: `{ "content", "x", "y",
"font", "size" (> 0), "color" (#rrggbb), "bold", "italic", "align": "left" | "center" |
"right", "lineHeight" (> 0), "reveal"?: 0–1 }`. `x` / `y` (layer coordinates) is the top of
  the first line at its left edge, middle or right edge by `align`. `reveal` is the share of
  letters shown, animated by the layer channel `reveal`. It is not a new layer type, so kare
  1.0–1.7 open the file and show the layer empty.
- Optional `customPivot` (boolean) on any layer (kare 1.7.3): the pivot was set by hand, so the
  editor no longer moves it to the middle of the drawing when shapes change.
- Optional `followPath` on any layer (kare 1.5): `{ "layerId", "shapeId", "progress": number,
"orient": boolean }`. The first contour of that shape (in a vector layer) is the path; the
  center of the layer's drawing (its bounds in the stored pose; the pivot if it has none) is
  placed on it at `progress` (0–1, by length; closed paths wrap; kare 1.5–1.7.0 placed the
  pivot) and the stored x / y are added as an offset; `orient` adds the path direction to the angle. `progress` is
  animated by the layer channel `path`. kare 1.0–1.4 ignore both.
- Optional `style.strokeStart` / `style.strokeEnd` (kare 1.5): 0–1, defaults 0 and 1; only that
  part of the line (by length) is drawn, the fill is not affected. Animated by the style channels
  `strokeStart` / `strokeEnd`. kare 1.0–1.4 draw the whole line.
- Optional `timing` on any layer (kare 1.5): `{ "offset": number, "speed": number > 0 }`. The
  layer and its children see the frame `(parent frame − offset) × speed`; their keys are stored
  in that time. kare 1.0–1.4 ignore it and play the layer on the main timeline.
- Key interpolations `"noise"` (params `[amount, every]`, kare 1.5) and `"cycle"` (params
  `[back]`, kare 1.5). Older versions treat unknown interpolations as linear.
- Optional `style.fillGradient` (kare 1.3): `{ "type": "linear" | "radial", "from", "to", "stops":
[{ "offset", "color" }, ...] }`. Points are in the layer's coordinates; for `radial`, `from` is
  the center and the radius is the distance to `to`. At least two stops, offsets 0–1, colors
  `#rrggbb`. Used instead of the solid color while `fill` is not `null`; `fill` stays as the
  fallback color for older versions.
- Optional `style.fillTexture` (kare 1.3): `{ "textureId", "scale", "angle", "x"?, "y"? }`: the
  fill repeats the document texture `textureId`, scaled (1 = the image's own size in layer
  units), rotated (degrees) and moved by `x`, `y` (layer units, default 0; applied before the
  rotation and scale). Takes precedence over a gradient; `fill` is the fallback.
- Optional `textures` (kare 1.3): `[{ "id", "name", "src", "width", "height" }]`. `src` is a data URL
  in JSON and `assets/<textureId>.png` in a `.kare` package. Texture IDs are unique across the
  document.
- Optional `style.wobble` (kare 1.3): `{ "amount", "every" }`. Every point moves by up to
  `amount` (layer units) in a direction and distance taken from a seeded random generator
  (seed: point ID and `floor(frame / every)`), after bones and warps and before auto handles
  are computed. kare 1.0–1.2 ignore it.
- `animation.bones`: `{ "<boneId>": { "x": Channel, "y", "angle", "length", "scale" } }`.
  kare 2.15+: optional `"path"`, the bone's path constraint position (overrides
  `constraints.path.position`).
  The stored values are the rest pose.
- Optional `layerBindings` (`{ "<layerId>": "<boneId>" }`) and `pointBindings`
  (`{ "<pointId>": "<boneId>" }`) on a bone layer: rigid binding. A bound layer or point is
  moved by the bone's transformation from its rest pose to that frame
  (`bone(frame) × bone(rest)⁻¹`, in bone layer coordinates). If the bone or the target no
  longer exists, the binding is ignored. A layer is bound to the nearest bone layer above it.
- Optional `flexiBindings` on a bone layer (`{ "<layerId>": ["<boneId>", ...] |
null }`, the list cannot be empty, `null` means all bones) is flexi-binding, and `pointWeights`
  (`{ "<pointId>": { "<boneId>": 0–1 } }`) are painted weights. A point's transformation is
  the weighted sum: `Σ wᵢ·Dᵢ + (1 − Σ wᵢ)·I` (if the sum exceeds 1, the weights are divided
  to sum to 1; the missing share keeps the point in place). Priority: `pointBindings` >
  `pointWeights` > `flexiBindings`. Since kare 2.14 a `pointWeights` key can also be
  `<imageLayerId>#<k>`: the k-th point (row by row) of the grid that bends a flexi-bound image
  or raster layer (ADR 0057). For an unpainted point in a flexi-bound layer, the weights
  are computed in the rest pose. Since 2.3 the layer may also be an image or raster layer
  (format unchanged): its grid points (the image divided into 24 cells along its longer side,
  the other side in proportion, points row by row) are weighted like unpainted points and
  bend the image; older readers draw it unbent. For vector layers, the weights
  are computed in the rest pose (with the layer transformations and stored point positions on
  frame 0): for distance `d` to the bone segment and radius
  `r = strength × the bone's rest scale`, `1 / (1 + (d/r)⁸)`; then they are divided so the sum
  is 1, and those smaller than 0.1% are dropped.
- `actions`: actions, `{ "id", "name", "duration", "animation", "driver" }`. `animation` has
  the same structure as the main animation (`switches` is not used); frames are 0..`duration`.
  `driver` is `{ "boneId", "from", "to" }` or `null` (no effect): while the bone's own angle
  (from the main channels, without actions and constraints applied) goes from `from` to `to`,
  the action advances linearly from frame 0 to frame `duration`, and stays at the end outside
  the range. An action's effect is the difference between its channels' value on that frame
  and on frame 0; it is added to bone values (before constraints), point positions (before
  the bone transform) and layer properties, and the differences of actions are summed. A bone
  is not affected by an action it drives itself. Action IDs are unique across the document
  too.
- Optional `brush: { "id", "settings" }` in a shape's style: the stroke is stamped with a
  brush instead of being plain. `id` is the ID of the brush in the registry (the built-ins are
  `builtin:soft-round`, `builtin:pencil`, `builtin:ink`, `builtin:chalk`, `builtin:dots`); an
  unknown brush is drawn as a plain stroke. `settings`: `spacing` (between stamps, as a
  percentage of the stroke width), `align` (align to direction), `angleJitter` (degrees),
  `sizeJitter`, `opacityJitter` (0–1), `scatter` (multiple of the width), `taperStart`,
  `taperEnd` (0–0.5, fraction of the open stroke's length), `tint` (tint with the stroke
  color), `stable` (`true`: the same on every frame; `false`: the randomness changes on every
  frame). The random values of the stamps are generated from a seed derived from the shape's
  ID.
- `brushes`: imported brushes, `{ "id", "name", "src", "width", "height",
"defaults" }`. `src` is a data URL in JSON and `assets/<brushId>.png` in a `.kare` package;
  `width` and `height` are in pixels; `defaults` are the settings copied to the shape when the
  brush is chosen (the same fields as `settings`). When tinting, a pixel's opacity is its
  transparency × (1 − brightness): black is opaque, white is invisible. Brush IDs are unique
  across the document too.
- Points are in the layer's own coordinates.
- Optional `hiddenEdges` on a contour (kare 1.1): IDs of the points whose following segment
  is not stroked; the fill is unchanged. IDs that no longer exist are ignored. kare 1.0 ignores
  the field and strokes every segment.
- Optional `width` on a point (kare 1.1, ≥ 0): the stroke width at that point as a multiple of
  the shape's `strokeWidth`; missing means 1. Between two points it changes with a smoothstep
  curve. A stroke whose points all have width 1 is drawn as a plain line; otherwise its outline
  (both sides offset by half the width, round ends) is filled with the stroke color. Brush
  stamps are scaled by the width too. kare 1.0 ignores the field (the line keeps one width).
- Handles (`handleIn`, `handleOut`) are relative to the point; a zero vector means no handle.
  If both neighboring handles are zero, the segment is a straight line, otherwise it is a
  cubic bezier.
- `mode`: `corner` (handles independent), `smooth` (same direction), `symmetric` (mirror),
  `auto` (handles are computed from the neighbors; stored handles are ignored).
- In a closed contour the last point is connected to the first. Only closed contours are
  filled; all closed contours of a shape are filled together, according to `fillRule` (an
  inner contour can be a hole).
- Colors are `#rrggbb`; `null` for `fill` or `stroke` means "none".
