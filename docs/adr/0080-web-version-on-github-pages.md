# ADR 0080 — The browser version on GitHub Pages

- Status: Accepted
- Date: 2026-12-08

## Context

kare runs in the browser, but until now a visitor had to install the desktop app or run kare
from the source folder to try it. To introduce kare to new users (README, AlternativeTo and
similar sites), the owner asked for a version that opens from a link. kare has no server of its
own and keeps projects in the browser, so a static host is enough.

## Decision

1. **GitHub Pages** serves the production build at `https://mcertas.github.io/kare/`. The
   `Web version` workflow (`.github/workflows/pages.yml`) builds and publishes it on every push to
   `main` and on request. `main` is pushed when a version is released, so the site follows the
   released version.
2. **A sub-address:** the site lives under `/kare/`. The build reads `KARE_BASE` (default `/`) as
   Vite's `base`; code that names its own files (the top bar icon, the service worker, the player
   window) uses `import.meta.env.BASE_URL`; the web manifest uses relative paths, and the service
   worker finds its root page from its own scope. The desktop app and local builds keep `/`.
3. **Nothing changes in privacy:** projects, autosave and settings stay in the browser. GitHub
   sees the requests for kare's program files, as for any website; PRIVACY.md says so.

## Consequences

- New users can try kare with one click; the README and other sites link to it.
- Each site address has its own browser storage, so the online version's autosave is separate
  from the desktop app and from a local `pnpm dev`.
- The repository's Pages setting must be **GitHub Actions** for the workflow to publish.
