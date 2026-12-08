# Actions and dials

An **action** is a short pose animation, like a blink, a smile or a head turn, that is played
by turning a bone. That bone is the action's **smart bone**, and the slider that turns it is a
**dial**. This is the same idea as smart bones in Moho.

Open **Help → Open Example: Head Turn** to see it in use: one dial, the "Head Turn" bone, drives
two actions (**Turn Right** from 0° to 45° and **Turn Left** from 0° to −45°), so a single
slider turns the face left, center and right.

## How an action plays

- The smart bone's angle picks a frame of the action. Turning the bone from the **From°**
  angle to the **To°** angle plays the action from its frame 0 to its last frame.
- Frame 0 of an action is its rest pose and cannot be changed. The action adds the difference
  between the chosen frame and frame 0 on top of the main animation.
- An action can change bones, shape points, layer properties and warp mesh points. Several
  actions can work at the same time; their changes add up.
- The player and exported videos play actions too.

## Make an action

1. On a bone layer, draw a bone to use as the dial. Keep it out of the way and don't bind any
   drawing to it, so turning it moves nothing by itself.
2. Select that bone with **Manipulate Bones** (M).
3. Open **Animation → Actions…** and click **New action**. The selected bone becomes its smart bone,
   and editing starts right away. The top of the canvas says which action you are editing.
   (If no bone was selected, choose one later under **Smart bone**.)
4. You are now on frame 1 of the action. Go to its last frame (set by **Length** in the
   Actions panel) and make the pose: turn bones, move points, move the warp mesh. Keys are
   written into the action, not the main animation.
5. Add in-between keys on other frames if you like. The timeline, the curve editor and the
   **Duration** field all work on the action while you edit it (Duration changes the action's
   length). Audio and markers are not shown.
6. Click **Done** in the Actions panel to go back to the main animation.

## Use the dial

When the project has smart bones, a **Dials** section appears with a slider for each of them.
It shows the bone's current angle.

<img src="images/actions.png" alt="The Head Turn example: the Actions panel and the dial" width="1400">

1. On the main timeline, go to the frame where the pose should happen.
2. Drag the dial's slider. The bone's angle is written to this frame (an automatic key), and
   the action plays.
3. Repeat on other frames to animate the pose over time.

Dragging the slider is the same as turning the smart bone on the canvas with **Manipulate
Bones**.

## Action settings

Click an action in the list to see its settings:

- **Smart bone**: the bone whose angle plays the action (or **None**).
- **Angle** **From°** / **To°**: the angle range that plays the action from start to end.
  A new action starts at the bone's current angle and spans 90°.
- **Length** (**Frames**): the last frame of the action.

Double-click an action's name to rename it. **Edit** / **Done** enter and leave editing, and
× deletes the action.

## Actions on the timeline

An action can also be played straight from the timeline, without a smart bone: make a wave, a
blink or a step once and place it wherever it is needed. Select the action in the list (not
while editing it), go to the frame where it should start, and click:

- **Insert clip**: the action becomes a clip in the **Clips** row of the timeline (a green bar
  from its start to its end). Like a smart bone action, the clip adds the action's change on
  top of the animation. It stays linked: edit the action later and every clip of it changes.
  Click a clip to select it and go to its start; drag it to move it. While a clip is selected,
  the timeline shows **Repeat** (how many times in a row it plays), **Speed %** and **Remove
  clip** (or press Delete). For a seamless loop, end the action on its first pose.
- **Insert copy**: the action's keys are copied into the animation at the current frame. They
  become normal keys you can edit one by one; they don't change when the action changes.

Clips play in the player and in exports. Deleting an action deletes its clips.

## Tips

- For a pose that goes both ways (look left and right), make two actions on the same smart
  bone with opposite ranges, as in the Head Turn example.
- If a pose does not show while you edit, check that you are not on frame 0: frame 0 of an
  action is always the rest pose.

<!-- nav -->

---

[← Bones](bones.md) · [Contents](README.md) · [Smart Warp →](warp.md)

<!-- /nav -->
