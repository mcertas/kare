# ADR 0079 — Scale Bone tool, as in Moho

- Status: Accepted
- Date: 2026-12-08
- Changes: the bone tip handle of kare 2.6 (Manipulate Bones) and Alt+drag to change a bone's
  length

## Context

kare 2.6 added a round handle at the selected bone's tip in **Manipulate Bones**: dragging it turned
and stretched the bone together; from 2.10.1 it showed only when **Squash & stretch** was on.
**Alt+drag** with Manipulate Bones changed only the length. Moho users expect something else:
Manipulate Bones turns and moves bones, a separate **Scale Bone** tool changes a bone's length, and
the drawing bound to the bone stretches only when the bone's **Squash and stretch scaling** is on.
The owner asked for the same logic as Moho, because users are used to it.

## Decision

1. **A Scale Bone tool** (shortcut 0, next to Manipulate Bones): drag a bone along its length; the
   new length is the old one times the ratio of the pointer's distance from the bone's start, now
   and when grabbed (at least 1). Its direct children slide along it by the same ratio (their
   position along the parent, keyed like a move), so a hand stays at the tip of a stretched
   forearm. Like other bone edits, it keys the length on frames after 0 and
   changes the setup length on frame 0. Pin bones have no length.
2. **Squash & stretch keeps its meaning:** off, a length change doesn't stretch the bound drawing
   (as in Moho); on, the drawing stretches along the bone, and **Volume** sets how much it gets
   thinner (100% keeps its area).
3. **Manipulate Bones** no longer has the tip handle or Alt+drag for length. Dragging near a
   selected bone's tip grabs the child bone's start again, as before 2.6.

## Consequences

- Files don't change: the length is the same channel; only the tools differ.
- IK **Stretch to reach** and typing **Length** in the Bones section still change the length.
