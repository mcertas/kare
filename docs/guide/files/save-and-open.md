# Save and open projects

kare keeps your work safe in two ways: **autosave** keeps the open project in the browser (or the
desktop app) all the time, and **project files** keep it for good, to move it to another computer
or share it.

## Autosave

kare saves the current project in its own storage while you work. If you reload the page, close the
window or the browser crashes, your work is back the next time you open kare. The top bar shows when
it was last kept, for example "Saved in browser · 14:05".

<img src="../images/ws-topbar.png" alt="The file name and the autosave status in the top bar" width="1400">

Autosave is a safety net, not a file: it holds only the open project. To keep a project, save it as
a file. **File → New** starts a new project; kare asks first if there are unsaved changes.

> **Note:** Each browser, and each address kare runs at, has its own autosave. The desktop app has
> its own too.

## Project files

| File      | What it is                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| **.kare** | The normal project file: one package that holds the project with its images, sounds and brushes                  |
| **.json** | The same project as a single text file, with everything embedded. Handy for reading the project with other tools |

Both open in kare and in the player.

## Save a project

- **File → Save** (**Ctrl+S**) saves the project.
- **File → Save As…** (**Ctrl+Shift+S**) saves it under a new name.

The top bar shows the file name; a **•** after it means there are unsaved changes.

How saving works depends on where kare runs:

- **Desktop app:** Open, Save and Export use the system's own file windows. **Ctrl+S** saves over the
  same file until you close kare; after reopening, the first Save asks where to save again.
- **Chrome and Edge:** you choose where to save the first time (as `.kare` or `.json`), and **Ctrl+S**
  then saves over the same file, also after you reload the page (the browser may ask once to allow
  it).
- **Other browsers:** saving downloads a new `.kare` file each time, named after the project. To get
  a `.json` file, use **File → Export…** and choose **Project (.json)**.

## Open a project

Choose **File → Open…** (**Ctrl+O**) and pick a `.kare` or `.json` file. In the desktop app you can
also double-click a `.kare` file.

Files from every earlier kare version open and are updated automatically. If a file is damaged, kare
tells you what is wrong with it instead of opening a broken project.

## Related

- [Export](export.md)
- [Troubleshooting](../help/troubleshooting.md)

<!-- nav -->

---

[← Lip sync](../frame-by-frame/lip-sync.md) · [Contents](../README.md) · [Import artwork →](import-artwork.md)

<!-- /nav -->
