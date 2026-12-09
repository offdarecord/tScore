# Scan speed and large events

How fast the scan desk reads cards, and how tScore copes with a large event (#289). CI measures
most of it on every pull request; one check is done by hand, with real cards, on the venue
laptop.

## What CI measures

Each runs with the unit tests (`npm test`) or the end-to-end tests, with generous limits so a
slow CI runner (macOS too) doesn't fail them, but a clear slowdown does. On the Linux unit
tests, the reports are on the run's summary page and in its `camera-bench-…` artifact.

| Test                                          | What it measures                                                                                                                                                                                                                                                                   | Fails when                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Camera-variety bench (`camera-bench.test.ts`) | The median, 95th percentile and slowest `readCard` time per frame, for each card design, over every camera setting                                                                                                                                                                 | A design's median is over 150 ms                                         |
| Simulated desk run (`deskRun.test.ts`)        | 100 drawn cards played through the scan desk's decisions at its 1280 px frame: quick swaps, a rider's two laps, a card already in put down again, cards pulled away half-read, empty frames between. Cards per minute, and the read time per frame                                 | A card is saved twice or not at all, or goes to review when it shouldn't |
| Large event (`src/main/volume.test.ts`)       | 250 invented riders, 2 days, 4 laps: 2,000 cards with photos. Saving them, opening the event, a card and the results again, the card list, live scores, the Review queue, CSV, the PDF's page, a backup and its copy with the photos. The size of the event folder and of a backup | A step is over its limit (each about 20 times a laptop's time)           |
| Large event in the app (`e2e/volume.spec.ts`) | The same event in the running app: opening it, the Results screen, saving the results PDF, the Review queue                                                                                                                                                                        | A step is over its limit                                                 |

To run one on a laptop, at low priority and with few workers:

```powershell
npx vitest run apps/desktop/src/renderer/src/scan/deskRun.test.ts --maxWorkers=2
```

`DESK_RUN_OUT`, `VOLUME_OUT` and `CAMERA_BENCH_OUT` name a folder to write each report to.
`DESK_RUN_EVERY_FRAME=1` reads every frame of the desk run, each with its own camera noise,
instead of each distinct picture once (slower).

## By hand, on the venue laptop

Do this before 1.0.0, and again after any change to the card reader (`packages/vision`) or the
scan desk. It is a release step: `/cut-release` asks for it.

1. Use the venue laptop on mains power, with the document camera and the black mat, set up as
   for an event. Close other programs. Open Task Manager on the Performance tab.
2. Open a test event with at least 100 invented riders and print labels for 100 cards. Punch the cards with a mix of scores, a few with a missed
   section.
3. Start a stopwatch and scan the 100 cards one after another, at a steady pace, as at the end
   of a lap. Turn automatic saving on, or confirm each card with Enter, as the event will.
4. Stop the stopwatch at the last card saved. Write down the result below.
5. **Keep the photos private.** They are real cards: never commit them or attach them to an
   issue. Remove the test event when done, or keep it outside the repository.

Record:

- **Cards per minute:** 100 ÷ minutes taken.
- **Slowest card:** the longest from putting a card down to the desk saving it, as near as you
  can tell (a second stopwatch, or a phone video of the desk).
- **CPU use:** roughly, from Task Manager while scanning.
- **Sent to review:** how many, and why (each should be a card with a missed or unclear
  section).
- **The laptop:** model, processor, memory; the camera; tScore's version.

## Results

| Date | tScore | Laptop (processor, memory) | Camera | Cards per minute | Slowest card | CPU | Sent to review (why) | Notes |
| ---- | ------ | -------------------------- | ------ | ---------------- | ------------ | --- | -------------------- | ----- |
|      |        |                            |        |                  |              |     |                      |       |
