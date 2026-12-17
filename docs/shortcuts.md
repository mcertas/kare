# Keyboard shortcuts

<!-- Generated from the app's actions and tools by
     packages/app/test/shortcutDocs.test.ts; do not edit by hand. To update, run
     `pnpm --filter @kare/app test:docs`. -->

These are the default shortcuts. Change them in **Help → Keyboard Shortcuts…** (<kbd>Ctrl+/</kbd>);
on macOS, <kbd>Ctrl</kbd> means <kbd>Cmd</kbd>. Every command is also in the command palette.

## Tools

| Tool | Key | How to use |
| ---- | --- | ---------- |
| Select | <kbd>V</kbd> | Click: select a point. Click a fill: select the whole shape, also on another layer. Click a text or note: select it, drag to move it. Shift: add to/remove from selection. Drag on empty space: box select. Drag the selection: move it. |
| Lasso | <kbd>3</kbd> | Select points inside a free-hand line, a rectangle, an ellipse or a polygon (pick the shape in the options bar; for a polygon, click its corners and click the first one or press Enter to close). Shift: add to the selection, Alt: remove from it. On a drawing inside a bone layer, Ctrl+click a bone to pick it, then click Bind in the options bar. |
| Pivot | <kbd>1</kbd> | Click or drag to place the active layer's pivot, the center it turns and scales around. The layer stays where it is. Center pivot (layer settings) puts it back in the middle. |
| Add Point | <kbd>A</kbd> | Click: add a sharp corner, connected to the previous point. Click and drag: add a smooth one; the farther you drag, the rounder the curve (Shift: 45° steps, Alt: bend only the next line). Click a line: insert a point. Click the first point: close and fill the shape. Drag a point that is already there: move it. Esc: finish drawing. |
| Pencil | <kbd>P</kbd> | Drag to draw freehand; on release it becomes a smooth curve. Return to where you started to close and fill the shape. Esc: cancel drawing. |
| Curve | <kbd>C</kbd> | Drag a selected point's handle tip: bend the curve. Alt+drag: break the handles. Alt+drag from a point: pull out a handle. Drag a point: move it. |
| Rectangle | <kbd>R</kbd> | Drag to draw a rectangle. Shift: square. Alt: draw from the center. |
| Ellipse | <kbd>E</kbd> | Drag to draw an ellipse. Shift: circle. Alt: draw from the center. |
| Triangle | <kbd>Z</kbd> | Drag to draw a triangle. Shift: as wide as tall. Alt: draw from the center. |
| Polygon | <kbd>Y</kbd> | Drag to draw a regular polygon; set the number of sides in the panel. Shift: even size. Alt: draw from the center. |
| Text | <kbd>F</kbd> | Click on the canvas to add a text there and type it; click a text to edit it. Enter or Esc finishes, Shift+Enter starts a new line. Font, size, color and Reveal (typewriter) are in the text's Text section. |
| Move | <kbd>T</kbd> | Drag anywhere: move the selected points. With no selection, the clicked point, shape, text or note is moved (on a text or note layer, drag anywhere). Arrow keys: 1 unit, 10 with Shift. |
| Rotate | <kbd>2</kbd> | Drag to rotate the selected points around their center (Shift: 15° steps). With nothing selected, click a shape to select it, or drag elsewhere to rotate the active layer around its pivot. |
| Scale | — | Drag to make the selected points bigger or smaller around their center. Corner: keeps the proportions. Side: only the width or height. Hold Alt on a handle to keep the opposite side in place. With nothing selected, click a shape to select it, or drag elsewhere to scale the active layer around its pivot. |
| Paint Bucket | <kbd>B</kbd> | Click inside a shape: apply the fill color. Click an empty area enclosed by lines: fill it with a new shape (small gaps in the lines are closed). Click a line or hold Shift: apply the stroke color. Alt+click: pick up the shape's colors. On a raster layer: fill the clicked area's pixels (Alt+click picks up the pixel's color). |
| Gradient | <kbd>U</kbd> | Drag across a shape to set its gradient from start to end; a shape without one gets a gradient from its fill color to white. Drag the round ends to adjust them. Shift: 15° steps. Then pick Linear or Radial and edit the colors in the options bar. |
| Blob | <kbd>O</kbd> | Drag to paint a filled shape with the fill color. Strokes that touch a shape of the same color without a line merge into it. [ and ] change the brush size. |
| Erase | <kbd>X</kbd> | Drag over shapes to erase: filled areas are cut away and lines split where you erase. [ and ] change the eraser size. |
| Paint Brush | <kbd>5</kbd> | Paint pixels on a raster layer with the line color (a light touch of the pen makes it thinner and fainter, tilting the pen makes it wider). Size (or [ and ]) sets the brush size. |
| Raster Eraser | <kbd>6</kbd> | Erase pixels on a raster layer (round with Plain line). Uses the Paint Brush brush unless you pick one for the eraser in the Brushes panel. Size (or [ and ]) sets the eraser size. |
| Smudge | <kbd>8</kbd> | Smudge pixels on a raster layer: drag the colors under the brush along (pen pressure makes it thinner). Uses the Paint Brush brush unless you pick one for Smudge in the Brushes panel; Strength sets how far the color is carried. Size (or [ and ]) sets the size. |
| Line Width | <kbd>I</kbd> | Drag a point right to thicken the line there, left to thin it. Selected points change together. ] turns on soft selection (nearby points change less) and grows it, [ shrinks or turns it off. A pen's pressure sets the width while drawing with Pencil. |
| Hide Edge | <kbd>H</kbd> | Click a line between two points to hide it; the fill stays. Click a hidden line again to show it. The line under the pointer is highlighted. |
| Delete Edge | <kbd>D</kbd> | Click a line between two points to delete it. A closed shape opens there and loses its fill; an open line splits in two. To keep the fill and only hide the line, use Hide Edge (H). |
| Weld | <kbd>J</kbd> | Drag a point onto another point and release to join them. Joining the two ends of a line closes and fills the shape; joining the ends of two lines makes one line. Other points are just placed on top of the target. |
| Magnet | <kbd>Q</kbd> | Drag anywhere on a drawing: nearby points follow, less the farther they are from where you grabbed. The circle shows the reach; [ and ] change its size. |
| Liquify | <kbd>7</kbd> | Brush over a drawing to reshape it: Push moves it along with the brush, Twirl turns it, Pinch draws it in (Alt: the other way). The circle shows the brush; [ and ] change its size. |
| Simplify | <kbd>K</kbd> | Click a shape to remove points it doesn't need, keeping its look. Strength sets how much: change it after the click and the same shape updates. If the shape is selected, all selected shapes are simplified. [ and ] make it gentler or stronger. Points you curved by hand are kept. |
| Transform Layer | <kbd>L</kbd> | Drag the active layer: move. Corner: scale. Top handle: rotate (Shift: 15°). Plus: move the pivot. |
| Add Bone | <kbd>N</kbd> | On a bone layer, drag to draw a bone. A new bone is attached to the selected bone; press Esc first to start a new chain. Alt+click: add a pin bone (no length) on its own, not attached to a bone: use it to hold and move points or as an IK target. |
| Manipulate Bones | <kbd>M</kbd> | Click a bone to select it. Drag it to rotate (Shift: 15° steps), Ctrl+drag to pull its tip with the parent bone following (IK), drag its round end to move it. Child bones follow. To make a bone longer or shorter, use Scale Bone (0). |
| Translate Bone | — | Drag a bone to move it; it keeps its angle and length and its child bones go with it (Shift: only across or up and down). Use it to move an IK target bone. On frames after 0 it makes keys; on frame 0 it changes the setup pose. |
| Scale Bone | <kbd>0</kbd> | Drag a bone along its length to make it longer or shorter; child bones follow its tip. The drawing bound to it stretches and squashes only when Squash & stretch is on in the bone's settings. Makes keys on frames after 0; on frame 0 it changes the setup length. |
| Bone Strength | <kbd>S</kbd> | Click a bone to select it, then drag away from or toward it to grow or shrink its shaded area of influence. Flexi-bound shapes follow the bones whose areas they are in. |
| Paint Weights | <kbd>W</kbd> | On a layer inside a bone layer: paint to make the selected bone move these points more (Alt: less). Red = follows the bone fully, blue = not at all. Ctrl+click a bone to pick it; [ and ] change the brush size. |
| Warp Mesh | <kbd>G</kbd> | Select a warp layer, then drag its mesh points to bend everything inside it. Shift+click adds to the selection; drag on empty space to box-select. ] turns on soft selection (nearby points follow less) and grows it, [ shrinks or turns it off. Edit an action to drive the bend with a dial. |
| Draw Mesh | — | Draw lines over a picture to bend it: click to add connected points along the parts that should move, click a point to connect to it, click a line to add a point on it, drag a point to place it better. Esc: start a new line. Then bend the picture with Warp Mesh (G). Works on frame 0, the setup frame. |
| Camera | <kbd>4</kbd> | Drag: move the camera (the scene follows the mouse). Alt+drag up/down: zoom in/out. Ctrl+drag: turn the camera around the page center (Shift: 15° steps). Makes keys on frames after 0, like layers. |
| Perspective | <kbd>9</kbd> | Drag a vanishing point or the horizon to place the perspective guide; click to add a guide if there is none. Choose 1, 2 or 3 points in the options bar. Shift: move straight across or up and down. With View → Snap to Perspective, Pencil, Paint Brush and Raster Eraser lines follow the guide (Alt: draw freely). |

Arrow keys nudge the selected points by 1 unit (<kbd>Shift</kbd>: 10).

## File

| Command | Shortcut |
| ------- | -------- |
| New | — |
| Open… | <kbd>Ctrl+O</kbd> |
| Save | <kbd>Ctrl+S</kbd> |
| Save As… | <kbd>Ctrl+Shift+S</kbd> |
| Document Settings… | — |
| Import Image… | — |
| Import SVG… | — |
| Import PSD… | — |
| Import Image Sequence… | — |
| Import Video… | — |
| Import Brushes… | — |
| Reimport PSD… | — |
| Import Audio… | — |
| Export… | <kbd>Ctrl+E</kbd> |
| Export Video (MP4, H.264)… | — |
| Export Video (WebM)… | — |
| Export GIF… | — |
| Export PNG sequence (.zip)… | — |
| Export Sprite sheet for games (.png + .json)… | — |
| Export Web page (.html, with player)… | — |
| Export Lottie (.json)… | — |
| Export Project (.json)… | — |
| Preview | — |

## Edit

| Command | Shortcut |
| ------- | -------- |
| Undo | <kbd>Ctrl+Z</kbd> |
| Redo | <kbd>Ctrl+Y</kbd> or <kbd>Ctrl+Shift+Z</kbd> |
| Cut | <kbd>Ctrl+X</kbd> |
| Copy | <kbd>Ctrl+C</kbd> |
| Paste | <kbd>Ctrl+V</kbd> |
| Duplicate | <kbd>Ctrl+D</kbd> |
| Copy Style | <kbd>Ctrl+Alt+C</kbd> |
| Paste Style | <kbd>Ctrl+Alt+V</kbd> |
| Flip Horizontally | — |
| Flip Vertically | — |
| Delete | <kbd>Delete</kbd> or <kbd>Backspace</kbd> |
| Select All | <kbd>Ctrl+A</kbd> |
| Deselect | <kbd>Escape</kbd> |

## Playback

| Command | Shortcut |
| ------- | -------- |
| Play / Pause | <kbd>Enter</kbd> or <kbd>Space</kbd> |
| Previous Frame | <kbd>,</kbd> |
| Next Frame | <kbd>.</kbd> |
| First Frame | <kbd>Home</kbd> |
| Last Frame | <kbd>End</kbd> |

## Animation

| Command | Shortcut |
| ------- | -------- |
| New Drawing at Frame | <kbd>Shift+N</kbd> |
| Duplicate Drawing at Frame | <kbd>Alt+Shift+N</kbd> |
| Previous Drawing | <kbd>Shift+,</kbd> |
| Next Drawing | <kbd>Shift+.</kbd> |
| Auto-Color from Previous Drawing | — |
| Auto-Color Following Drawings | — |
| Add Marker at Frame | <kbd>Shift+M</kbd> |
| Next Marker | <kbd>Alt+.</kbd> |
| Previous Marker | <kbd>Alt+,</kbd> |
| Toggle Onion Skin | <kbd>Shift+O</kbd> |
| Actions… | — |
| Poses… | — |
| Reset Bone Stretch | — |
| Exposure Sheet… | — |

## Layer

| Command | Shortcut |
| ------- | -------- |
| New Layer | — |
| New Group | — |
| Duplicate Layer | — |
| Delete Layer | — |
| Group Layer | <kbd>Ctrl+G</kbd> |
| Ungroup Layer | <kbd>Ctrl+Shift+G</kbd> |
| Put Layer in New Bone Layer | — |
| Bend Layer with Bones | — |
| Convert to Frame-by-Frame | — |
| Convert to Symbol… | — |
| Particles from Selected Shapes | — |
| Follow Path… | — |
| Layer Time… | — |
| Depth (Parallax)… | — |
| Blend & Effects… | — |
| Raise Layer | <kbd>Ctrl+]</kbd> |
| Lower Layer | <kbd>Ctrl+[</kbd> |
| Layer Comps… | — |

## View

| Command | Shortcut |
| ------- | -------- |
| Fit to Screen | <kbd>Shift+1</kbd> |
| Zoom In | <kbd>=</kbd> |
| Zoom Out | <kbd>-</kbd> |
| Actual Size (100%) | <kbd>Shift+0</kbd> |
| Rotate View Left | <kbd>Shift+4</kbd> |
| Rotate View Right | <kbd>Shift+6</kbd> |
| Reset View Rotation | <kbd>Shift+5</kbd> |
| Toggle Light/Dark Theme | — |
| Use System Theme | — |
| Toggle Grid | <kbd>'</kbd> |
| Toggle Snap to Grid | <kbd>Shift+'</kbd> |
| Show Perspective | — |
| Snap to Perspective | — |
| Toggle Motion Path | <kbd>Shift+P</kbd> |
| Show All Points | — |
| Show Performance Stats | — |
| Toggle GPU Drawing (WebGPU) | — |
| Toggle Tablet Layout | — |
| Toggle Left-Handed Layout | — |
| Command Palette… | <kbd>Ctrl+Space</kbd> |

## Window

| Command | Shortcut |
| ------- | -------- |
| Brushes… | — |
| Color Palette… | — |
| Toggle Side Panel | — |
| Toggle Timeline | — |
| Toggle History | <kbd>Ctrl+H</kbd> |
| Toggle Library | — |
| Reset Layout | — |

## Help

| Command | Shortcut |
| ------- | -------- |
| Keyboard Shortcuts… | <kbd>Ctrl+/</kbd> |
| Show Tour | — |
| Check for Updates… | — |
| Toggle Automatic Update Check | — |
| Toggle Beta Updates | — |
| Open Example: Bouncing Ball | — |
| Open Example: Candle Flame | — |
| Open Example: Waving Arm | — |
| Open Example: Head Turn | — |
| Open Example: Talking Head | — |
| Open Example: Dress Up | — |
| Open Example: Cat Tail | — |
| Open Example: Camera Pan | — |
