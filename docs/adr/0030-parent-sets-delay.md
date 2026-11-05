# ADR 0030 — Animated bone parent, bone sets, follow-through

- Status: Accepted
- Date: 2026-11-05

## Context

The second part of kare 1.7 adds Moho's animated bone parents, Vitruvian bones (bone sets)
and a follow-through delay for secondary motion. The file format stays at 8 (ADR 0018).

## Decision

1. **Parent channel.** `animation.boneParents[boneId]` is a step channel of bone ids (`""` =
   root) with a new `ChannelRef` kind `"parent"`, so keys work in the timeline, copy/paste and
   the library like other channels. `evaluate` applies it before solving (`bonesAtFrame`); the
   rest pose keeps the stored `parentId`, so deforms stay continuous. `setBoneParentAt` keys
   the bone's x / y / angle / scale relative to the new parent on that frame (and its old values
   on the frame before), so the bone does not jump.
2. **Bone sets.** `Bone.set` names a set; the active set comes from the bone layer's switch
   channel (reused: it is the "which one shows" channel of a container), else
   `BoneLayer.activeSet`, else the first set. Bones of other sets are resolved as hidden and
   inactive; the rig skips their deforms, so bound drawings stay in the setup pose. A switch
   layer under the bone layer with a child named like the active set shows it (Moho's
   convention), unless the switch is driven by a bone.
3. **Follow-through** is `Bone.delay = { frames, amount }`. After the normal pose, each delayed
   bone is turned toward the average of its tip's positions over the last `frames` frames (those
   poses are solved without actions and delays, so there is no recursion), scaled by `amount`.
   Using the tip position, not only the angle, makes both rotation and movement of the parents
   trail. It is deterministic and needs no simulation state.

## Consequences

- kare 1.0–1.6 ignore the fields: parents stay as stored, all bones work, no delay.
- A delayed bone costs `frames` extra pose solves of its bone layer per frame.
