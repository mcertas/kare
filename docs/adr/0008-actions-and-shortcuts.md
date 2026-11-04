# ADR 0008 — Actions, shortcuts, and user preferences

- Status: Accepted
- Date: 2026-11-03

## Context

With v0.7 the menu bar went beyond File; a command palette, configurable shortcuts, and a
window listing the shortcuts were added. Until then, shortcuts were hard-coded in three
places: `App.tsx` (file, undo, playback), the editor (tool letters, Delete, Esc, Ctrl+A), and
`CanvasView` (Shift+1). The shortcut texts in the menus were also written by hand.

## Decision

1. **A single action list.** Everything the user can run is an `AppAction`
   (`app/src/actions`): ID, label, category, default shortcuts, `run`, optional `enabled`.
   Menus (`buildMenus`), the command palette, and the shortcuts window are generated from this
   list. `AppAction` is a separate concept from `Command`, which modifies the document: when
   an action runs it usually produces one or more `Command`s; undo/redo stays at the `Command`
   level.
2. **The application manages shortcuts.** The editor is created with
   `createEditor(..., { shortcuts: false })`; it does not handle tool letters, Delete, Esc,
   and Ctrl+A, which are defined as actions (`editor.selectAll`, `deleteSelection`,
   `clearSelection`, `setTool`). Only tool-specific keys remain in the editor (panning with
   arrow keys, cancelling with Esc in the Pen tool); these are asked before the action
   mapping.
3. **Shortcut text is layout-independent.** `eventToShortcut` reads letters and digits from
   the physical key (`KeyboardEvent.code`): on a Turkish Q keyboard, Shift+1 becomes "1", not
   "!". Cmd counts as Ctrl. The format is `Ctrl+Alt+Shift+Key`.
4. **What the user changes is stored only as a diff** (`ShortcutOverrides`: action ID →
   shortcuts). If a default changes, users who have not changed it get the new one.
5. **Preferences are in localStorage** (`app/src/preferences.ts`, with the `kare.` prefix):
   shortcuts, panel layout, theme, performance meter, whether the tour has been seen. They do
   not belong to the document and are not written to the file; if storage is inaccessible,
   the app works with defaults.
6. **The command palette is on Ctrl+Space** (not Ctrl+K; user preference). Actions that also
   work while in a text field are marked `global` (Save, Open, Export, palette).

## Consequences

- Adding a new command is a single action registration; it appears automatically in the menu,
  the palette, and the shortcuts window.
- On some systems Ctrl+Space switches the input language (Windows IME, macOS input source).
  If it conflicts, the user can assign the palette to another key from the Keyboard shortcuts
  window.
- Assignments that conflict with the browser's own shortcuts (Ctrl+D bookmark, Ctrl+H
  history) are captured with `preventDefault`; ones the browser does not release, such as
  Ctrl+W and Ctrl+T, can be assigned but do not work.
