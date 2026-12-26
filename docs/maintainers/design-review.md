# Design review

How tScore's screens are checked against common design laws, so they keep getting easier to use
instead of slowly filling up. The [design system](../design-system.md) says how a screen is built;
this page asks whether it works well for the person at the desk.

| When                | What is checked                              | What comes out of it                                        |
| ------------------- | -------------------------------------------- | ----------------------------------------------------------- |
| Mondays             | Screens changed on `main` in the last 8 days | An issue labelled `consistency` for each clear miss         |
| Once a month        | All the main screens, used in working order  | Before and after mock-ups for the maintainer to choose from |
| Before a new screen | The mock-up                                  | A better mock-up                                            |

[Product principles](../product.md) and the [settled choices](#settled-choices) below win over any
law. A law is a question to ask, not a reason to change something that works.

## The 20 laws

| Law                        | Ask of the screen                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| Aesthetic-usability        | Does it look as tidy as the reference screens? People trust, and forgive, a tidy screen.          |
| Proximity                  | Do things used together sit together, with more space around the group than inside it?            |
| Von Restorff               | Is the one thing that stands out the one that matters now? Solid red is only for that.            |
| Zeigarnik                  | Can the desk see what's still unfinished, without having to remember it?                          |
| Tesler's law               | Is there anything the desk works out or types that tScore could work out itself?                  |
| Prägnanz                   | Does it read as a few simple shapes at a glance, in glare, at arm's length?                       |
| Serial position            | Are the first and last places in a menu or list used for what matters most, in working order?     |
| Progressive disclosure     | Are rare settings folded away, with a line saying what they're set to?                            |
| Common region              | Is each group in its own `Paper`, and nothing unrelated inside it?                                |
| Goal-gradient              | Where there's a finish line (cards in, riders back), does it show how far there is to go?         |
| Similarity                 | Do things that work the same look the same on every screen, and different things look different?  |
| Recognition over recall    | Can the desk pick or see it, rather than remember it? Keys are drawn on their buttons.            |
| Pareto                     | Do the few things used for most cards get the best places?                                        |
| Occam's razor              | Can a box, button, line or word go without anyone missing it?                                     |
| Parkinson's law            | Is this the shortest way to get the job done right? Work grows to fill the steps it's given.      |
| Uniform connectedness      | If things are joined by a line, colour or frame, are they really related?                         |
| Paradox of the active user | Does it make sense to someone who starts without reading anything? Hints belong on the screen.    |
| Cognitive load             | Is there one decision at a time, with nothing to hold in mind from another screen?                |
| Default effect             | Is every setting already right for an ordinary club trial?                                        |
| Peak-end rule              | Do the hardest moment (a doubtful card) and the last one (final results) feel clear and finished? |

## Settled choices

Don't propose these again. Bring one up only if something has changed since, and say what.

- **The Scan desk stays minimal.** No new controls: make the reading smarter instead. Nor should
  anything move the camera picture, the reading or the every-card buttons out of view at 1366 × 768.
- **Manual entry and Pre-event check** were reviewed in December 2026 and left as they are.
- **Rarely used actions stay low on the screen** or behind a menu, on Results too.
- **Solid red means someone needs to act now**, such as an overdue rider. Still on course is outlined.
- **The Review queue shows one doubtful row at a time**, and saves nothing until each has a score.
- **Unbuilt features** use `ComingSoonButton`. An idea for a new feature is an issue, not a design finding.
- **Movement** follows the [Motion](../design-system.md#motion) rules. Hold to confirm, a search box
  that expands, buttons that follow the mouse, tilting cards and liquid effects were turned down.
- **No line joining the steps in the event menu.** It would be decoration.

When the maintainer turns an idea down, add it here in the next pull request that touches a screen.

## The Monday check

1. List the screens that changed on `main` in the last 8 days, wording included.
2. Look at each one running, at 1366 × 768 with a realistic event, not only at its code. If it can't
   be run, say so and check the code.
3. Go through the 20 questions. A finding needs the screen, the law, what the desk would get wrong or
   lose time on, and a fix that keeps to the settled choices.
4. A clear miss is an issue. If it needs the maintainer's taste, or moves things around, leave it for
   the monthly review and mention it in the summary.

## The monthly review

1. Use the app from start to finish as a volunteer would: Home, New event, Riders, Card labels,
   Pre-event check, Scan desk, Manual entry, Review queue, Progress, Still on course, Results, Series.
   Use a believable event: some riders overdue, a doubtful card, all cards in, then final.
2. Give each of the 20 laws a verdict for the app as a whole: fine, a change, or skip and why.
3. Pick at most five changes, the most useful first. Fewer is fine, and so is none.
4. Show each as a before and after picture of the real screen, with what the desk gains in a line or
   two. Check the after picture against the settled choices and the design system too.
5. The maintainer chooses. Nothing is built before that.

**Making the pictures.** Write a throwaway test in `apps/desktop/screenshots/`, starting from
`tour.spec.ts`, which already sets up the invented demo event. Take the "before" picture, change the
page with `page.evaluate`, then take the "after". For sharp pictures at 1366 × 768, set
`deviceScaleFactor: 2` with the DevTools command `Emulation.setDeviceMetricsOverride` and save with
`Page.captureScreenshot`. Use invented riders only, and don't commit the test.
