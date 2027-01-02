# tScore: guide for AI assistants and contributors

tScore is an open-source (Apache-2.0) Windows desktop app for scoring motorcycle trials, with
punched-card scanning by USB document camera. It runs fully offline at venues with no internet,
is used by non-technical volunteers, and is maintained by part-time volunteers. Optimise for
**stability, simplicity and low support cost**.

## Read first

- `docs/adr/`: settled decisions. Don't re-argue them; if one must change, write a new ADR that
  supersedes it.
- `CONTRIBUTING.md`: PR rules and the Definition of Done.
- `docs/product.md`: who tScore is for, what wins when goals clash, and what it doesn't do. Read it
  before proposing or designing a feature.
- `docs/threat-model.md`: what tScore defends against and what it doesn't. Read it before touching
  files from outside, IPC, the network, personal details or releases, and before calling something
  a security problem.
- `docs/maintainers/security-standards.md`: the OWASP ASVS and Electron rules tScore is tested against,
  and the test for each. New kinds of file, call or connection add a test and a row.

## Layout

- `packages/core`: event model, scoring, ranking, results. **Pure TypeScript: no Electron, no
  Node-only APIs, no I/O.** Deterministic functions, heavily unit- and property-tested.
- `packages/vision`: card reading. **Pure TypeScript**; must run in Node (bench, CI) and in a
  Web Worker. No OpenCV, no WASM, no native modules (ADR 0003).
- `apps/desktop`: Electron. `src/main` (main process), `src/preload` (bridge), `src/renderer`
  (React + Mantine), `src/shared` (IPC contract).
- `schemas/` (MIT): JSON Schemas, the source of truth for file formats; types are generated from them.
- `presets/`: regional data (class lists, rulesets, label templates, card profiles).
- `fixtures/`: anonymised test data only.
- `.claude/skills/`: maintainer workflows.

## Commands

- `npm install`, `npm start` (dev app), `npm test`, `npm run check` (lint + format + types + tests),
  `npm run test:e2e` (launch the real app with Playwright, incl. an axe accessibility check),
  `npm run dist` (Windows installer).
- Run `npm run check` before declaring work done, and `npm run test:e2e` when any screen changed.
- Every screen or user journey gets an end-to-end test in `apps/desktop/e2e/` that clicks through
  it, plus the axe check. Features not built yet use `ComingSoonButton`, never a bare disabled
  button.

## Reuse before you build

Before writing any UI element, search `apps/desktop/src/renderer/src/` for one that already
does the job, and use it. Don't write your own button, header, alert or wizard footer.
If nothing fits, make it shared (renderer root, documented here and in
`docs/design-system.md`) rather than local to one screen. Lint enforces some of this (see Lessons).

