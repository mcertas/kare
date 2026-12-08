# ADR 0078 — English only for now

- Status: Accepted
- Date: 2026-12-08
- Changes: [ADR 0062](0062-interface-translations.md) (the Turkish catalog is withdrawn; the
  machinery stays)

## Context

kare shipped a Turkish interface and a Turkish user guide next to the English ones (ADR 0062).
Every interface change needed a Turkish string, and every guide change a Turkish page. The owner
decided to continue in English only for now and to add languages later, starting with a more
detailed English guide.

## Decision

1. **The Turkish catalog and guide are removed** (`packages/app/src/i18n/tr.ts`,
   `trPanels.ts`, `docs/guide/tr/`, the Turkish PDF). They stay in the git history (up to
   commit `cd00472`) as a model for future translations.
2. **The translation machinery stays.** Interface text is still written as `t(...)` and
   `msg(...)`, other packages' text is still shown through `translate`, and the tests still check
   every catalog other than English for missing keys and placeholders, so a new language only
   needs a catalog.
3. **No language choice while there is one language.** The **View → Language** items appear
   again when `LANGUAGES` has more than one entry. A saved choice of a removed language opens
   kare in English, and the system language is no longer used to pick one.
4. **The manual scripts keep a language table** (`build-pdf.mjs`) with English only.

## Consequences

- Turkish users see the English interface.
- Adding a language later: see [Interface translations](../i18n.md).
