# ADR 0081 — Translate Bone tool and independent pin bones, as in Moho

- Status: Accepted
- Date: 2026-12-11
- Changes: ADR 0079 (bone tools); pin bones of kare 2.x (Alt+click with Add Bone)

## Context

Moho users stretch a bone, or set up IK, with a separate bone that is not a child of the chain:
the chain's bone has it as its **Target**, and with **Maximum IK stretching** above 1 the bone
stretches to reach it. They move that target bone with a bone translate tool. kare already had the
constraint (**IK target** with **Stretch to reach**), but moving a bone was hidden in Manipulate
Bones (drag its round start), and a pin bone added with Alt+click became a child of the selected
bone, so it could not be that bone's target. The owner, testing a squash-and-stretch ball, expected
Moho's way.

## Decision

1. **A Translate Bone tool** (`translate-bone`, next to Scale Bone): drag a bone anywhere on it to
   move it; its angle and length stay, its child bones go with it, the grabbed spot stays under the
   pointer, Shift keeps the move across or up and down. It keys position on frames after 0 and
   changes the setup pose on frame 0, like the other bone tools. Manipulate Bones keeps moving a
   bone by its start.
2. **No default shortcut:** every letter and digit is already a tool's shortcut. Tools may now have
   an empty shortcut; the user can assign one in Keyboard Shortcuts (Moho uses Z).
3. **Pin bones are independent:** Alt+click with Add Bone adds a root pin bone, not attached to the
   selected bone, so it can be an IK target straight away. Its parent can still be chosen in
   **Parent**.

## Consequences

- The Moho setup works as Moho users expect: bone, independent target, IK target with Stretch to
  reach and Squash & stretch, then move the target with Translate Bone.
- A pin that should follow a bone (an eyebrow on a head) needs its Parent set by hand.
