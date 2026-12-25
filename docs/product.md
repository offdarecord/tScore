# Product principles

What tScore is for, and how to choose when two good things pull in different directions. The
[README](../README.md) says what it does today. [ADRs](adr/README.md) record single decisions, the
[design system](design-system.md) says how it looks, and the [threat model](threat-model.md) says
what it guards against.

## What tScore is for

A club volunteer can run a trial from the entry list to published results on one laptop, with no
internet, and trust the result.

It replaces the scoring spreadsheet, rather than sitting beside it. Version 1.0.0 is kept for the
release that does this at a real club event, with past events coming out exactly the same.

## Who it's for

- **The scorer at the desk**, first. A volunteer who may use tScore a few times a year, in a tent,
  with cold hands, a queue of riders and a borrowed laptop.
- **Riders**, who want the right result, soon.
- **Whoever prepares the event** at home, and whoever keeps the series.
- **The maintainers**, who are part-time volunteers too.

## When principles clash, the higher one wins

1. **Right before fast.** A wrong score saved without a person seeing it is the worst thing tScore
   can do. An extra card to review is cheap.
2. **Never lose a card.** Once the desk hears OK, it's saved.
3. **The day works offline.** Nothing at the venue needs the internet, an account or another company's
   service, and tScore has to run well on battery. Online services save typing beforehand, and each has another way to do
   the same job.
4. **Least friction, start to finish.** Every step should take the fewest actions that get it right.
   - **Before the event:** riders come in from the club's own entry list as it downloads, or straight
     from Entry Place, with nothing to retype or reformat.
   - **With the camera:** the desk types only what tScore can't read or work out. The scan desk stays
     the simplest screen: make the reading smarter before adding a control.
   - **Without it:** QR codes and the camera are a choice. Manual entry is a first-class way to score
     a whole event: rider number, one digit per section, Enter, next card, never touching the mouse.
   - **A new step has to earn its place**, whichever way a club works.
5. **The club decides.** tScore suggests; a person settles doubtful cards, ride-offs, merged classes
   and penalties. It never renames a club's classes or moves a rider's number.
6. **Ready for the odd day.** Trials throw up unusual cases, and the desk shouldn't have to leave
   tScore to deal with one. Handle it properly, and keep it out of the way of an ordinary event.
   - **Mistakes on a card:** a corrected punch, two holes in a row, a missed section, or a card saved
     to the wrong rider.
   - **Riders:** a late entry, a second class, a sidecar pair, or a retirement on day 1 of 2.
   - **Penalties:** time, dissent, outside help or course cutting, each with its reason and logged.
     They're added to the total, or taken off in a gate trial.
   - **Results:** DNF riders listed above DNS riders, and ties settled by count-back, then a ride-off.
   - **Rare formats:** gate trials, where the highest score wins ([ADR 0018](adr/0018-gate-trials.md)),
     and two laps on one card ([ADR 0020](adr/0020-two-laps-on-one-card.md)).
7. **It explains itself.** Every result traces back to a card and a log, and every error says what to
   do, because there's nobody at the venue to ask.
8. **Cheap to look after.** Stable and simple beats clever. A new card, label, class list or region
   should be a data file, not code.

## What tScore doesn't do

- **Take entries or payments.** Entry systems do that; tScore reads their lists.
- **Read pen or pencil marks with the camera.** Those cards are typed in
  ([ADR 0019](adr/0019-punched-cards-only.md)).
- **Need an account, a subscription or a server.** It's free, and a club's data stays with the club.
- **Copy another scoring product.** We build public trials rules from our own design.

## Before adding something

- Which volunteer does it help, at what moment of the event?
- Does it add anything to the desk for the clubs that won't use it?
- Does it still work offline, on battery, on a small old laptop?
- Can it be data in `presets/` instead of code?
- Who will support it in two years?

If the answers are weak, the kind thing is to say no, or not yet.
