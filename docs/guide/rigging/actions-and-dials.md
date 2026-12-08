# Actions and dials

An **action** is a short pose animation — a blink, a smile, a head turn — that is played by turning
a bone. That bone is the action's **smart bone**, and the slider that turns it is a **dial**. One
dial can drive several actions, so a single slider can turn a face left, to the center and right.

> **Tip:** Open **Help → Open Example: Head Turn**: the "Head Turn" bone drives two actions, **Turn
> Right** (0° to 45°) and **Turn Left** (0° to −45°).

<img src="../images/actions.png" alt="The Actions panel and the Dials section in the Head Turn example" width="1400">

1. **Actions** panel — the project's actions with their smart bones, **Edit** and delete buttons,
   and **New action**.
2. **Dials** section — a slider for each smart bone, showing its current angle.

## How an action plays

- The smart bone's angle picks a frame of the action. Turning the bone from the **From°** angle to
  the **To°** angle plays the action from its frame 0 to its last frame.
- Frame 0 of an action is its rest pose and can't be changed. The action adds the difference between
  the chosen frame and frame 0 on top of the main animation.
- An action can change bones, shape points, layer properties and warp mesh points. Several actions
  can work at the same time; their changes add up.

## Make an action

1. On a bone layer, draw a bone to use as the dial. Keep it out of the way, and don't bind any
   drawing to it.
2. Select that bone with **Manipulate Bones** (**M**).
3. Choose **Animation → Actions…** and click **New action**. The selected bone becomes its smart
   bone, and editing starts right away. The top of the canvas says which action you are editing.
4. Go to the action's last frame (set by **Length**) and make the pose: turn bones, move points,
   bend the warp mesh. Keys are written into the action, not the main animation.
5. Add in-between keys on other frames if you like. The timeline, the curve editor and **Duration**
   all work on the action while you edit it.
6. Click **Done** to go back to the main animation.

## Use the dial

1. On the main timeline, go to the frame where the pose should happen.
2. Drag the dial's slider in the **Dials** section. The bone's angle is keyed on this frame, and the
   action plays.
3. Repeat on other frames to animate the pose over time.

Dragging the slider is the same as turning the smart bone on the canvas with **Manipulate Bones**.

## Action settings

Click an action in the list to see its settings:

- **Smart bone** — the bone whose angle plays the action (or **None**).
- **Angle From° / To°** — the angle range that plays the action from start to end.
- **Length** — the last frame of the action.

Double-click an action's name to rename it.

## Play actions as clips

An action can also be played straight from the timeline, without a smart bone: make a wave, a blink
or a step once and place it wherever it is needed. Select the action (not while editing it), go to
the frame where it should start, and click:

- **Insert clip** — the action becomes a clip in the **Clips** row of the timeline. It stays linked:
  edit the action later and every clip changes. Select a clip to set **Repeat**, **Speed %** or
  **Remove clip**.
- **Insert copy** — the action's keys are copied into the animation as normal keys you can edit one
  by one.

> **Tip:** For a pose that goes both ways (look left and right), make two actions on the same smart
> bone with opposite angle ranges.

## Related

- [Smart Warp](smart-warp.md)
- [Bones basics](bones-basics.md)

<!-- nav -->

---

[← Physics, follow-through and poses](physics-and-poses.md) · [Contents](../README.md) · [Smart Warp →](smart-warp.md)

<!-- /nav -->
