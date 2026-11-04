# ADR 0007 — Platform strategy (web, PWA, desktop, mobile)

- Status: Accepted
- Date: 2026-10-30

## Context

kare is being developed as a web application; later it is wanted as an installed application
on Windows, macOS, Linux, iPad, and Android.

## Decision

1. **Now: PWA.** A web app manifest, a `.kare` file association (`file_handlers` +
   `launchQueue`), and a network-first service worker in the built version. No additional
   framework is needed.
2. **Desktop after 1.0: Tauri** (Rust backend, the operating system's web view). Electron is
   the fallback option (the same Chromium everywhere, but a large installation).
3. **Mobile (iPad/Android):** packaging (Capacitor or Tauri 2) is easy; the real work is the
   touch interface, which is after 1.0 in the roadmap.
4. **Rules to preserve portability:**
   - `core`, `geometry`, `tools`, and `io` stay independent of the browser.
   - Browser-specific work lives in separate, replaceable modules: `app/src/files.ts` (file
     open/save), `app/src/autosave.ts` (IndexedDB), `app/src/export/` (WebCodecs, canvas).
     In the desktop version, operating-system equivalents are written in their place.
   - Input is always received through pointer events; pen and touch screen come through the
     same path as the mouse.
5. **The service worker is only in the built version.** Because the development server serves
   modules at different addresses on every change, the cache was mixing code from different
   times; in development, old registrations are removed.

## Consequences

- The installed PWA works with file association on platforms supported by Chrome/Edge. Since
  Safari on iPad has limited support for file association and WebCodecs encoding, the full
  experience awaits native packaging (Tauri/Capacitor).
- The application is not yet published on a server; the installed PWA is installed once from
  the `pnpm app` server on this computer and then runs from the cache.