| Need                                                              | Use                                              |
| ----------------------------------------------------------------- | ------------------------------------------------ |
| Leave a screen ("← All events", "← Card types")                   | `BackButton` (`to` names a sub-screen's parent)  |
| Previous / next step in a wizard                                  | `StepButtons`                                    |
| A main button that shows progress, then what's next               | `ProgressButton`                                 |
| Tabs                                                              | Mantine `Tabs` with `GlidingTabsList`            |
| A button that goes to Entry Place (shows their logo)              | `EntryPlaceButton`                               |
| A button that brings in an entry list file (spreadsheet mark)     | `EntryListButton`                                |
| A feature not built yet                                           | `ComingSoonButton`                               |
| Show an `AppError` to the user                                    | `ErrorAlert`                                     |
| Show a box's key beside its label (Lap `L`)                       | `KeyLabel`                                       |
| Mark a required box with no field label (table header)            | `RequiredMark`                                   |
| Warn before leaving with unsaved changes                          | `useUnsavedChanges` / `useLeave` (`unsaved.tsx`) |
| Help button or link to a guide page                               | `HelpButton` / `HelpLink` (`help/Help.tsx`)      |
| Penalties on laps that stop counting: move them, or the desk does | `PenaltyMove`                                    |
| Remind the desk just before a job (moving picture, tips)          | `Reminder`                                       |
| Tips with icons beside a moving picture, inside a screen          | `ReminderPicture` / `ReminderTips` (`Reminder`)  |
| A card type's blank card, small, to match by eye                  | `CardPicture` (`cards/CardPicture.tsx`)          |
| Card types the camera could mix up: why, and the fix              | `LookAlikes` (`cards/LookAlikes.tsx`)            |
| Event screen frame and sidebar                                    | `EventNav` / `EventMain` (`EventShell.tsx`)      |
| Take a row out of a list (a class, an official)                   | `RemoveButton`                                   |
| Show a date                                                       | `formatDate` (`format.ts`)                       |
| Show a class's line colour (green line, white line…)              | `LineSwatch`, beside words naming the colour     |
| Keep a line the app said ("Saved…"), or show an error's words     | `useWords` / `errorWords` (`words.ts`)           |
| Words on screen                                                   | `t('…')` with a key in `locales/en.json`         |
| Sizes, colours, radius, fonts                                     | Mantine props and tokens in `theme.ts`           |

The page `docs/design-system.md` describes how screens look (layout, spacing, wording, reference
screens), and `docs/design-principles.md` says what makes one good to use, with the design choices
already settled. Read both before building or restyling a screen.

## Conventions

- TypeScript `strict`; ES modules; no `any` in `core`/`vision`.
- In `packages/*`, use `.js` extensions on relative imports.
- **Electron security baseline (ADR 0010):** context isolation on, Node integration off,
  sandboxed renderer, no remote content, strict CSP. New IPC goes through `src/shared/ipc.ts`
  first; main validates the sender of every message. Never expose `ipcRenderer` or Node APIs
  to the renderer.
- **UI (ADR 0009):** Mantine components only; tokens in `theme.ts`; keyboard-first (show the
  key on the button); undo rather than "Are you sure?" for reversible actions; plain
  Australian English; designed empty/loading/error states.
- **Data (ADR 0005, 0007):** one SQLite file per event; scores are versioned, never updated in
  place; every data change writes an `audit_event`. A score edit stores a reason if one is given,
  but the desk isn't asked for one (ADR 0007, amended). Removing a card does ask (ADR 0021).
- **Errors and logs (ADR 0012):** user-facing errors get an entry in
  `packages/core/src/errors.ts` (internal name → public `TS-<AREA>-<NNN>` code, meaning, fix);
  `npm run gen:errors` regenerates `docs/guide/errors.md`. The diagnostic log never contains
  rider names (numbers and ids only).
- **User guide:** `docs/guide/*.md` is shown on GitHub and built into the app's Help panel
  (offline). Update it with any behaviour change; `help/topics.ts` maps each screen to its page.
  GitHub-style links and `> [!TIP]` callouts work in both places.
- **Commits/PRs:** Conventional Commits PR titles (`feat:`, `fix:`, `docs:` …); squash merge;
  never push to `main`; work on a branch and open a PR.

## Privacy and IP rules (hard rules)

- **Never commit or send to outside services:** real entry lists, rider names, licence
  numbers, DOB/address/phone/medical data, card photos showing names, third-party videos.
- **Never read from, copy from, or reference paths in the private planning folder** (anything
  under a OneDrive `Trials` directory, or folders named `samples/` or `reference/` outside this
  repo) unless the maintainer explicitly asks, and even then never copy its data files here.
- **Never copy** code, formulas, VBA, sheet layouts or printed designs from any commercial
  scoring workbook. Implement public trials rules from our own design.
- Fixtures must be anonymised (synthetic names, re-shot cards with synthetic labels).
- Importers read only name, class, club, machine (make and model), number, competitive and licence no. Never VIN or engine no.

## Domain quick reference

- Score values (default ruleset): 0 clean, 1/2/3 dabs, 5 fail.
- Ranking within class: competition status (competitive → No Award → non-competitive), then total ascending
  (descending for gate trials), then most 0s, 1s, 2s, 3s, fewest 5s, then ride-off.
- Row decoding: 1 hole = that value; all-but-one holes = the unpunched value (`INVERSE`);
  0 holes = `NO_PUNCH`; otherwise `MULTI_PUNCH`. A missed section is always flagged, never
  auto-scored. A wrong auto-accept is the expensive error; unnecessary reviews are cheap.
- Gate trials (ADR 0018, `section_rule: sum_of_gates`): a row scores the sum of its punched gates
  (0 to 11 on a 0/1/2/3/5 card), with no inverse correction; highest total wins; ties by most 11s
  down. A gate card never saves by itself, and a missed section may be scored 0, never 5.
- Two laps on one card (ADR 0020, `event.laps_on_card: 2`, off by default): lap 2 is punched on
  the rows after lap 1; each lap is still stored as its own card, both saved in one transaction.
  A lap 2 punch on lap 1's row, or an empty lap 2, always goes to a person.
- Rider numbers never move once issued; withdrawn numbers are never reused.

## Lessons

Mistakes that have happened, turned into rules so they don't happen again. **When a mistake is
caught, add a line here** (run `/add-lesson`): what to do, the issue or PR that taught it, and
what enforces it. Prefer a lint rule or test over a rule that relies on being read. Keep each
line short; merge lines that say the same thing.

- **One back button.** Leaving a screen is always `BackButton`; never build a "Back" or "← All
  events" button by hand; a finishing button says "Done". (#157, #427; e2e `back-button.spec.ts`;
  lint bans a `Button` with `onClick={onBack}` unless its label is a `….done` key)
