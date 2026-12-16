# ADR 0086 — Selecting several layers in the list

- Status: Accepted
- Date: 2026-12-16

## Context

Grouping, hiding or rigging a character of ten layers meant repeating the same step ten times. All
tools, panels and keys in kare work on one active layer.

## Decision

1. **The active layer stays single.** The layer list keeps a separate set of marked layers for the
   commands that make sense for many: group, put in a bone layer, show, hide, lock, move, delete.
   Drawing and animation tools, and every panel, keep working on the active layer.
2. The set is valid only while the active layer is in it, so choosing a layer anywhere else (canvas,
   timeline, a command) ends it without extra bookkeeping. It isn't saved in the file.
3. A layer inside another marked layer goes with it and isn't handled twice.
4. Each command is a chain of the existing single-layer commands collected into one
   (`chainCommands`), so keys, layer order and layer comps follow the same rules, in one undo step.

## Consequences

- Copy and paste, effects and values still work on one layer.
- Commands for several shapes of several layers (moving them together on the canvas) would need a real
  multi-layer selection in the editor; group the layers for that.
