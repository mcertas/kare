# ADR 0049 — Nested symbols and detaching instances

- Status: Accepted
- Date: 2026-11-23

## Context

Linked symbols (ADR 0044) shipped in 2.0 with two limits: a symbol could not contain another
symbol, and an instance could not be turned back into ordinary layers. Both are common needs: a
car symbol made of wheel symbols, a crowd of characters whose eyes are a blinking symbol, or one
instance that should be changed on its own.

## Decision

1. **Nesting needs no format change.** The schema already allowed symbol layers inside symbol
   definitions; only evaluation refused to draw them. Older 2.x readers draw nested instances as
   empty, which is the old behavior.
2. **Evaluation keeps a stack of the symbols it is inside** (`symbolStack` instead of a flag).
   A nested instance is drawn with its own symbol frame (looping or holding, from its own
   instance settings) and its content IDs are prefixed again (`outer/inner/layer`). A symbol is
   not drawn inside itself, and nesting stops at `MAX_SYMBOL_DEPTH` (8), so broken data with a
   cycle still renders. Layer bounds use the same guard.
3. **Cycles are prevented in the UI.** `canNestSymbol(doc, symbol, into)` is false when the
   symbol is the one being edited or (transitively, `nestedSymbols`) contains it; the Symbols
   list turns those **Insert** buttons off while a symbol is edited. Converting a layer that
   already holds instances is allowed: the new symbol is not used anywhere yet.
4. **Instances are counted and deleted everywhere.** `symbolInstances` looks inside symbol
   definitions too; deleting a symbol removes its nested instances (and their channels) from
   other symbols. A library package takes nested symbols along, at any depth.
5. **Detach (`detachSymbol`)** replaces an instance with a group that keeps the instance's ID and
   its layer settings (transform, opacity, effects, timing, parallax), so bone bindings, layer
   comps and the instance's own keys stay valid. The group holds a copy of the symbol's layers
   with new IDs and the symbol's channels moved to them (the same copy and paste code as layer
   copy). The symbol and its other instances are not changed. Looping is not carried over; kare
   warns when a looping symbol is shorter than the document.

## Consequences

- Reusable parts can be built from reusable parts, without copies drifting apart.
- **Convert to symbol** still works only outside symbol editing, and **Done** returns to the
  main animation rather than to an outer symbol; both can be added later without format changes.
  (Both were added in 2.7; see ADR 0050.)
