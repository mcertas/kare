# ADR 0029 — Switch by dial, pin bones, squash and stretch

- Status: Accepted
- Date: 2026-11-05

## Context

kare 1.7 adds Moho bone features: smart bones that drive switch layers, pin bones and squash
and stretch. The file format stays at 8 (ADR 0018).

## Decision

1. **Switch driver.** `SwitchLayer.driver = { boneId, from, to }` (same shape as an action
   driver). `evaluate` reads the bone's angle from the main channels (like smart bone actions,
   so there is no loop) and picks the child by `floor(t × n)` in list order; a driven switch
   ignores its channel and `current`. The Dials section lists switch drivers too.
2. **Pin bones** are ordinary bones with `pin: true` and length 0, so binding, weights, IK and
   actions need no special case; only the overlay draws a pin head and the default strength is
   a fixed radius (a length-based default would be 0). Add Bone creates one with Alt+click;
   a plain click keeps its old meaning (a bone of default length).
3. **Squash and stretch** is `squash: { volume }` on a bone. The bone's deform matrix becomes
   `matrix × S × rest⁻¹` with `S = scale(r, r^-volume)` in bone coordinates and
   `r = length / stored length`. Without the option nothing changes: length only places child
   bones.

## Consequences

- kare 1.0–1.6 ignore the fields: switches use their keys, pins are zero-length bones, bound
  drawings do not stretch.