- **One wizard footer.** Step-by-step screens use `StepButtons` ("Previous step" / "Next step"),
  not their own buttons with their own labels. (#340; lint: raw `<button>` banned, e2e)
- **No raw HTML buttons or one-off styles.** Use Mantine's `Button`, `ActionIcon` etc., and
  Mantine size/colour props or `theme.ts` tokens instead of pixel or hex values in `style`.
  Status colours are `var(--ts-…)` from `theme.ts` (ok, warn, error, info…). (#340, #342; lint
  `no-restricted-syntax` bans raw `<button>` and hex colours in the renderer; the only exceptions
  are the camera's black background and drawings of real objects, each with its reason.
  Pixel margins and padding in `style` are banned too: Mantine `p`/`m` props instead, #342.)
- **Look for an existing component before writing one.** Copies drift apart. (#340; CI `jscpd`
  duplicate check: lower its `threshold` in `.jscpd.json` when clones go, never raise it)
- **Screens that change on purpose update their pictures on purpose.** A screenshot test
  failing means a reference screen changed: check the diff, then
  `npx playwright test e2e/visual.spec.ts --update-snapshots` on Windows. (#340)
- **Refresh the tour's pictures before every release that changes a screen.** Run
  `npm run screenshots`, check each picture in `docs/media/`, and merge them with
  `docs/media/tour-checked.json` before the release PR, after the last screen change; don't
  guess whether the tour's screens changed. (#350; `scripts/tour-check.mjs` in the release PR's
  required check)
- **PR titles:** after `feat:` / `fix:` the description starts lower-case, or the PR-title check
  fails. (`pr-title.yml`)
- **Tests run on Windows and macOS.** e2e assertions never mention a platform's words (e.g.
  "Ctrl", "Explorer"); use the app's own `isMac` text. (macOS CI jobs)
- **Help text goes under the box**, never between label and box. (scorer review 25 Nov 2026;
  `theme.ts` default)
- **Run `npm run test:real-cards` before merging any change to the card reader.** CI can't see real
  cards, and a glare fix that passed CI took a clipped hole as a score. Nothing that makes marks
  fainter may clear a row that showed two. (#534; `row-blacks.test.ts`, docs/maintainers/real-cards.md)
- **One press of a button is one transaction.** Check every field first; more than one store write in
  a handler goes in `store.together()`. (#603; `events.test.ts`, `kill.test.ts`)
- **A busy flag is cleared in a `finally`** whose `try` starts on the next line, or one failure blocks
  the job until a restart. (#602; `save-results.test.ts`)
- **Never drop an error's reason in the main process.** Log it, or say in the `catch` why it needn't
  be; log a place by its kind, never its path. (#604; lint `tscore/catch-says-why`)
- **The main process has shared helpers too:** `chooseFile` / `chooseSave` (`dialogs.ts`) for the
  laptop's file windows, `safeName` (`file-name.ts`) for a file's name, `todayIso` (`today.ts`), and
  `t()` for every word, file names included. (#605, #606; lint bans `dialog.showOpenDialog` elsewhere)
- **Named keys come from `keys.*`:** `<Kbd>{t('keys.enter')}</Kbd>`, never `<Kbd>Enter</Kbd>`. (#605;
  lint, e2e `language.spec.ts`)
- **Keep messages, not finished words.** Text kept in state, or sent ready-made by the main process,
  stays in the old language after a language change: use `useWords`, send a `WordsRef`, or ask again
  when the language changes. (#310; lint bans `setX(t('…'))`, e2e `language.spec.ts`)
- **A shortcut key is drawn, never written in brackets.** Not "Undo (Ctrl+Z)" on a visible label:
  `Kbd` in a button's `rightSection`, `KeyLabel` beside a box's label. (#617; `i18n.test.ts` checks
  every language's messages)
- **Never move the cursor on a timer.** A `setTimeout` runs late on a slow laptop, so keys go in the
  wrong box: move it in a `useLayoutEffect`, as the change is drawn. (#627; e2e `manual.spec.ts`)
- **Only a change is refused while results are final.** In `EventStore`, a method that only reads never
  calls `#assertOpen()`, or a final event can't be saved as a file or shared. (#633; `move.test.ts`,
  e2e `final.spec.ts`)
