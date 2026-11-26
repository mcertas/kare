# ADR 0060 — Desktop installers with Tauri, built only on GitHub

- Status: Accepted
- Date: 2026-11-25

## Context

kare runs in the browser and can be installed as a web app (PWA), or started with `baslat.bat` /
`baslat.command`, which need Node.js. Artists expect a normal installer for their system. The
project owner works on Windows and has no Mac or Linux machine, and wants the installers to
exist only on GitHub, not mixed with the files of the working copy.

## Decision

1. **Shell.** A Tauri 2 shell in `src-tauri/` opens the built web app (`packages/app/dist`) in
   one window, using the system web view (WebView2, WebKit). The app itself is unchanged; it
   only skips the offline service worker when it runs inside Tauri (`__TAURI_INTERNALS__`).
   No native APIs are used yet (capability `core:default`).
2. **Builds only in CI.** `.github/workflows/desktop.yml` runs on a `v*` tag (and by hand) on
   GitHub's Windows, macOS and Linux runners and attaches the installers to that version's
   GitHub release with `tauri-action`: `.msi` and NSIS `.exe`; a universal `.dmg` (Intel and
   Apple Silicon); `.AppImage`, `.deb` and `.rpm`. Build output (`src-tauri/target`,
   `src-tauri/gen`) and the icons, generated from `logo.png` in CI with `tauri icon`, are
   ignored by git. No Rust toolchain is needed on the developer's machine; `Cargo.lock` is
   created in CI.
3. **Version.** `tauri.conf.json` reads the version from the root `package.json`, so the seven
   `package.json` files stay the only place it is set.
4. **Unsigned.** Code signing needs a paid certificate (Windows) and an Apple developer account
   (macOS). The macOS build is ad-hoc signed (`signingIdentity: "-"`) so Apple Silicon Macs can
   open it after **Open Anyway**; the README and release notes explain the first-start warnings.
5. **Scope.** Mobile (Android, iOS) is left out: tablets already install the web app, and iOS
   needs a Mac and a paid account.

## Consequences

- A release now also starts three CI jobs; a failed desktop build does not affect the web app.
- The desktop build can only be tested after a tag is pushed. Opening and saving files in the
  macOS and Linux web views (no File System Access API there) falls back to the file input and
  a download; this is not yet verified and native file dialogs are the planned next step.
- **File → Preview** opens the player with `window.open`; whether the shell opens it in a new
  window is also to be checked on the first release.
- The desktop app's autosave is separate from the browser's (different origin).
- **File association (2.21.2).** The installers register `.kare` (`bundle.fileAssociations`).
  The shell keeps the path it was started with (command line on Windows and Linux, the
  `Opened` event on macOS) and exposes two commands, `launch_file_name` and
  `read_launch_file`, which return only that file, once. The page has no general file access.
  A file opened this way has no File System Access handle, so the first Save asks where to save.
  On Windows and Linux, double-clicking a file while kare is open starts a second window.
