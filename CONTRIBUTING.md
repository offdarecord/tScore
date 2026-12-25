# Contributing to tScore

Thanks for helping. tScore is maintained by volunteers for volunteers, so the rules below are
about keeping it **stable, simple and cheap to support**.

Two short pages say what we're aiming for: [product principles](docs/product.md) (who tScore is for,
and what wins when goals clash) and the [threat model](docs/threat-model.md) (what it defends
against).

## Ways to help

- **Report a problem:** use the _Bug report_ issue form and attach the app's "Report a problem"
  zip if you have one. Don't post rider names or photos of cards with names on them.
- **Suggest a feature:** use the _Idea or feature request_ form, or, without a GitHub account,
  tScore's **About → Suggest a feature** or the questions in
  [docs/suggest-a-feature.md](docs/suggest-a-feature.md).
- **Translate tScore:** review or improve a language; see [Translate tScore](#translate-tscore).
- **Request a new card type, label stock or region:** use the matching issue form. Most of
  these become data files in `presets/`, not code.
- **Code and docs:** pick an issue labelled `good first issue` or `help wanted`, or open an
  issue to discuss a bigger change first.

## Getting started

```sh
git clone https://github.com/offdarecord/tScore.git
cd tScore
npm install
npm start
```

No native build tools are needed. Use Node.js 24 LTS (`.nvmrc`).

## Pull requests

- Branch from `main`; open a PR; PRs are **squash-merged**.
- **The PR title must follow [Conventional Commits](https://www.conventionalcommits.org/)**,
  because it becomes the changelog line:
  - `feat: scan desk shows the rider's class`
  - `fix: labels skip the last row on partly used sheets`
  - `docs:`, `test:`, `refactor:`, `perf:`, `build:`, `ci:`, `chore:`
  - Add `!` for breaking changes (`feat!: ...`), e.g. an older tScore can no longer open new
    event files, or the results format changes incompatibly.
- Write the title for a club volunteer, not a developer, where it's user-facing.

### Definition of done (every change)

- TypeScript `strict`; lint and format clean (`npm run check`); no `any` in `core` or `vision`.
- Unit tests for logic; an end-to-end test (`apps/desktop/e2e/`, `npm run test:e2e`) for each
  screen or user journey touched, passing the automated accessibility check.
- New user-facing errors have an entry in the error catalogue (`packages/core/src/errors.ts`):
  a public code (`TS-<AREA>-<NNN>`), what it means and what to do. Run `npm run gen:errors` to
  update the guide's error-code page. Key steps write diagnostic log lines (no rider names in
  diagnostic logs).
- The user guide (`docs/guide/`) changes in the same pull request as the behaviour it
  describes: a new screen gets its section and an entry in `help/topics.ts`, so **Help** and F1
  open it. Write by task, in the desk's words, naming buttons exactly as the screen does.
  Changing a recorded decision means a new ADR in `docs/adr/`.
- A new or changed screen fits in a long language (#310): add it to the walk in
  `apps/desktop/e2e/layout-fit.spec.ts`, which checks every screen in the pseudo-languages
  (en-XA, and en-XL with German-style long words) and in each shipped language, at a 1366 × 768
  laptop and the narrowest window. Fix a misfit with layout (let a row wrap, size a column to its
  heading) before shortening the words; text meant to wrap inside a large button is marked
  `data-may-wrap`. New printed wording (results PDF, card labels) is checked by `output-fit`.
- A new library has a licence that can ship with Apache-2.0 (`npm run check:licences`; see
  [security checks](docs/maintainers/security-checks.md#when-checklicences-fails)), and a
  version at least 14 days old.
- CI green on Windows.

## Wording and translations

Everything a screen says lives in one English message file,
[`apps/desktop/src/locales/en.json`](apps/desktop/src/locales/en.json), and screens show it with
`t('home.newEvent')` (react-i18next). Message keys are type-checked, so a typo fails the build.
Converted screens are listed in `eslint.config.js` (`TRANSLATED`): wording written straight into
their markup fails the lint. Screens are being converted area by area (#64).

- **New wording:** add it to `en.json` under the screen's section, and use `t()`. Plurals use
  i18next's `_one` / `_other` keys with a `count`.
- **Check a screen:** run the app with `TSCORE_TEST_LOCALE=en-XA` (a development build). The
  pseudo-language accents and lengthens every message, so English left in a screen, or text cut
  off when a translation is longer, stands out.
- **Add a language:** see [Translate tScore](#translate-tscore) below.

## Translate tScore

tScore's screens can be shown in Español, Français and Deutsch as well as English. The first
drafts were made by machine, so the most useful help is a **review by someone who speaks the
language and knows trials**. You don't need to write code.

**What to translate.** Every file sits beside its English original:

| What                                                        | English                            | Translation                                   |
| ----------------------------------------------------------- | ---------------------------------- | --------------------------------------------- |
| Screens, results PDF and CSV, big screen, labels and errors | `apps/desktop/src/locales/en.json` | `apps/desktop/src/locales/<lang>.json`        |
| Trials words to keep the same everywhere                    | (none)                             | `apps/desktop/src/locales/<lang>.glossary.md` |
| The user guide (Help, **F1**)                               | `docs/guide/<page>.md`             | `docs/guide/<lang>/<page>.md`                 |
| The guide's error-code page                                 | `packages/core/src/errors.ts`      | `docs/guide/<lang>/errors.json`               |

**Start with the glossary.** Its words (section, lap, clean, dab, observer, minder…) appear on
almost every screen. Agree them first, then check the rest against them. A glossary marked
"awaiting review" has not yet been checked by a native trials speaker. When you have checked it,
say so in your pull request, and change the status line.

**Rules for the message files.**

- Translate the values only. Never change a key, a `{{placeholder}}` or a tag such as
  `<strong>`. You may move them within the sentence.
- Keep the result codes **DNF**, **DNS**, **NC** and **NA**, and error codes like
  **TS-DB-003**, the same in every language.
- Plurals: add the forms your language needs. Spanish and French also use `_many`, and German
  only `_one` and `_other`. French `_one` covers 0 and 1, so write `{{count}}` in it.
- Plain, short words, as in the English. Name buttons exactly as the screen shows them.
- A message you leave out shows in English, never as a blank.

**Rules for the guide.** Copy the English page to `docs/guide/<lang>/` and translate it.

- Keep every heading's English link name by ending it with `<a id="…"></a>`, for example
  `## Vueltas <a id="laps"></a>`. Help opens pages at those names, and the guide tests check
  every one.
- Link to another translated page as `page.md`, and to a page not translated yet as
  `../page.md`. Add "(in English)" in your language after such a link.
- Pictures stay in `docs/guide/images/`: write `../images/picture.png`.
- When the page matches the English, stamp it: `npm run stamp:translation -- es results.md`. This
  writes `<!-- translated-from: … -->` on its first line, a fingerprint of the English page as it
  is now. When someone later changes the English page, `check:translations` lists your page as
  behind English, with the command that shows what changed. Bring it up to date, then stamp it
  again.
- Don't translate `errors.md`: it is made from the error catalogue. Translate
  `docs/guide/<lang>/errors.json` (the page title, intro, area names and each code's title,
  meaning and what to do), then run `npm run gen:errors`. Stamp the codes you translated with
  `npm run stamp:translation -- es errors.json TS-CARD-001 TS-CARD-002` (or no codes, for all of
  them): each keeps a `from` fingerprint of its English wording, and `check:translations` lists
  codes missing or behind English. A code left out shows in English.

**Check your work.**

```sh
npm run check:translations       # keys, placeholders and tags match English; lists what's left
node scripts/gen-errors.mjs --check   # every language's error-code page is up to date
npx vitest run apps/desktop/src/renderer/src/help   # the guide's links and headings
npm run screenshots -- --lang es # the main screens in your language, in docs/media/es/
```

`check:translations` also runs on every pull request, and its summary lists what is not
translated yet in each language. To see every screen with English left over or text cut off,
run a development build with `TSCORE_TEST_LOCALE=en-XA` (the pseudo-language).

**Add a new language.** Copy `en.json` to `<lang>.json` (a two-letter code), translate it, and
add the language to `LANGUAGES` and `LANGUAGE_NAMES` in `apps/desktop/src/shared/i18n.ts`, by
its own name ("Italiano"). Add a glossary beside it, and the language to `installerLanguages` in
`apps/desktop/electron-builder.yml`. Languages written right to left aren't supported yet.

**A translation website?** tScore doesn't use one yet. Edit the files directly in a pull
request, or open an issue and attach your changes. Whether to use a hosted service (Weblate,
Crowdin or similar) is still open: if you would use one, say so in an issue.

## Releasing (maintainers)

Releases are cut with the `/cut-release` Claude Code skill
([`.claude/skills/cut-release/SKILL.md`](.claude/skills/cut-release/SKILL.md)), which can also be
followed by hand. In short:

1. release-please keeps a release PR open (`chore(main): release X.Y.Z`). Only `feat:`, `fix:`,
   `perf:` and `revert:` changes produce one.
2. Just before releasing, reword its changelog entry for volunteers, in `CHANGELOG.md` and the
   PR body. release-please acts as a small GitHub App so that CI runs on the release PR
   ([setup](docs/maintainers/release-app.md)); without it, close and reopen the PR to start CI.
3. When CI is green, squash-merge it. CI builds the installer and attaches it to the GitHub
   Release; check the release has the `.exe`, `.blockmap` and `latest.yml`.

Version 1.0.0 is reserved for the first release that fully replaces spreadsheet scoring at a
club event. Until then versions are 0.x.

## Privacy: never commit

- Real entry lists, rider names, licence numbers, contact or medical details.
- Card photos that show names. Re-shoot cards with a synthetic label instead.
- Scoring workbooks from other products, code extracted from them, or anything copied from
  their layouts or printed designs. tScore implements public trials rules from its own design.
- Third-party videos or images you don't have rights to.

`.gitignore` blocks common spreadsheet and database files, but you are responsible for what
you commit.

## Licensing of contributions

By contributing, you agree that your contribution is licensed under the project licence:
Apache-2.0 for code, MIT for `schemas/`, CC BY 4.0 for `docs/`. No contributor agreement is
needed.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).
