# ADR 0067 — Desktop app: system file windows

- Status: Accepted
- Date: 2026-12-03

## Context

The desktop app (ADR 0060) runs kare in the system web view. On Windows that is WebView2,
which has the File System Access API, so Open and Save worked as in Chrome. On macOS (WKWebView)
and Linux (WebKitGTK) there is no such API: Open fell back to the file input, and Save, Export
and library export fell back to a browser download, which these web views don't do reliably.
Users on those systems could not save their work to a file.

## Decision

1. **Use Tauri's dialog and file system plugins on every desktop system**, not only where the
   web API is missing: one code path, the same behavior everywhere, and it can be tried on
   Windows. The browser version is unchanged.
2. **Only picked files are reachable.** The dialog plugin adds the chosen path to the file system
   scope; the capability grants `fs:allow-read-file`, `fs:allow-write-file` and
   `fs:allow-stat` without any static scope, so the page can read and write only files the user
   picked in a window during this run.
3. **Remember the path.** A project opened or saved through a window keeps its path
   (`ProjectFile.path`, also stored with the autosave); Ctrl+S writes there. After a restart the
   path is no longer in scope, the write fails, and Save asks where to save, like a browser
   asking for permission again.
4. **Sizes are checked before reading** (`stat`), with the same limits as in the browser.
5. Exports and library items go through `saveBlob`: a save window on the desktop, a download in
   the browser.

## Consequences

- The Rust shell adds `tauri-plugin-dialog` and `tauri-plugin-fs`; it is only compiled on GitHub,
  so it is first checked by the release build.
- A file opened by double-clicking still has no path the page may write to (it is read by the
  shell's own command); its first Save asks where to save.
- Imports (images, SVG, PSD, sound) keep using the file input, which works in all web views.
