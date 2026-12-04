# ADR 0069 — Desktop app updates itself

- Status: Accepted
- Date: 2026-12-04

## Context

ADR 0068 added an update notice that only linked to the Releases page. The owner decided that the
desktop app should download and install updates itself, and that the installers stay unsigned
(no paid code-signing certificates).

Tauri's updater verifies every update with its own key pair (minisign), unrelated to operating
system code signing: the build signs the update files with the private key, the app checks them
against the public key it was built with. An update that isn't signed with that key is refused.

## Decision

1. **Tauri's updater plugin** (`tauri-plugin-updater`, with `tauri-plugin-process` to restart).
   `tauri.conf.json` holds the public key and one endpoint,
   `https://github.com/mcertas/kare/releases/latest/download/latest.json`; Windows installs in
   `passive` mode (a progress window, no questions).
2. **The build signs updates.** `bundle.createUpdaterArtifacts` makes the update files and their
   signatures; `tauri-action` uploads them with `latest.json` to the release. The private key is
   the repository secret `TAURI_SIGNING_PRIVATE_KEY` (no password; the optional
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` is empty). The key file was generated on the owner's
   computer outside the repository and is never committed. Without the secret the tagged build
   fails, by design: unsigned updates must not be published.
3. **Ask, then install.** The daily check (or **Help → Check for Updates…**) asks the updater
   first. If an update can be installed, the notice offers **Install and Restart**: the download
   progress shows in the notice, then kare restarts into the new version. If the updater isn't
   available for this installation (Linux `.deb` and `.rpm`) or fails, it falls back to the
   ADR 0068 notice with a link to the Releases page.
4. **Installers stay unsigned.** Windows SmartScreen and macOS Gatekeeper keep warning on the
   first install (README explains how to get past it); updates installed by the app don't go
   through that warning again on Windows. macOS apps keep the ad-hoc signature.

## Consequences

- Losing the private key means installed apps can no longer verify new updates: users would
  have to install the next version by hand once, from a build with a new key. Keep a backup of
  the key file.
- The updater's requests are made by the app process, not the page, so the content security
  policy is unchanged; `PRIVACY.md` describes what is downloaded.
- The plugins are not compiled locally; the next tagged build checks them.
