# tScore design system

How tScore's screens look and read, so every screen feels like the same app. ADR 0009 sets the
stack (React + Mantine) and the hard requirements; this page is the working detail. The weekly
consistency review and `/add-lesson` compare screens against it. When a screen and this page
disagree, fix the screen, or change this page on purpose in the same pull request.

## Who it's for

Volunteers in a tent: daylight glare, cold hands, a queue of riders, often a borrowed laptop.
So: high contrast, big targets, plain words, the keyboard always works, and nothing that asks
"Are you sure?" when undo would do.

## Principles

For when no rule below fits: the twelve [design principles](design-principles.md), drawn from industry
guidance, with the choices already settled. Every main screen is reviewed against them once a month.
What tScore chooses first when things clash is in [product principles](product.md).

Before changing where things sit on a screen, show the maintainer a mock-up.

## Reference screens

These pictures are the bar. They're the screenshot tests' baselines
(`apps/desktop/e2e/visual.spec.ts-snapshots/`), so they always show the app as it is on `main`.

| Screen                  | Shows                                                                     |
| ----------------------- | ------------------------------------------------------------------------- |
| `home-win32`            | A screen with no event: title, a row of actions, one section in a `Paper` |
| `card-types-win32`      | A sub-screen: `BackButton` above the title, intro line, sections          |
| `card-from-photo-win32` | One picture to work on, its settings beside it, one primary button        |
| `event-setup-win32`     | An event screen: sidebar, title, form fields in a `Paper`                 |
| `riders-win32`          | An event screen with actions and a designed empty state                   |
| `results-win32`         | Actions to the right of the title, disabled until there's something       |

## Layout

- **Screen title:** `Title order={2}` (event screens: `order={1}` in `EventMain`), with one
  dimmed intro line underneath (`Text c="dimmed"`) saying what the screen is for. The Scan desk
  is the exception: its status line says what to do with each card, and the height goes to the
  camera's picture with the reading drawn as the card beside it.
