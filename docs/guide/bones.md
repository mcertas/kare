# Bones

Bones let you pose and animate a drawing by turning a skeleton instead of moving every point.
A skeleton lives on a **bone layer**; the layers you put inside it can follow its bones.

To see a finished rig, open **Help → Open Example: Waving Arm**: an arm made of three bones
(Upper Arm, Forearm, Hand) that waves, with the drawing flexi-bound so it bends at the elbow.

## Frame 0 is the setup pose

Like in Moho, **frame 0 is the setup pose** (also called the rest pose). Moving bones on frame
0 changes where the drawings are bound, so the bound shapes stay where they are. To animate,
go to frame 1 or later and move the bones there; the shapes then follow.

kare reminds you at the top of the canvas and in the **Bones** section whenever you are on
frame 0 of a rig.

## Build a skeleton

1. Add a bone layer with **More layer types (+ ▾) → Bone layer** under the layer list.
2. Pick **Add Bone** (N) and drag on the canvas to draw a bone.
3. Keep dragging to draw more bones: each new bone becomes a child of the selected bone, so
   bones drawn one after another form a chain (shoulder → elbow → wrist).
4. To start a new chain (for example the other arm), press Esc first, then drag.
5. Drag your drawing layers into the bone layer in the layer list.

The **Bones** section of a bone layer lists its bones as a tree:

- Double-click a bone to rename it. The ● button (**Hide bone** / **Show bone**) hides or
  shows the bone on the canvas while you edit; what it moves stays visible.
- The eye button (**Hide bone's drawing** / **Show bone's drawing**) hides what the bone moves
  from the current frame on, and adds a key (as in Moho): the layers bound to the bone, and the
  shapes whose points are all bound to it (bound points, or painted weights where this bone has
  the most). A shape with some points on another bone stays visible. Use it to swap a hand for
  another drawing on some frames. The keys are in the bone's row in the timeline.
- Drag a bone onto the middle of another bone to make it a child, or above/below it to
  reorder. Bones stay in place in the setup pose when you do this.
- For the selected bone: **Parent** (or **None (root)**), **Color**, **Move** (X, Y),
  **Angle**, **Length**, **Scale** and **Strength**.
- **Delete bone** deletes the selected bone; its children stay where they are.

While you work on a layer inside a skeleton, the bones are shown faded for reference.

## Pose and animate bones

<img src="images/bones.png" alt="Posing the arm with Manipulate Bones" width="1012">

Pick **Manipulate Bones** (M) with the bone layer active:

- Click a bone to select it.
- Drag a bone to rotate it around its start. Hold Shift for 15° steps. Child bones follow.
- **Ctrl+drag** pulls the bone's tip toward the cursor, and the parent bone turns too
  (simple IK).
- When **Squash & stretch** is on for the selected bone (see below), it has a round **handle at
  its tip**. Drag it and the tip follows the mouse: the bone turns and gets longer or shorter at
  the same time, and the drawing stretches with it (Shift: 15° steps).
- **Alt+drag** changes only the bone's length.
- Drag a bone's round end to move it.

On frames after 0, every change creates a key automatically, just like layers. Every animated
bone gets its own row in the timeline. **◆ Add key** keys the selected bone (or all bones if
none is selected).

## Pin bones

A **pin bone** has no length: it is drawn as a pin head and holds the points around it, so
they can be moved on their own — eyebrows, cheeks, the corners of a mouth.

- With **Add Bone** (N), **Alt+click** adds a pin (it is attached to the selected bone, like a
  new bone).
- In a bone's settings, **Pin bone** turns any bone into a pin and back.
- Bind points to a pin like to any bone; its **Strength** sets how far it reaches on
  flexi-bound shapes. Move a pin with **Manipulate Bones** by dragging it.

## Squash and stretch

Turn on **Squash & stretch** in a bone's settings, go to a frame after 0 and drag the handle at
the bone's tip with **Manipulate Bones** (M) away from the bone or back toward it (or Alt+drag the
bone, or type its **Length**): the drawing bound to it stretches along the bone by the same ratio.
**Volume** decides how much it gets thinner as it stretches and fatter as it squashes: 100%
keeps its area (a bouncing ball, a rubber arm), 0% only stretches. The setup pose (frame 0)
is the normal size. Without the option, a bone's length only moves its child bones, as before.

## Changing a bone's parent over time

A bone can change its parent during the animation: a hand picks up a ball, carries it and
puts it down. Select the ball's bone, go to the frame where the hand grabs it and choose the
hand's bone in **Parent**. From this frame on, the ball follows the hand; it does not jump,
because its position, angle and scale are keyed relative to the new parent (and held on the
frame before). Choose **None (root)** on a later frame to let it go. On frame 0, **Parent**
sets the setup parent as before. The changes are keys in the bone's timeline row (◆ next to
**Parent**).

## Bone sets (Vitruvian bones)

