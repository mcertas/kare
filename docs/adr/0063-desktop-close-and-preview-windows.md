# ADR 0063 — Desktop app: asking before closing, and the preview window

- Status: Accepted
- Date: 2026-12-03

## Context

Two things that work in the browser did nothing in the desktop app (ADR 0060), as users
reported:

- **File → Preview** called `window.open("/player.html")`. The Tauri web view ignores
  requests for new windows, so nothing opened.
- **Closing the window with unsaved changes** closed kare at once. The browser has no such
  question either (`beforeunload` was never used): there the work is kept by the autosave and
  comes back with the page. A desktop program is expected to ask, like Moho does.

## Decision

1. **Window code lives in `packages/app/src/desktop.ts`.** It loads the Tauri modules only in
   the desktop app (`isDesktopApp`); in the browser it does what it did before.
2. **Preview opens a new Tauri window** (`WebviewWindow`) showing `player.html`. Each preview
   is its own window (`preview-1`, `preview-2`…), as each was its own tab in the browser. The
   player reads the autosave, which the shared web view storage gives it. Preview windows are
   not in any capability: they cannot call the shell.
3. **The main window catches the close request** (`onCloseRequested`). It always stops the
   close first, then asks with kare's own dialog: **Save**, **Don't save** or **Cancel**. Save
   that is cancelled or fails keeps the window open. Before closing, the draft is written to
   the autosave, so even work closed without saving comes back on the next start (marked as
   unsaved). If the question itself fails, the window closes anyway: a user must never be
   unable to quit, and the autosave has the work.
4. **Permissions.** The main window's capability adds only `core:window:allow-destroy` (close
   itself after the question) and `core:webview:allow-create-webview-window` (open the
   preview).
5. **The browser stays as it is:** no `beforeunload` question; the autosave restores the work.

## Consequences

- `ConfirmDialog` gained a three-button form (`askChoice`).
- Both are tested with a mocked Tauri API; they can only be tried in the real app after the
  next release build (installers are built in CI only).
- The undo and redo buttons moved next to the menus in the same release (they were missed at
  the right end of the top bar); this is not part of the decision.