- **Leaving a screen:** `BackButton`, top left, above the title. Never a "Back" elsewhere. After
  the last step, a finishing button says "Done" (not "Back to card types"). The one other way out
  is Camera setup's "Skip for now", for leaving the check from any step. Lint refuses any other
  `Button` whose `onClick` is `onBack` (#427).
- **Sections:** `Paper withBorder radius="md" p="lg"`, headed by `Title order={3} size="h4"`.
- **Spacing:** Mantine's scale only (`xs` `sm` `md` `lg` `xl` on `gap`, `p`, `m`…). Screens
  stack sections with `Stack gap="lg"`, and fields with `gap="md"`. No pixel margins or padding
  in `style` (lint stops them, #342): use Mantine's `p`/`m` props, or `Box component="ul"` for a
  bulleted list (`m={0} pl="lg"`). A drawing of a real object (`CardPreview.tsx`) is exempt.
- **Width:** forms and wizards are capped (`maw`) so lines stay readable; tables may be full width.
- **Set once on a laptop** (language, size, Light or Dark): under **Display** in the top bar
  (`DisplayMenu`), not on show on every screen.
- **Settings a club rarely changes** fold into one line that says what they're set to, with a button to
  open them. The line opens by itself when one of them is wrong (**More settings** on Event setup).
- **Before the event, the side menu runs in working order.** A step that's done gets a tick. What's
  left is a plain count, never a warning, as a club may skip a step. After a step, the screen's green
  message offers the next one.
- **Several things to decide on one card** come up one at a time, large, with what's been decided in
  view above (the Review queue).
- **Wizards:** a `Stepper`, one step at a time in a `Paper`, `StepButtons` ("Previous step" /
  "Next step") underneath; the last step's forward button says what it does ("Done", "Save").

## Buttons

- **One primary (filled) button per screen or section**: the thing most people do next.
  Others are `variant="default"`. `variant="light"` is for navigation (`BackButton`, Help).
  `variant="subtle"` for minor actions inside a section ("Skip for now").
- **When there's an order to do things in, only the next one is filled.** On Results, that's **Mark
  results final…** once every card is in, then **Save results…**.
- **Labels are verbs or destinations,** in sentence case: "Save this reading", "Add an
  official", "← Card types". "…" when the button opens a dialog or asks for more.
- **Taking a row out of a list** is a `RemoveButton`: grey, and red once it's pointed at, so a
  column of them isn't the loudest thing on the screen.
- **Keys:** a desk action shows its key on the button (`Kbd`, never the key in brackets in the
  label), and the key works anywhere on the screen. Key names come from `keys.*`. A box or choice
  with its own key shows it beside its label with `KeyLabel`.
- **Goes to Entry Place:** `EntryPlaceButton`, which puts Entry Place's logo mark beside the
  words. Entry Place allowed this use only, so the logo goes nowhere else.
- **Brings in an entry list file:** `EntryListButton`, with a green spreadsheet mark, so it pairs
  with the Entry Place button beside it. On Riders, Entry Place comes first.
- **Not built yet:** `ComingSoonButton`. Can't be used right now: disabled, with the reason
  shown nearby.

## Words

- Plain Australian English, in the desk's words ("card", "section", "dab", "rider"), never the
  code's ("record", "entity", "payload").
- Everything on screen comes from `locales/en.json` via `t()`. The same thing has the same
  words everywhere: reuse a key (`common.*`) rather than writing a near-copy.
- Errors use `ErrorAlert`: what happened, its `TS-…` code, and what to do.
- Empty states say what to do next ("No riders yet. Import the entry list…"), never just "No data".

## Colour and type

- Colours come from Mantine's palette (`color="red"`, `c="dimmed"`) or a `theme.ts` CSS
  variable. No hex values in components (lint), apart from drawings of real objects (the card
  preview) and the camera's black background.
- **Class colours** (usually the colour of the arrows a class rides) are drawn with `LineSwatch`,
  from core's `LINE_COLOURS` and `EXTRA_COLOURS`, or a colour the desk mixed, so the screen, the big screen and the results PDF match. A swatch
  is always beside words that name the colour ("Green line"), never colour alone.
- **Status colours** are pairs in `theme.ts` that change with Light and Dark: `--ts-ok-*` (done,
  card in), `--ts-warn-*` (needs a look), `--ts-missed-*` (sections the desk may score as
  missed), `--ts-error-*` (wrong, overdue), `--ts-info-*` (being edited), `--ts-quiet-*`
  (DNF, DNS, nothing to say), `--ts-muted-*` (waiting) and `--ts-line` (between rows). Use
  `bg="var(--ts-warn-bg)" c="var(--ts-warn-fg)"`; never a `light-dark(#…)` of your own.
- **Solid red is for what needs someone now** (an overdue rider). A lesser state in the same family is
  outlined (still on course). The same goes for the count tiles: only **Overdue** is solid.
- Text meets WCAG 2.2 AA (4.5:1) in Light and Dark; the e2e axe check fails otherwise.
- Body text ≥ 16 px; scan-desk rider number and result ≥ 48 px (`theme.other.scanDeskFontSize`).
- Help text goes under the box, never between the label and the box.

## Motion

Movement shows where something went or came from. It never decorates, and nobody waits for it.
It lives in `motion.css` and `theme.ts`, so a screen gets it by using the shared component.

- **Short:** 100 to 300 ms, once, with nothing looping while the desk waits. It has to run well on
  battery. The one exception is `deskAsk.css`: on the Scan desk, what a card is waiting for (its
  rider or its lap) pulses three times, then keeps a steady amber outline.
- **Off when the laptop says so.** With reduce motion on in Windows or macOS, everything changes at
  once. tScore has no setting of its own. The rule in `motion.css` covers new CSS; movement drawn in
  code checks `useReducedMotion`.
- **A button that does slow work** is a `ProgressButton`: it becomes the bar, then the next step, in
  the same spot. Show real progress in words too.
- **A setting that applies straight away**, or shows and hides part of a form, is a `Switch`. **Choosing what a button will act on**
  (what to save, who to print) is a `Checkbox`.
- **A moving picture that shows how** (`Reminder`, `PlaceHowTo`) may run longer, as nobody waits for
  it. In a `Reminder`, or in a step (`ReminderPicture` and `ReminderTips`, as in Camera setup's first
  step), it plays twice, then rests on the right result. The words beside it say the same.
- **Class tabs** use `GlidingTabsList`. **Menus** grow from their button (`theme.ts`).
- **Grey loading shapes** (`Skeleton`) are only for waits on the internet. tScore's own screens open
  too quickly to need them.

## Checking a screen

1. Compare it with the nearest reference screen above.
2. `npm run test:e2e`: the axe check, and the screenshot test if the screen is one of the
   reference screens (update the picture on purpose with `--update-snapshots`, on Windows).
3. Run it with `TSCORE_TEST_LOCALE=en-XA` to catch untranslated or clipped text.
4. Ask it the questions in the [design principles](design-principles.md#the-principles).
