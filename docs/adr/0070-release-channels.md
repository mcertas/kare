# ADR 0070 — Stable and beta release channels

- Status: Accepted
- Date: 2026-12-07

## Context

Since ADR 0069 the desktop app installs updates itself, so every tagged version reaches every
installation within a day. The roadmap (section 3.5) planned separate channels so that new
features can be tried before everyone gets them. kare has no web deployment; the channels are
about the desktop app and its GitHub releases.

## Decision

1. **Two channels, told apart by the tag.** Stable releases are tagged `vX.Y.Z`; betas are
   tagged `vX.Y.Z-N` (`v2.26.0-1`, `v2.26.0-2`, …), with the same version in the seven
   `package.json` files. The beta number is digits only because Windows' MSI installer refuses
   any other pre-release name. A beta is older than its stable release (`2.26.0-3 < 2.26.0`).
   The interface shows `2.26.0 beta 3`.
2. **Betas are GitHub pre-releases.** `desktop.yml` marks a release as pre-release (and adds
   "(beta)" to its name and a warning to its notes) when the tag contains `-`. GitHub never makes a
   pre-release the "latest" release, so the stable update address in `tauri.conf.json`
   (`releases/latest/download/latest.json`) keeps pointing at the newest stable version and
   installations on the stable channel never see betas. Every release still gets its own signed
   `latest.json`.
3. **The beta channel is opt-in.** **Help → Toggle Beta Updates** stores the channel in the
   app's storage (default stable). On the beta channel the update check lists recent releases
   from the GitHub API, picks the newest non-draft one (betas included), and, if it is newer than
   the running version, passes its tag to the desktop shell. The shell command
   `check_release_update` accepts only kare's tag format, builds the address
   `releases/download/<tag>/latest.json` itself and checks it with the updater (same public key);
   `install_release_update` downloads and installs it, reporting progress. The page never chooses
   an address. Linux `.deb`/`.rpm` installs fall back to the Releases page notice as before.
4. **No downgrades.** Turning the beta channel off keeps the installed beta; the next stable
   version (which is newer) replaces it.
5. **File format.** A beta may write the next `formatVersion`; that format is frozen once a beta
   has shipped it, so files saved with a beta keep opening in later betas and the stable release
   (docs/file-format.md, "Release channels").
6. **Desktop shell check.** `desktop-check.yml` runs `cargo check` on every push that changes
   `src-tauri`, so Rust errors show before a tag (2.25.0 failed only at tag time).

A `dev` channel (a build per commit) from the roadmap is not added: builds are made only for
tagged versions.

## Consequences

- Releasing a beta: set the version to `X.Y.Z-N`, tag `vX.Y.Z-N`, push. Releasing stable is
  unchanged.
- The beta check uses one more GitHub API request (unauthenticated, 60 per hour per address),
  described in `PRIVACY.md`.
- RPM and the other bundle formats have not yet built a pre-release version; the first beta tag
  checks them.
