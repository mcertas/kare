# ADR 0018 — File format frozen for 1.0

- Status: Accepted
- Date: 2026-11-04

## Context

kare 1.0 is the first release meant to be handed to other people. Their projects must keep
opening in every later 1.x release, and a project saved by a newer 1.x should not be damaged
when someone opens it in an older one. Until now the format changed with almost every minor
release (formats 1–8, v0.6–v0.14), each time with a migration. The roadmap's acceptance
criterion for 1.0: every sample file since v0.6 opens in 1.0.

## Decision

1. **Format 8 is the kare 1.0 file format.** `FORMAT_VERSION` stays 8 for the whole 1.x
   series.
2. **1.x may only add what older 1.x readers can ignore:** new optional fields on existing
   objects, with a default that reproduces the old behavior. Older readers keep unknown fields
   when saving (the schema uses loose objects), so nothing is lost on a round trip. Existing
   fields never change meaning, type or unit, and no new field becomes required.
3. **Anything an older reader cannot ignore is a breaking change:** a new layer type, a new
   required field, a changed meaning. It bumps `formatVersion` (with a migration, a test and
   an entry in `docs/file-format.md`) and is released only in a new major version (2.0).
   Older versions refuse such files with the existing "saved with a newer version of kare"
   message instead of misreading them.
4. **Migrations are kept forever.** The chain from format 1 to the current format is never
   shortened.
5. **Real sample files guard the promise.** `packages/io/test/fixtures/` holds one `.kare` and
   one `.json` file per format version, each produced by the release that first wrote that
   format, using that release's own code (`packages/io/fixtures/make-fixtures.mjs` checks the
   release tag out into a temporary git worktree and runs `generate-fixture.mjs` there). The
   tests open every file, migrate it, render every few frames, save it again and check that
   it reopens unchanged and that its features (bones, switch, audio, actions, brushes, warp)
   are still there. A release that bumps the format adds its own sample file.
6. **Opening never crashes.** Corrupt input (empty, truncated zip, invalid JSON, wrong types)
   returns a readable error, and anything that passes validation must render; a seeded fuzz
   test damages a sample file hundreds of times to check both.

## Consequences

- New features in 1.x must be designed as optional additions, or wait for 2.0.
- The schema stays the single source of truth for what a valid file is; it is loose so that
  newer optional fields survive in older versions.
- Generating sample files needs the release tags and a network-free `pnpm install`
  (`--prefer-offline`) per tag; it is run by hand, only when the format changes.
