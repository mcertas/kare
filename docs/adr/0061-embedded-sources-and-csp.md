# ADR 0061 — Embedded sources only, and a Content Security Policy

- Status: Accepted
- Date: 2026-11-26

## Context

A code and security review (2.21.0) found that a project file could set the `src` of an image,
raster drawing, sound, brush or texture to any string. Package paths (`assets/…`) were turned
into data URLs, but anything else passed validation unchanged. A file from someone else with
`https://…` sources made kare fetch those addresses when opened: the sender learns that the file
was opened (and from which IP address), and a cross-origin image taints the canvas so exports
fail. The web app had no Content Security Policy (CSP), and the desktop app had it switched off
(`csp: null`).

## Decision

1. **Embedded sources only.** The file schema accepts a `src` only if it is a `data:` URL or
   `""` (empty raster drawing): `isEmbeddedSource` in `packages/io/src/schema.ts`. Anything else
   fails validation with a message saying links are not allowed. kare never wrote other values,
   so the file format version stays 9 and no migration is needed.
2. **CSP.** `packages/app/csp.ts` defines one policy: `default-src 'self'`, no inline or
   generated scripts, images, media and `fetch` only from the page itself and `data:`/`blob:`,
   `object-src 'none'`. A Vite plugin adds it as a `<meta>` tag to the built pages only (the
   development server needs inline scripts and live reload). The player page may also connect
   to `https:` for its `?src=` feature. `src-tauri/tauri.conf.json` uses the same policy (a test
   checks they match), plus Tauri's own `ipc:` channel, which is harmless in browsers.
3. **Zod without eval.** Zod 4 tries `new Function` to speed up validation; under the CSP that
   attempt is refused and logged, so `z.config({ jitless: true })` is set in the schema module.
4. **CI supply chain.** Third-party GitHub Actions are pinned to commit SHAs (with the tag as a
   comment). Workflows default to read-only `contents`; only the installer build job may write
   releases.

## Consequences

- A hand-made or third-party file that links to outside images no longer opens; the error names
  the field. Such files must embed their images.
- New features that load from elsewhere (fonts from a web service, remote assets) need a
  deliberate change to `csp.ts`.
- Updating a pinned action means looking up the new commit for its tag.
