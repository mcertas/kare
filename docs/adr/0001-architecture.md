# ADR 0001 — Core architecture

- Status: Accepted
- Date: 2026-10-30

## Context

kare will be a 2D vector/bone animation program that runs in the browser. The decisions that are
most expensive to change later (language, package structure, data model, change/undo model,
renderer boundary) have to be made in the first release.

## Decision

1. **TypeScript (strict) + pnpm monorepo + Vite + Vitest.** React for the UI.
2. **Headless core.** `core` and `geometry` do not depend on the DOM; the tsconfig `lib`
   setting does not include DOM, so a violation is a compile error. Tests run in Node.
3. **Flat, immutable document.** The document is flat data that can be serialized to JSON, and
   every object has a persistent, prefixed ID (`lyr_…`). Changes produce new objects.
4. **Command + history.** Every change is a `Command` with an `apply`/`revert` pair. History
   is managed by pure functions (`execute`, `undo`, `redo`). Consecutive commands with the
   same `transaction` ID are merged into a single undo step.
5. **`evaluate(doc, frame) → ResolvedScene`.** The renderer does not know the document model;
   it only draws the resolved scene.
6. **Renderer interface.** Start with Canvas2D; the renderer receives its context from the
   outside and uses no global DOM (OffscreenCanvas/Worker later). Viewport math consists of
   pure functions.
7. **Sharing packages as source.** Internal packages are used without a build step, directly
   through `src/index.ts` via `exports`; there is no separate build step.

## Consequences

- Core logic can be tested quickly and deterministically; the player, export, and later
  server-side rendering use the same core.
- Immutable data simplifies undo/redo and synchronization with React; very large documents
  need attention to structural sharing.
- Performance-critical computations (IK, mesh deformation) can later be moved to
  Rust/WebAssembly across the pure-function boundary.
