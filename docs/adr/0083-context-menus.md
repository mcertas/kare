# ADR 0083 — Right-click menus everywhere, from one menu host

- Status: Accepted
- Date: 2026-12-16

## Context

Until 2.27 only the timeline had a right-click menu. Trying kare as an animator showed that many
commands exist but are hard to find: they sit in the side panel, in a menu or on a shortcut far from
the thing they act on. The owner asked for right-click menus in every area.

## Decision

1. **Menus are plain data.** Pure functions in `packages/app/src/menus` build the rows of an area
   (`MenuCommand`, `MenuGroup` for a submenu, headings, separators). They get a `MenuEnv` (stores,
   editor, clipboard, layer operations, application actions), so they are tested without a browser.
2. **One host shows them.** `MenuHost` wraps the app; a component calls `useMenu().open(event, label,
build)`. Only one menu is open at a time. Application actions are added with `env.action(id)` and
   show the user's current shortcut.
3. **What is under the pointer** on the canvas comes from `Editor.pick` (tools package, no DOM): the
   point, line or fill of the active layer, a bone, a key of the motion path, and every layer drawn
   there (`layersAt` in core).
4. **Rules.** Right-clicking selects what is under the pointer first; if it is already selected, the
   whole selection stays. Rows that can't do anything now are left out instead of greyed, so menus
   stay short. Delete comes last. Right-clicking never changes the document or the active layer on
   the canvas; another layer's drawing is offered as "Select layer".
5. **Not only the mouse.** The Menu key and Shift+F10 open the menu; arrow keys, letters, Enter and
   Esc work in it. A long press (550 ms, without moving) does the same on a touch screen; iPad
   browsers don't send a `contextmenu` event, so the host makes one. A drawing the finger started is
   cancelled. The pen's side button still pans the canvas.
6. **The browser's own menu** (Reload, Back…) no longer opens over the app; it stays in text fields
   and on selected text.

## Consequences

- A new panel gets a menu by writing one function.
- Menu rows must call the same commands as the panels and menus, so undo and shortcuts stay the
  same.