One bone layer can hold several skeletons, for example a front and a side view of a
character. Give the bones of each view the same name in **Set** (Front, Side); bones with an
empty Set always work. The bone layer then shows **Active set**: only that set's bones are
shown and move the drawing; the others stay in their setup pose. Change it on a frame after 0
to key it (row **Bone set** in the timeline).

Put the drawings of each view in a switch layer inside the bone layer and name its layers
like the sets: the switch follows the active set by itself.

## Follow-through (delay)

**Delay** in a bone's settings makes it follow its parents' motion a few frames late, like
hair, a tail, ears or a scarf: when the parent turns or moves, the bone trails behind and then
catches up. **fr** is how many frames behind it follows, **%** how strong the lag is. Delays
add up along a chain (give each bone of a tail a delay). It is computed from the earlier
frames, so it looks the same every time you play.

## Physics

Open **Help → Open Example: Cat Tail** to see it: only the skeleton layer is keyed, and the tail
swings on its own.

**Physics** in a bone's settings makes its tip swing behind the motion like a weight on a
spring: hair, a tail, ears or a ponytail move on their own when the character moves, turns or
stops. You animate the body; kare works out the swing.

Under **Physics**, three kinds of motion can be turned on separately (as in Moho's bone
dynamics):

- **Swing** (on by default): the tip swings and the bone turns.
  - **Stiffness**: how hard the spring pulls the tip back to where the animation puts it. Low
    values swing loosely and lag more.
  - **Damping**: how fast the swinging dies down. At 0 it keeps swinging for a long time.
  - **Gravity**: pulls the tip down (a negative value pulls it up), like a heavy ponytail.
- **Position**: the bone's start lags behind the motion and springs back: a cheek, a belly,
  a nose. It works on pin bones too (for a pin bone it is the only one).
- **Scale**: the bone stretches when its tip is pulled and squashes when it is pushed, then
  springs back, like jelly. Everything the bone moves grows and shrinks with it.

**Position** and **Scale** have their own **Stiffness** and **Damping**.

The simulation starts at rest on frame 0 (the setup pose) and runs forward, so a frame always
looks the same however you reach it. Moving the bone layer itself (its **Move** keys) shakes the
bones too. Give each bone of a tail physics for a chain that waves. A bone moving along its own
direction doesn't swing; a sideways or turning motion does.

**Bake physics to keys** writes the motion as keys on every frame of that bone (angle, and
position and scale when those are on) and turns its physics off, so you can fine-tune it by hand
or send it to a program without physics.

## Pose library

With a bone layer selected, **Animation → Poses…** keeps poses you use again and again: a sitting pose, a hand
up, a fist.

1. Pose the bones on any frame and click **Save pose**. Type a name (double-click a pose to
   rename it later).
2. To use it, go to a frame and click the pose in the list. The bones take that pose, with a
   key on this frame for every bone value that changes (on frame 0 the setup pose changes,
   as with any edit).

Poses are saved in the project, with the bone layer (a copied or library layer keeps its
poses). × deletes a pose.

## Binding drawings to bones

Select a layer that is inside the bone layer. The **Bones · _skeleton name_** section shows how
it is bound.

A drawing or picture that isn't bound at all stays put when the bones move. kare points this
out: the **Bones** section of such a layer offers **Bend with bones** (flexible binding) and
**Points to nearest bones**, and with **Manipulate Bones** the options bar lists the drawings in
the skeleton that don't follow the bones yet; click one to select it.

There are three ways to bind:

### The whole layer follows one bone (rigid)

Choose a bone in the **Layer** list. The whole layer moves with that bone, like a hand drawn
on its own layer. This works for any layer type, including images and other bone layers.

### Points follow bones (rigid)

<img src="images/bind-bar.png" alt="Points selected with Lasso, ready to bind to the Hand bone" width="1400">

Like in Moho, you select points and then a bone:

1. With the drawing layer (inside the bone layer) active, pick **Lasso** (3) and drag around
   the points. Shift adds to the selection, Alt removes from it. **Select** (V) works too.
2. Pick the bone: Ctrl+click it on the canvas, or choose it in the list in the options bar
   above the canvas.
3. Click **Bind** in the options bar. Those points now move with that bone. **Unbind**
   removes the binding of the selected points.
4. Or click **Bind all points to nearest bones** in the **Bones** section to bind every point
   to its nearest bone (in the setup pose).

The options bar shows how many of the selected points are already bound. Binding keeps the
points where they are in the setup pose (frame 0), whichever frame you are on.

The **Bones** section shows how many points are bound. Don't bind both the layer and its points:
they would move twice, and kare warns you if they do.

### The shape bends with the bones (flexible)

For a vector, image or raster layer, choose **Flexible (bends)** in the **Layer** list. Each
point now follows the nearby bones, weighted by distance, so the shape bends smoothly at a joint
like an elbow instead of breaking. Under **Bones that bend this layer**, untick bones that
should not affect it.

