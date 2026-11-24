# ADR 0050 — Editing nested symbols

- Status: Accepted
- Date: 2026-11-24

## Context

ADR 0049 allowed symbols inside symbols but left two gaps: **Convert to symbol** did not work
while a symbol was being edited (the user had to leave, convert in the main animation and insert
the new symbol back), and **Done** always went back to the main animation, even when the user had
entered an inner symbol from an outer one.

## Decision

1. **Convert inside a symbol.** The symbol's editing view (`symbolDocument`) already carries the
   document's symbol list, so `convertToSymbol` works on the view as it does on the document: the
   new symbol is added to the view's list and an instance replaces the layer inside the edited
   symbol. `commitSymbolView` now takes the symbol list from the view when it changed, then writes
   the edited symbol's layers, channels and length into it. The new symbol cannot create a cycle:
   its layers come from inside the edited symbol.
2. **An editing trail.** The editor keeps a stack of the outer symbols being edited, each with its
   frame and active layer. Entering a symbol while editing another pushes the current one;
   `exitSymbol()` (the **Done** button) pops back to it, or to the main animation when the stack is
   empty. `setEditingSymbol(null)` (**Back to main animation**, switching scenes) clears the stack.
   If undo removes the edited symbol, the editor goes back to the nearest outer symbol that still
   exists. `symbolTrail()` gives the stack for the canvas banner ("Car › Wheel").

No file format change: the trail is editor state only.

## Consequences

- Nested symbols can be built and edited from the inside out without leaving the outer symbol.
- The trail is not saved; reopening a project starts in the main animation, as before.
