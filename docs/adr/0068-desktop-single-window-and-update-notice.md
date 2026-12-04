# ADR 0068 — Desktop app: one window and an update notice

- Status: Accepted
- Date: 2026-12-04

## Context

Two things were missing from the desktop app (ADR 0060):

- On Windows and Linux, double-clicking a `.kare` file while kare was open started a second
  copy with its own window and its own autosave slot. macOS already sends the file to the
  running app (the `Opened` event).
- Nothing told users that a new version was out; they had to look at the Releases page.

Installing updates automatically needs Tauri's updater, which requires a signing key pair for
the update files whose private half lives in the GitHub repository's secrets. That is the
owner's decision and setup, separate from signing the installers themselves (paid certificates).

## Decision

1. **One instance.** `tauri-plugin-single-instance` (registered first) forwards a second launch
   to the running app. If its command line names a project file (relative paths resolved against
   the second launch's folder), the path is stored as the launch file and the page gets the same
   `launch-file` event macOS already uses, so the file opens through the existing code path
   (`read_launch_file`, one file, read once). The main window is restored and focused either way.
2. **An update notice, not an updater.** Once a day at most, the desktop app asks GitHub's API
   for the latest release (`/repos/mcertas/kare/releases/latest`). If it is newer, an info notice
   says so with a **Download** button that opens the release page in the system browser. **Help →
   Check for Updates…** asks at once; **Help → Toggle Automatic Update Check** turns the daily
   check off. The browser version never asks (it is always the version being served).
3. **Narrow permissions.** The shared content security policy (web and desktop are identical,
   `packages/app/csp.ts`) allows one outside address, `https://api.github.com`, for
   `connect-src` only; the test fails if any other `https` address appears. The opener plugin may
   open only `https://github.com/mcertas/kare/releases/*`, and the page checks the address
   before asking. The request carries nothing but the usual browser headers; `PRIVACY.md` says
   so.

## Consequences

- The first network request of kare's own. It is easy to turn off and disclosed; the browser
  version still makes none.
- Neither plugin is compiled locally (as with ADR 0060); the next tagged build checks them.
- A real updater (download and install) can replace the notice later if the owner adds a key
  pair; the notice code would then become the fallback for systems the updater doesn't cover.