A picture (for example a painted arm from a PSD file) bends the same way: kare lays a fine grid
over it and every grid point follows the bones. **Bone Strength** (S) changes how far each bone
reaches; **Paint Weights** does not work on pictures yet. Put each limb on its own image layer
for the smoothest bend.

Binding a layer rigidly removes its flexible binding, and the other way around.

## Fine-tuning a flexible binding

### Bone Strength (S)

Each bone has an area of influence, shown as a shaded capsule.

1. Make the bone layer active and pick **Bone Strength** (S).
2. Click a bone to select it.
3. Drag away from the bone to grow its area, or toward it to shrink it.

Flexi-bound shapes follow the bones whose areas they are in. You can also type the value in
the **Strength** field of the Bones section. Strength is not animated.

### Paint Weights (W)

When the automatic result is not quite right, paint how strongly a bone moves each point.

1. Make the drawing layer (inside the skeleton) active and pick **Paint Weights** (W).
2. Ctrl+click a bone, or choose it in the **Weights** list, to pick whose weights to paint.
3. Paint over the points to make them follow that bone more. Hold Alt to paint less.
4. `[` and `]` make the brush smaller and larger.

Points are colored by weight: red follows the bone fully, blue not at all. **Reset painted
weights** removes painted weights (only of the selected points, if any are selected). Binding
points rigidly removes their painted weights, and painting removes their rigid binding.

**Images** bound as **Flexible (bends)** can be painted too: make the image (or raster) layer
active and paint with **Paint Weights** as above. The dots are the points of the grid that bends
the picture; paint them where you see them, also on a bent pose. **Reset painted weights** in the
image's **Bones** section takes it back to automatic weights. The grid comes from the image's
size, so replacing the image with one of another size (for example by PSD reimport) drops the
painted weights back to automatic ones.

## Constraints and IK

Select a bone on the bone layer; the **Constraints** part of the Bones section offers:

- **Limit angle:** keeps the bone's angle, relative to its parent, between **Min°** and
  **Max°**. Good for knees and elbows that should not bend backwards.
- **Follow:** the bone turns along when the chosen bone turns. **Ratio** 1 turns the same
  amount, −1 the opposite way, 0.5 half as much.
- **IK target:** on every frame, the bone and its parents turn so the bone's tip reaches the
  target bone. **Bones** sets how many bones turn, counting this one (default 2). A dashed
  line connects the tip and the target.
- **Soften full stretch** (with an IK target): near full stretch the tip eases toward the
  target instead of snapping straight, so the knee does not pop. The limb then never gets
  fully straight.
- **Bend** (with an IK target of 2 bones): which way the knee or elbow bends. **Auto** keeps
  the way it bends now; **Clockwise ↻** and **Counterclockwise ↺** never flip, even when the
  target crosses to the other side.
- **Stretch to reach** (with an IK target): when the target is farther than the chain can
  reach, every bone of the chain grows by the same ratio so the tip still touches it. With
  **Squash & stretch** on, the drawings stretch along.
- **Copy from:** the bone takes the angle, place and size of the chosen bone, like a sword in a
  hand or two characters holding hands. Choosing the bone keeps the distance the two have in
  the setup pose, so nothing jumps. **Rotate**, **Move** and **Scale** set how much of each it
  takes (100%: all, 0%: none). **Offset** is the distance from the chosen bone, in that bone's
  direction, with the extra angle (°) and size (×). **Snap to target** puts the bone right on
  it; **Keep setup offset** goes back to the setup distance. A dashed line joins the two bones.
  It runs after IK, so it can follow a hand that IK moves.
- **Path:** the bone and its parents line up along the line of a shape, the top one first, each
  as long as it is (a snake, a rope, a tail). Draw the path on any vector layer first; hide
  that layer if it should not show. **Bones** sets how many bones line up, counting this one.
  **Position** is where the chain starts on the path, as a share of its length; it is animated
  like other values (a key on frames after 0), so keying it from 0% to 100% slides the chain
  along the path. On a closed path it goes round. **Rotate** sets how much the bones turn with
  the path (0%: they only move). If the path shape moves or is animated, the chain follows.

When a constraint turns a bone away from its own value, the panel shows the angle it gets on
this frame. Constraints are not written into keys; **Bake constraints to keys** does that for
the whole bone layer: it writes what the constraints do on every frame as keys and removes the
constraints, for game export and programs that do not know them.

### Pin a foot to the ground

1. On the bone layer, press Esc and draw a short root bone at the tip of the foot. This is the
   target; leave it where the foot should stay.
2. Select the shin bone and choose the target bone as its **IK target**.
3. On a frame after 0, move the hip. The leg bends and the foot stays planted.

## Skeletons inside skeletons

To attach one skeleton to a bone of another (a hat rig on a head bone, for example), drag the
inner bone layer into the outer bone layer and choose the bone in its **Layer** list. Flexible
drawings inside the inner skeleton follow both.

<!-- nav -->

---

[← Camera and parallax](animation/camera-and-parallax.md) · [Contents](README.md) · [Actions and dials →](actions.md)

<!-- /nav -->
