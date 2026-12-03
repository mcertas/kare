# ADR 0062 — Interface translations with English source text as the key

- Status: Accepted
- Date: 2026-12-03

## Context

kare's universal language is English, and local languages were planned as translations
(CLAUDE.md). The first one is Turkish. The interface text lives in about 70 React components,
in the action list (menus, command palette, shortcuts), and in the DOM-free packages: tool
names and hints (`tools`) and the undo history labels (`core`). Those packages must stay free of
the app and of any translation machinery.

## Decision

1. **The English text is the key.** Code keeps its English text and wraps it:
   `t("Save")`, `t("Saved {file}.", { file })`. A language is a flat catalog from English text
   to translated text (`packages/app/src/i18n/tr.ts`). A missing entry shows the English text,
   so an untranslated string never breaks anything. No library is added.
2. **Text from other packages is translated where it is shown.** `core` and `tools` keep
   producing plain English (`Add layer`, `Pencil`, `Choose a fill color first.`). The app calls
   `translate(text)` when it displays them: an exact catalog match first, then catalog keys with
   `{placeholders}` used as patterns (`Apply pose "{name}"`). Action labels and menu titles are
   data too and are translated the same way.
3. **Constant lists** (button labels in module-level arrays) mark their text with `msg("…")`,
   which returns it unchanged; it is translated with `t(...)` when rendered.
4. **Switching.** The language is a preference (`kare.language`); without one, a Turkish
   browser or system gets Turkish and everything else English. _View ▸ Language_ switches at
   once: `App` subscribes with `useLanguage()`, and since components are not memoized, the whole
   tree re-renders with the new text. Language names are always written in their own language.
5. **A test keeps the catalog complete.** It collects the first argument of every `t(...)` and
   `msg(...)` call in `packages/app/src`, plus every tool name and hint, and fails on keys
   without a Turkish entry, or entries whose placeholders differ from the key.

## Consequences

- Changing an English text changes its key: the test then names the missing Turkish entry and
  the old entry stays unused until removed.
- Undo labels from `core` are not checked by the test (they are not `t(...)` calls); a new
  command label shows in English in the History until it is added to the catalog.
- Default names that `core` gives new items (`Layer 1`, `Scene 2`) are document data and stay
  English.
- Documentation, examples and the file format stay English (ADR not needed for those; see
  CLAUDE.md).
