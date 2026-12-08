# History and the library

The **History** panel lists everything you have done in the project, so you can go back several
steps at once. The **Library** keeps layers you want to reuse in all your projects.

## Undo and redo

- Press **Ctrl+Z** to undo the last change and **Ctrl+Y** (or **Ctrl+Shift+Z**) to redo it, or
  click the arrows in the top bar. Hover the arrows to see which change they undo or redo.
- A drag, such as moving a point or turning a bone, is one step, however long it takes.
  Typing in a number field is one step too.

## Go back with the History panel

1. Choose **Window → Toggle History** (**Ctrl+H**). The panel opens at the bottom of the side
   panel.
2. Click an entry to go back to just after that step. **Start** is the project before any change.

<img src="../images/ws-history.png" alt="The History panel" width="299">

The steps below the one you clicked stay in the list (dimmed) until you change something, so you
can still click them to go forward again.

> **Note:** The history belongs to the open project and is not saved in the file. Opening another
> project starts a new history.

## Reuse layers with the library

The library keeps characters, props and other layers for **all your projects**. It is stored in
this browser (or in the desktop app), apart from your project files.

<img src="../images/ws-library.png" alt="The Library panel with one item" width="299">

### Add a layer to the library

1. Choose **Window → Toggle Library**. The library appears at the bottom of the side panel.
2. Select the layer you want to keep in the layer list.
3. Click **Add layer**.

kare keeps the layer with everything in it: its child layers, its animation, the brushes and
textures it uses, and the actions that move it, so a character's smart bones keep working. Each
item shows a small picture of its frame 0.

### Use an item

- Click an item's picture to insert a copy above the active layer. Inserting is one undo step.
- Double-click an item's name to rename it.
- Click **⤓** to export the item as a `.karelib` file, or the trash can to remove it.

### Move your library to another computer

- **Import…** adds items from a `.karelib` file, or every top layer of a `.kare` project as
  separate items.
- Export the items you want to keep: clearing the browser's data for kare empties the library.

## Related

- [Menus and the top bar](menus-and-top-bar.md)
- [Layers basics](../layers/layers-basics.md)

<!-- nav -->

---

[← Commands and keyboard shortcuts](commands-and-shortcuts.md) · [Contents](../README.md) · [Layout and themes →](layout-and-themes.md)

<!-- /nav -->
