# ADR 0055 — Bone physics

- Status: Accepted
- Date: 2026-11-25

## Context

Secondary motion (hair, tails, ears) is tedious to key by hand. kare already has **Delay**
(v1.7), which replays the parents' motion a few frames late; it lags but never overshoots or
settles like a real swing. Moho has bone dynamics and Spine has physics constraints; both
simulate a spring. The roadmap asked for a mass-spring follow-through that can be baked.

kare's rule is that `evaluate(doc, frame)` is a pure function. A simulation depends on every
earlier frame, so it has to be recomputed from a fixed start, not carried between renders.

## Decision

1. **Data.** A bone gets optional `physics: { stiffness, damping, gravity }` (0–1, 0–1, −1–1).
   The file format stays 9.
2. **Model.** The bone's tip is a point mass tied by a damped spring to its kinematic tip (where
   the animation puts it, with the parents' physics already applied), in the coordinates of the
   bone layer's parent, so moving the bone layer shakes the bones too. Gravity pulls along +y.
   Four substeps per frame (semi-implicit Euler); after each the tip is put back on the circle of
   the bone's length and the outward velocity is dropped. The result is an angle difference
   added to the bone's own angle after delays and before constraints are solved again. Bones are
   simulated parent before child, so chains swing.
3. **Purity.** The simulation always starts at rest on frame 0 (the setup pose) and steps forward
   frame by frame. Results are memoized per bone layer object and animation object (both
   immutable), so playing forward costs one step per frame and any edit starts over. A fractional
   frame blends the two neighbouring frames. Actions are not part of the simulated pose (as with
   delays); the difference is added on top of the pose with actions.
4. **Baking.** `bakeBonePhysics` writes the bone's angle (own value plus the physics difference)
   as a linear key on every frame of the document and removes `physics`. Bakes are ordinary keys:
   editable and readable by older versions and other programs.

## Consequences

- A bone moving along its own direction does not swing (the length constraint absorbs it); a
  sideways or turning motion does. This is physical but can surprise; the guide says so.
- Motion of layers above the bone layer and of the camera does not drive the simulation.
- Very long documents re-simulate from frame 0 after each edit; this is fast for typical rigs but
  is the cost of keeping `evaluate` pure.
