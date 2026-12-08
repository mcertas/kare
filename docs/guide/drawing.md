# Drawing

Drawings in kare are vector shapes: points connected by curves, with a fill and a stroke.
Shapes live on **vector layers** (see [Layers](layers.md)). The drawing tools only work on a
vector layer; if another layer type is active, the options bar above the canvas tells you so.

## Drawing tools

- **Add Point (A):** click to add points one after another. Click the first point to close
  and fill the shape. Click a line to insert a point. Esc finishes the shape.
- **Pencil (P):** drag to draw freehand. When you let go, the line becomes a smooth curve; where
  your hand turns sharply (a V, a zigzag, a corner) it keeps a sharp corner. The tiny hooks a pen makes when it touches down or lifts off are
  trimmed. End where you started to close and fill the shape. Esc cancels. With a pen or tablet, pressing
  harder draws a thicker line (with a mouse the line keeps one width); see
  [Drawing with a pen](#drawing-with-a-pen).
- **Blob (O):** paint with a round brush; the stroke becomes a filled shape in the fill color,
  with no line. Painting over a shape of the same color that has no line merges into it, so you
  can build up a shape like with a marker. **[** and **]** change the brush size.
- **Erase (X):** drag over shapes to erase. Filled areas are cut away (a shape can split in
  two), and lines are split where you erase. The new edges along the cut get the shape's line;
  hide them with Hide Edge if you don't want them. **[** and **]** change the eraser size.
- **Rectangle (R)** and **Ellipse (E):** drag to draw. Shift: square or circle. Alt: draw from
  the center.
- **Triangle (Z)** and **Polygon (Y):** drag to draw a triangle or a regular polygon that fills
  the dragged box. With Polygon active, **Sides** in the options bar above the canvas sets the number
  of corners (3–32: 5 for a pentagon, 6 for a hexagon…). Shift and Alt work as with Rectangle.
- **Curve (C):** shape the curves of the selected points (see below).
- **Paint Bucket (B):** click inside a shape to apply the fill color; click a line (or hold
  Shift) to apply the stroke color. Alt+click picks up a shape's colors. Click an empty area
  surrounded by lines to fill it with a new shape (see [Fill enclosed areas](#fill-enclosed-areas)).

New shapes get the current colors (**Fill**, **Stroke**, **Width** and **Brush** in the options bar above the canvas). Rectangles and ellipses come
with their points selected, so you can move or color them right away.

### Drawing with a pen

With a pen tablet, a graphics tablet or a stylus (Apple Pencil, Surface Pen, S Pen…), **Pencil**
and **Paint Brush** follow the pen closely:

- **Pressure** sets the line width. In the options bar, **Pressure** chooses how: **Soft** (a
  light touch already draws a thick line), **Medium** (even) or **Firm** (press harder for a thick
  line; light strokes stay thin).
- **Tilt** (on by default): tilting the pen far over makes the line wider, like shading with the
  side of a pencil. Holding the pen normally doesn't change the width; turn **Tilt** off if your
  line gets wider when you don't want it to.
- kare uses every position the pen reports, not only one per screen refresh, so fast strokes
  stay smooth, and the line being drawn reaches a little ahead to where the pen is going, so it
  feels less behind the tip.

- **Smoothing** (0–100) steadies the line: it follows the pointer as if pulled on a string, so a
  shaky hand still draws smooth strokes and corners come out rounder. The higher the number, the
  longer the string. It works with a mouse too; 0 turns it off. When you let go, the line catches
  up with the pointer.

These settings are kept in the browser and apply to both tools. A mouse always draws one width.

The pen also works anywhere on the canvas:

- **Palm rejection:** once kare has seen your pen, touching the screen with a finger or your
  wrist doesn't draw; fingers pan, zoom and tap to undo instead. Reload the page to draw with
  your fingers again.
- **Eraser end:** turn the pen around and erase with its back end: while it touches, kare
  switches to **Erase** (or **Raster Eraser** on a raster layer) and switches back when you lift it.
- **Pen button:** drag with the side button held to pan the canvas, like the middle mouse button.

### Fill enclosed areas

Lines drawn with Pencil or Freehand often cross each other or almost meet without forming one
closed shape. **Paint Bucket** (B) can still fill the area between them:

1. Choose the fill color with **Fill** in the options bar.
2. Click inside the area. A new shape in the fill color, without a line, fills it. It is placed
   under the lines around it, so they stay on top.

Small gaps between the lines are closed for you. Choose how large in the options bar with
**Close gaps**: **Off**, **Small**, **Medium** or **Large**. The size is measured on screen, so
zoom in to close only tiny gaps, or out to bridge wider ones. If the fill would run out of an
open area, nothing is filled and a message tells you to close the gap or choose a larger size.
Shapes inside the area (an eye inside a face) are left out as holes. The bucket uses the lines
of the active layer as they look on the current frame.

### Draw a shape point by point

1. Pick **Add Point** (A).
2. Click on the canvas to place the first point, then keep clicking to add more. A preview
   line shows where the next segment goes.
3. Click the first point again to close the shape. It is filled with the current fill color.
   To leave the shape open, press Esc instead.

## Selecting and moving

- **Select (V):** click a point to select it, or click a fill to select the whole shape.
  Shift adds to or removes from the selection. Drag on empty space to box-select. Drag the
  selection to move it.
- **Lasso (3):** selects the points inside an area. Pick the shape of the area in the options
  bar:
  - **Lasso**: drag a free-hand line around the points;
  - **Rectangular** and **Elliptical**: drag from one corner of a box to the other;
  - **Polygonal**: click the corners one by one, then click the first corner again (or press
    Enter) to close; Backspace removes the last corner, Esc cancels.

  Shift adds to the selection, Alt removes from it. On a drawing inside a bone layer, it is
  also how you bind points to bones (see [Bones](bones.md#points-follow-bones-rigid)).

- **Move (T):** drag anywhere to move the selected points. With nothing selected, the point or
  shape you click is moved.
- **Rotate (2):** drag to turn the selected points around their center; Shift turns in 15°
  steps. With nothing selected, click a shape to select and turn it, or drag on empty space to
  turn the whole active layer around its pivot.
- **Pivot (1):** click or drag to place the active layer's pivot, the point it turns and
  scales around. The layer stays where it is. (The pivot of a layer that is already animated
  can't be moved.)

<img src="images/drawing-select.png" alt="A rectangle and an ellipse with all points selected" width="1012">

Useful keys while points are selected:

- Arrow keys nudge by 1 unit, Shift+arrow by 10.
- Delete (or Backspace) deletes the selected points.
- Ctrl+A selects everything on the layer; Esc clears the selection. Pressing Esc while you drag
  cancels the drag: everything goes back to where it was.
- Ctrl+C, Ctrl+X, Ctrl+V and Ctrl+D copy, cut, paste and duplicate the selected shapes. With
  nothing selected they work on the whole active layer instead. Shapes pasted into a layer of the
  same skeleton keep their points' bone bindings and weights.

## Grid and snapping

Turn on **View → Toggle Grid** (**'**) to show a faint grid over the page. While the grid is on,
points snap to it:

- new points from **Add Point**, the corners of **Rectangle** and **Ellipse**, and the ends of new
  bones with **Add Bone**;
- points you drag with **Select**, **Move** or **Curve**: the point nearest to where you grabbed
  lands on the grid and the other selected points move with it;
- whole layers moved with **Transform Layer**, which move in grid steps.

Hold **Alt** while dragging to place freely (except with Rectangle and Ellipse, where Alt draws
from the center). Arrow keys always nudge by 1 unit. **View → Toggle Snap to Grid**
(**Shift+'**) turns snapping off while keeping the grid visible; hiding the grid turns snapping
off too. Set the grid spacing in **File → Document Settings… → Grid**; it is saved in this
browser, not in the project file.

## Perspective guide

For streets, rooms and buildings, place a perspective guide with the **Perspective** tool
(**9**, next to Camera):

- Choose **1 Point**, **2 Points** or **3 Points** in the options bar, or click the page to add a
  one-point guide where you click.
- Drag a vanishing point to move it, or drag the horizon to move it up or down. **Shift** moves a
  point only across or only up and down. A point outside the view shows as an arrow at its edge;
  zoom out to drag it.
- **Remove** deletes the guide. Every scene has its own guide, saved in the project file.

Turn on **Snap lines** in the options bar (or **View → Snap to Perspective**) to make
**Pencil**, **Paint Brush** and **Raster Eraser** lines straight along the guide. Start drawing
toward a vanishing point, along the horizon or up and down: after a few pixels kare picks the
guide line closest to your direction and the rest of the line follows it. Hold **Alt** when you
start to draw freely. **View → Show Perspective** hides the guide; the guide is never shown in
exports or the player.

## Points and curves

Every point has two handles that control how the curve bends through it.

So that the points don't cover a busy drawing, they show only on the shapes you have selected
and on the shape under the pointer. Move the pointer over a line or a fill to see its points;
click it to select the shape. **View → Show All Points** shows the points of every shape on the
active layer, as before.

1. Select one or more points with **Select** (V).
2. Pick **Curve** (C). The handles of the selected points appear.
3. Drag a handle tip to bend the curve.
4. Alt+drag a handle to break the pair, so the two sides bend independently.
5. Alt+drag from a point that has no handles to pull a new handle out of it.

In the **Points** section of the side panel:

- **Smooth** computes the handles automatically from the neighboring points.
- **Sharpen** removes the handles and makes a sharp corner.

### Joining, pulling and cleaning up points

- **Weld (J):** drag a point onto another point; it snaps onto it as you get close (a circle
  shows the target). Release to join them. Joining the two ends of one line closes and fills
  the shape; joining the ends of two lines makes them one line. Points that are not line ends
  are just placed on top of the target.
- **Magnet (Q):** drag anywhere on a drawing. The points under the circle follow, less the
  farther they are from where you grabbed, so you can reshape a line smoothly. **[** and **]**
  change the circle size.
- **Liquify (7):** brush over a drawing to reshape it, like Liquify in a paint program. Choose
  the mode in the options bar: **Push** moves the drawing along with the brush, **Twirl** turns
  it, **Pinch** draws it in toward the brush (hold Alt to turn the other way or to push it out).
  Unlike Magnet, it works where the brush is now, so sweeping over a drawing keeps reshaping
  it. **[** and **]** change the brush size; one stroke is one undo step. Where the brush
  touches a long edge with few points (like the side of a rectangle), it first adds points
  along it without changing the shape, so the edge bends smoothly. Edges whose points are
  animated or bound to bones one by one are not split; there it moves only the existing points.
- **Simplify (K):** click a shape to remove points it doesn't need while keeping its look;
  useful after drawing with Pencil. Click again to simplify further. If the shape is selected,
  all selected shapes are simplified. **[** makes it gentler, **]** stronger. Points you
  curved by hand (corner or smooth points with handles) and the ends of open lines are kept.

## Fill and stroke

The colors are in the options bar above the canvas: **Fill**, **Stroke**, **Width** and
**Brush**. Drawing tools show them for new shapes; **Select** and **Lasso** show them when shapes
are selected (then the bar says how many shapes), and changing them changes those shapes.

1. Click the **Fill** or **Stroke** box. A color picker opens.
2. Drag in the square to choose saturation and brightness, and in the bar to choose the hue.
   You can also type a hex code at the bottom, or pick **None** for no fill or no stroke.
3. The change shows live while you drag; one drag is one undo step.
4. The row of small boxes holds your recent colors; click one to use it again. In Chrome and
   Edge the dropper button next to the hex code picks a color from anywhere on the screen.
5. Press Esc or click elsewhere to close the picker. A click on the canvas only closes it; it
   does not draw.

**Width** sets the stroke width.

### Color palette

A palette keeps named colors for your characters (Skin, Shadow, Hair…), so you can change a
color everywhere at once.

1. Open **Window → Color Palette…**. **Add color** adds the current fill color; rename it in
   its row.
2. To use a palette color, click **Fill** or **Stroke** in its row (it applies to the selected
   shapes and to new ones), or pick it at the top of the **Fill** or **Stroke** color picker.
   The palette colors there show their names, and the picker says which palette color the
   swatch uses. The **+** there adds the current color to the palette. A color swatch that uses
   a palette color shows a small dot. In the panel, the row of the color that the selected
   shapes (or new shapes) use is highlighted, with **Fill** or **Stroke** pressed.
3. Change a palette color with its color box (kare's color picker, with recent colors, the
   eyedropper and hex codes): every shape that uses it changes, in every scene and symbol.
4. **Color sets** keep other versions of the same colors: **New set** copies the current set
   (for night, a costume…). Switching the set in **Color set** recolors all shapes that use the
   palette; **Rename** renames the set shown there. Deleting a palette color keeps the shapes'
   colors.

Picking a color directly (not from the palette) unlinks that shape's fill or stroke. Colors that
are animated with keys keep their keys. The paint bucket, pencil and shape tools link new shapes
when the current color comes from the palette.

### Gradients and textures

With a shape selected, the **Fill** box has four tabs at the top:

- **Solid:** one color (the usual picker).
- **Linear** and **Radial:** a gradient. The strip shows its colors: click a stop below the
  strip to edit its color, drag it to move it, click on the strip to add a stop, and drag a
  stop away from the strip to remove it (at least two stay).
- **Texture:** fill with a repeating image. **Import image…** adds a picture (PNG, JPEG, WebP
  or GIF; large images are scaled down to 1024 pixels); it is saved inside the project. Pick
  it in the list and set **Scale %**, **Angle °** and **Move X** / **Y** (slides the picture
  left/right and up/down inside the shape).

To set a gradient's direction, use the **Gradient (U)** tool: drag across the shape from where
the first color should start to where the last should end (for Radial, from the center out).
Drag the round ends of the line to adjust it later; hold **Shift** for 15° steps. A shape
without a gradient gets one from its fill color to white. Gradients and textures move with the
layer; they are not animated (the solid fill color can be).

### Thick and thin lines

A line can be thicker in some places and thinner in others, like an ink drawing.

1. Pick **Line Width (I)** in the toolbar.
2. Drag a point to the right to thicken the line there, or to the left to thin it. The width
   changes smoothly between points; dragging all the way left makes the line disappear at that
   point.
3. Select several points first (Shift+click) to change them together. Press **]** to turn on
   soft selection: nearby points follow, less the farther away they are. The circle on the
   canvas shows its reach; **]** grows it, **[** shrinks it and turns it off.

The point widths multiply the shape's **Width**, so changing **Width** later keeps the thick
and thin parts. Brushed lines follow the point widths too.

### Hiding and deleting edges

- **Hide Edge (H):** click the line between two points to hide it. The fill stays, so you can
  draw shapes whose outline is open on one side (a cheek, a fold in cloth). Click the hidden
  edge again to show it.
- **Delete Edge (D):** click the line between two points to remove it. A closed shape opens
  there and loses its fill; an open line splits in two.

The edge under the pointer is highlighted before you click.

### Wobble

**Wobble** in the Shape section makes a shape's points jitter a little on every frame, like a
hand-drawn line that "boils". **Amount** is how far the points move (0 turns it off); **Every**
sets how many frames each wobble lasts (2 is typical for animation drawn "on twos"). The same
frame always looks the same, in the editor, the player and exports.

### Line exposure

**Exposure** in the Shape section draws only part of a line, measured along its length:
**Start %** and **End %**. Set End to 0% at one frame and 100% at a later one, and the line
draws itself on, like handwriting or a signature; animate Start too and a short piece travels
along the line. Both are keyed like colors (rows **Line start** and **Line end** in the
timeline). The fill is not affected, and brushes and lines of varying width work too.

### Stacking, holes and combining

When shapes are selected, the **Shape** section offers:

- **To front**, **Forward**, **Backward**, **To back**: change which shape is drawn on top.
- **Fill rule**: **Even-odd (nested = hole)** or **Nonzero (direction-based)**.
- **Combine (cut holes)**: merges the selected shapes into one shape. Shapes inside other
  shapes become holes (for example the hole in a donut or the letter O).

## Raster layers

A raster layer holds pixels instead of shapes: rough sketches, painted backgrounds, textures, or
traditional frame-by-frame animation.

1. Choose **More layer types (+ ▾) → Raster layer** under the layer list. The new layer covers
   the page, and **Paint Brush** is picked for you.
2. Paint with **Paint Brush** (5): it uses the line color (**Stroke** in the options bar). With a
   pen, pressing harder paints thicker (see [Drawing with a pen](#drawing-with-a-pen)). The
   **Brush** buttons in the options bar work here too: with Pencil, Soft Round, Chalk or a brush
   made from your own image, the paint is stamped with that brush and its settings (spacing,
   jitter, scatter, taper), like a brushed line. **Raster Eraser** (6) erases with the same brush
   (round with **Plain line**), unless you pick a brush of its own (see below).
   **Size** in the options bar sets the size of each tool (each one remembers its own); `[` and
   `]` change it too.
   **Smudge** (8) drags the colors under the brush along, like a finger in wet paint; it uses
   the brush chosen for Paint Brush (Soft Round with **Plain line**), and **Strength%** in the
   options bar sets how far the color is carried.
   To give **Raster Eraser** or **Smudge** a brush of its own, pick the tool, open the
   **Brushes** panel and untick **Same brush as Paint Brush**; the brush you pick then is only
   for that tool. Tick it again to go back to Paint Brush's brush.
   With **Wet paint** on in the brush settings, Paint Brush picks up the colors it paints over
   and mixes them into its paint (see [Brushes](#brushes)); you see the mix while you paint.
3. Color areas with **Paint Bucket** (B): click inside an area enclosed by lines, and its pixels
   take the fill color (**Fill** in the options bar). Small gaps in the lines are closed, as
   set in **Close gaps**; the fill goes a little under the lines, so their soft edges leave no
   white seam. Click a colored area to change its color; click outside the lines to fill the
   background. **Alt+click** picks up the clicked pixel's color as the fill color.
4. Every stroke and fill is one undo step.

**Frame-by-frame:** a raster layer can hold many drawings. In the **Raster** section,
**New drawing** starts an empty drawing on the current frame, and **Duplicate drawing** starts
a copy of the drawing you see, to change it a little. Each drawing stays on screen until the
next one; the **Drawing** row on the timeline shows where each one starts, and you can move,
copy and delete those keys like any others. Turn on the onion skin to see the drawings before
and after. **Delete drawing** removes the drawing you see.

A raster layer moves, turns, scales and fades like any layer, can be bound to a bone, warped,
masked and given effects. It is as many pixels as the page (for example 1920 × 1080), so it
looks soft when you zoom in a lot. Lottie export leaves raster layers out.

## Brushes

By default a stroke is a plain line. With a brush, kare stamps a brush image along the stroke
instead, for a hand-drawn look. The fill does not change.

<img src="images/brush-dialog.png" alt="Brush settings" width="400">

1. Select the shapes you want to change (or select nothing to set the brush for new shapes).
2. In the options bar, click a brush next to **Brush**: the first button (a short line) is **Plain
   line** (a normal stroke), then **Soft Round**, **Pencil** and **Ink** (tapered ends), each
   shown by its tip: the shape each brush stamps along the stroke.
3. **Brushes…** after the brush buttons (or **Window → Brushes…**) opens the **Brushes** panel.
   It floats over the canvas and stays open while you draw. It shows every brush as a button:
   the built-in ones (also **Chalk** and **Dots**) and, under **Loaded brushes**, the ones
   loaded into this project. When another brush is in use, the button shows its name. Click a
   brush to use it; its settings appear below. **Presets** are ready-made starting points
   (Pencil on paper, Charcoal, Dry brush, Watercolor, Oil paint): a built-in tip with grain, a
   second tip or wet paint, which you can then change. With many brushes, **Find a brush**
   filters them by name, and second tips that other brushes use (a dual brush's second tip, the
   parts of a combined Procreate brush) are kept apart under **Second tips**. Every change applies right away to the selected
   shapes (or new strokes) and the preview strip shows the result. Tap **?** next to a setting
   to read what it does; this works with a pen or a finger too:
   - **Spacing**: the gap between stamps, as a percentage of the stroke width.
   - **Jitter**: random variation of **Angle°**, **Size%**, **Opacity%** and **Scatter%** for
     every stamp.
   - **Taper**: thinner **Start%** and **End%** of open strokes.
   - **Follow stroke direction**: turns each stamp along the stroke.
   - **Tint with stroke color**: paints the brush in the stroke color.
   - **Same on every frame**: when off, the random variation changes on every frame, giving
     a "boiling" hand-drawn line.
   - **Grain**: masks the stroke with a texture, so paper, canvas or a rough surface shows
     through. Pick a **Texture** (Paper, Canvas, Noise, Rough, or **Load…** an image of your
     own; it tiles), and how the **Grain** moves: **On the paper** keeps the texture still under
     the strokes (it moves with the layer), **With each stamp** makes every stamp carry it.
     **Scale%** sizes the texture, **Depth%** sets how much paint the light parts take away, and
     **Invert texture** lets the dark parts take it instead. **Brightness%** shifts how much the
     texture takes away and **Contrast%** makes it sharper or softer. Grain works on brushed
     lines and with **Paint Brush** on raster layers.
   - **Dual brush**: stamps a **Second tip** along the same stroke and uses it to shape the
     stroke, for dry-brush, broken or torn edges. **Keep where both** leaves paint only where
     the second tip also stamps; **Cut out** removes paint where it stamps. **Tip size%** (of
     the stroke width), **Tip spacing%**, **Tip scatter%**, **Tip angle°** and **Tip size
     jitter%** set how the second tip is stamped. Any brush can be the second tip, including
     your own.
   - **Wet paint (Paint Brush)**: Paint Brush on raster layers picks up the colors under it.
     **Mix%** sets how much it picks up, **Water%** thins the paint, and **Lasts ×** makes the
     paint run out after that many brush widths (0: never). Brushed lines ignore it. Grain and a
     dual brush shape wet paint and Smudge too.
4. Editing a field is one undo step. **Reset settings** goes back to the brush's own
   settings.

The stroke width is still set with **Width** in the options bar (on raster layers, the brush
size is set with **Size**). A brush stroke looks the
same every time, in the editor, the player and exported videos.

### Make your own brush from an image

1. Click **Brushes…** next to **Brush** in the options bar to open the **Brushes** panel.
2. Click **Load brush from image…** and choose a PNG, WebP, GIF or JPEG. A black shape on a
   transparent background works best. Images larger than 256 pixels are scaled down.
3. The new brush is selected right away and its settings open in the same panel.
4. With **Tint with stroke color** on, the dark, opaque parts of the image take the stroke
   color and the light or transparent parts disappear (like Moho). With it off, the image is
   stamped in its own colors.

Loaded brushes appear in the **Brushes** panel under **Loaded brushes**. They are saved inside
the project file, so they come along when you open the file on another computer. You can
rename a loaded brush or remove it with **Delete brush** in the **Brushes** panel;
strokes that used a deleted brush become plain lines again (you can undo this).

### Brush library

The **Brushes** panel also has a **Brush library**: 10 free brushes that come with kare.
**Basic Sketch**, **Fuzzy Ink**, **Teardrop Ink**, **Velvet** and **Graphite Ink** are
Catherine's inking and sketching brushes; **Cloud**, **Charcoal**, **Scratch**, **Sparkle** and
**Splatter** are made from Kenney's particle images. Each one shows its name and a short stroke
drawn with it. Click one to add it to the project (with its grain, if it has one) and select
it; it then appears under **Loaded brushes** and is saved in the project file, and the library
marks it **In project**. All of them are public domain (CC0), so you can use what you make with them
any way you like.

### Import Photoshop and Procreate brushes

1. Choose **File → Import Brushes…** (or click **Import brushes (.abr, .brush, .brushset)…** in
   the **Brushes** panel) and choose a Photoshop brush file (`.abr`) or a Procreate brush
   (`.brush`) or brush set (`.brushset`). You can also drop the file anywhere on kare; drop an
   image on the **Brushes** panel to make a brush from it.
2. If it has more than one brush, a list shows each brush's tip. Untick the ones you don't
   want and click **Import**.
3. The brushes are added to **Loaded brushes** (saved in the project) and the first one is
   selected.

The tip comes along with its angle, roundness and flip, and so do spacing, size, angle and
opacity jitter, scatter, the texture (as **Grain**, with its pattern), the dual brush and a
mixer brush's wet settings. Photoshop's bristle and erodible tips are approximated. Settings
kare doesn't have, such as color dynamics, wet edges or scatter count, are listed under each
brush as **Differs from the original**.

From Procreate come the shape (white is paint, or black when the shape is inverted), the grain
as **Grain** (moving grain follows each stamp), spacing, jitter (as scatter), shape scatter
(as angle jitter), rotation that follows the stroke, size and opacity jitter, taper and wet
mixing. Brushes that use one of Procreate's own shapes, which aren't in the file, get a soft
round tip. A combined brush (two brushes painting together) comes in as two brushes, one for
each part. Photoshop's texture modes and texture brightness and contrast come in as the grain's
**Brightness%** and **Contrast%**. Brush size is not imported: set it with **Width**.

<!-- nav -->

---

[← Tablet and touch](workspace/tablet-and-touch.md) · [Contents](README.md) · [Layers →](layers.md)

<!-- /nav -->
