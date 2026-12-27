# Design principles

What makes a tScore screen good to use. These principles come from recognised industry guidance,
listed under [Where they come from](#where-they-come-from), and are put in tScore's own terms: a
volunteer in a tent, with cold hands, a queue of riders and a borrowed laptop.

- [Product principles](product.md) say what tScore is for. They win over anything here.
- This page says what to aim for on every screen.
- The [design system](design-system.md) says exactly how a screen is built.

Every main screen is checked against this page [once a month](#the-monthly-review). When general
guidance and tScore's own rules disagree, tScore's rules win.

## The principles

Each has the questions to ask of a screen, how tScore does it today, and the guidance behind it.

### 1. What the desk uses most goes at the top

- Is everything used for every card in view at 1366 × 768 without scrolling?
- Do the few things used most get the best places, and the biggest buttons?
- Do menus and lists run in working order, with what matters most first or last?

**In tScore:** Home opens with recent events, and the first riders on Results sit high on the screen.
**Behind it:** Pareto principle, serial position effect, Fitts's law.

### 2. The next step is obvious

- Is there one primary button, and is it what most people do next?
- Is there one decision at a time, with nothing to hold in mind from another screen?
- Can the desk see what's unfinished and how far there is to go?
- Does it make sense to someone who starts without reading anything?
- Do the hardest moment (a doubtful card) and the last one (final results) feel clear and finished?

**In tScore:** the Review queue shows one doubtful row at a time, large, with what's been decided above.
Once every card is in, Results has one filled button: **Mark results final…**.
**Behind it:** Hick's law, cognitive load, Von Restorff effect, Zeigarnik effect, goal-gradient
effect, paradox of the active user, peak-end rule.

### 3. Readable at arm's length, in glare

- Does the screen read as a few simple shapes at a glance?
- Do things that belong together sit together, in their own box, with nothing unrelated inside?
- If things are joined by a line, a frame or a colour, are they really related?
- Is the loudest thing on the screen the one that needs someone now?

**In tScore:** Still on course lists overdue riders first, in solid red. Everyone else still out is outlined.
**Behind it:** proximity, common region, uniform connectedness, Prägnanz, Von Restorff effect, WCAG
contrast.

### 4. Fast without a mouse

- Can the whole job be done from the keyboard, with each key drawn on its button?
- Is it the shortest way to get the job done right? Work grows to fill the steps it's given.
- Does anything interrupt a run of cards?

**In tScore:** in the Review queue, the number keys score a row and Enter saves the card.
**Behind it:** Nielsen's flexibility and efficiency of use, Parkinson's law, Windows keyboard guidance.

### 5. Easy to put right

- Can the desk undo it, or go back a step, without losing work? Undo beats a question.
- Is the mistake prevented where it would be costly, rather than explained afterwards?
- Does every error say what happened and what to do?

**In tScore:** a doubtful card saves nothing until every row has a score, and Backspace goes back a row.
**Behind it:** Nielsen's user control, error prevention and error recovery; Apple's agency.

### 6. Say it plainly, once

- Are these the desk's words, with one name for each thing?
- Does a label say what the control does, without needing a colour or an icon to explain it?
- Can a word, a line or a whole box go without anyone missing it?

**In tScore:** the language box has a visible label, and says "Match Windows" when it follows the laptop.
**Behind it:** Nielsen's match with the real world, Occam's razor, GOV.UK's writing guidance.

### 7. The same everywhere

- Do things that work the same look the same on every screen, and different things look different?
- Does it work the way people know from other Windows and Mac apps?
- Does it use the shared component, not a copy? A new pattern replaces an old one, or is shared.

**In tScore:** a setting that applies straight away is always a switch; choosing what a button acts on is
always a tick box.
**Behind it:** law of similarity, Jakob's law, Nielsen's consistency and standards, Apple's and
Windows' familiarity.

### 8. The app does the work

- Is there anything the desk types or works out that tScore could work out itself?
- Is every setting already right for an ordinary club trial?
- Can the desk pick or see something instead of remembering it, and never type it twice?

**In tScore:** rider numbers, class lines and card types fill themselves in.
**Behind it:** Tesler's law, default effect, recognition over recall, WCAG 2.2 redundant entry.

### 9. It always shows what's happening

- Does the screen answer within about 0.4 seconds, or show that it's working?
- Does a longer job show real progress, in words too, and a way to stop?
- Is it clear when the job is done, and what comes next?

**In tScore:** **Save all** becomes the progress bar, then **Open folder**, all in the same spot.
**Behind it:** Nielsen's visibility of system status, Doherty threshold.

### 10. Rare things fold away

- Are settings that rarely change behind a menu or a button, or folded into one line saying what
  they're set to?
- Does a message appear only when it has something to say?
- Has this screen gained something since the last review that could go?

**In tScore:** language, size and Light or Dark are under **Display**. PROVISIONAL is one line. The class note
is behind **Add a note…**. Event setup folds its rare settings into **More settings**.
**Behind it:** progressive disclosure, Occam's razor, Nielsen's aesthetic and minimalist design,
Apple's simplicity.

### 11. Everyone can use it

- Does it meet WCAG 2.2 AA, including targets of at least 24 × 24 pixels, keyboard focus that is
  never hidden, and another way to do anything done by dragging?
- Does it still fit with larger text or display scaling, and in every language?
- Is colour never the only sign?

**In tScore:** the axe check runs in the end-to-end tests, and movement stops when the laptop asks for
less.
**Behind it:** WCAG 2.2, Windows and Apple accessibility guidance.

### 12. Calm, tidy and up to date

- Does it look as tidy as the [reference screens](design-system.md#reference-screens)? People trust
  a tidy screen.
- Do minor buttons stay quiet until they're wanted?
- Does movement show where something went, and never make anyone wait?
- Would someone used to current Windows and Mac apps find it dated?

**In tScore:** Remove buttons are grey until pointed at, and menus grow out of their button.
**Behind it:** aesthetic-usability effect, Windows' calm, Apple's craft, and "don't mistake delight for
decoration".

## Settled choices

Don't propose these again. Bring one up only if something has changed since, and say what.

- **The Scan desk stays minimal.** No new controls: make the reading smarter instead.
- **Manual entry and Pre-event check** were reviewed in December 2026 and left as they are.
- **Rarely used actions stay low on the screen** or behind a menu, on Results too.
- **Solid red means someone needs to act now**, such as an overdue rider.
- **Turned down:** hold to confirm, a search box that expands, buttons that follow the mouse, tilting
  cards, liquid effects, and a line joining the steps in the event menu.

An idea for a new feature is a GitHub issue, not a design finding. When the maintainer turns an idea
down, add it here.

## Where they come from

What each source said when it was last read, so the review can tell when one has moved on. The words
on this page are our own: follow the links for theirs.

| Source                                                                                                                                                                                                                   | What it covers                      | Last read, and its state then                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------- |
| [Nielsen Norman Group: 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), and [for complex applications](https://www.nngroup.com/articles/usability-heuristics-complex-applications/) | How people use software             | Dec 2026: reviewed 30 Jan 2024                                                  |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), with [what's new](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) and [how it applies to software](https://www.w3.org/TR/wcag2ict-22/)                           | Accessibility: tScore's bar is AA   | Dec 2026: 2.2 current; software note 11 Dec 2025; 3.0 still a draft, years away |
| [Windows design principles](https://learn.microsoft.com/en-us/windows/apps/design/design-principles) and [app best practices](https://learn.microsoft.com/en-us/windows/apps/get-started/best-practices)                 | What people expect of a Windows app | Dec 2026: updated 18 Dec 2025                                                   |
| [Apple design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles) (Human Interface Guidelines)                                                                                  | What people expect of a Mac app     | Dec 2026: updated 8 Jun 2026                                                    |
| [Laws of UX](https://lawsofux.com/)                                                                                                                                                                                      | How people see, choose and remember | Dec 2026: 30 laws                                                               |
| [GOV.UK design principles](https://www.gov.uk/guidance/government-design-principles) and [writing for interfaces](https://www.gov.uk/service-manual/design/writing-for-user-interfaces)                                  | Plain, simple services for everyone | Dec 2026: updated 2 Apr 2025                                                    |

## The monthly review

The review proposes. The maintainer chooses, and nothing is built before that.

1. **Check the guidance.** Open each source above and compare it with its last-read state. Look for a
   new version, or a pattern that Windows and Mac apps have widely taken up. A fashion isn't a reason to
   change: say what it would do for the desk. If a principle here should change, propose the new words.
2. **Use the app from start to finish** as a volunteer would, at 1366 × 768: Home, New event, Riders,
   Card labels, Pre-event check, Scan desk, Manual entry, Review queue, Progress, Still on course,
   Results and Series. Use a believable invented event: riders overdue, a doubtful card, all cards in,
   then final.
3. **Give each principle a verdict**: holds, a change, or left alone and why.
4. **Pick at most five changes**, the most useful to the desk first. Fewer is fine, and so is none.
5. **Show each as a before and after picture** of the real screen, with what the desk gains in a line
   or two. Check the after picture against this page too.
6. **Afterwards**, one pull request builds what was chosen and brings this page up to date: the
   settled choices, the examples and the last-read column.

A review like this finds likely problems. It can't replace watching a volunteer use tScore, so what
goes wrong at a real event counts for more than anything here.

**Making the pictures.** Write a throwaway test in `apps/desktop/screenshots/`, starting from
`tour.spec.ts`, which already sets up the invented demo event. Take the before picture, change the page
with `page.evaluate`, then take the after. For sharp pictures, set `deviceScaleFactor: 2` with the
DevTools command `Emulation.setDeviceMetricsOverride` and save with `Page.captureScreenshot`. Don't
commit the test.
