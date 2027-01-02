# Try a test trial

Before tScore's first real event, rehearse the whole day at home with the **Test trial kit**. It
takes about an hour and checks that your laptop, camera, printer and labels work together, with
nothing real at stake.

Download `tScore-Test-Trial-<version>.zip` from the
[latest release](https://github.com/offdarecord/tScore/releases/latest) and unzip it. It has:

- `README - start here.html`: the steps, one page, to print or keep open.
- `entry-list.xlsx`: 12 invented riders in Trial 2, 3 and 4, in the Entryplace format.
- `practice-cards.pdf`: the scores to punch for each rider and lap, under 24 practice cards at true
  size (43 × 145 mm) to print if you can't use your club's own cards.
- `answer-key.json`: what was punched, for tScore to check against.

## The steps

1. **Make the event:** **New event**, named `TEST TRIAL Practice Event` with the code `TEST`.
   Choose **Add the usual classes**, then set **Trial 2**, **Trial 3** and **Trial 4** to 6 sections per lap and 2 laps.
   Under **Card type**, choose the card you'll use, and leave **Two laps on one card** unticked.
2. **Import** `entry-list.xlsx` on **Riders**.
3. **Print the labels** on **Card labels** (Avery L7651, or plain paper for a test).
4. **Get 24 blank cards**, one for each rider's lap. Use your club's own cards, the ones you'll use
   on the day, if you can. If you can't, print the practice cards at **100% (actual size)**, on light
   card if you can, check the 100 mm line with a ruler and cut them out. See
   [Which cards to use](#which-cards-to-use).
5. **Stick on the labels and punch the scores.** `practice-cards.pdf` lists the scores for each rider
   and lap under its cards: punch those on the card with that rider's lap label. Punch sections 1 to
   6 and leave any other rows blank. On a printed practice card you can fill the circle in solidly
   with a black marker instead.
6. **Scan the cards** on **Scan desk**, and decide anything in the **Review queue**.
7. On **Results**, choose **Check a test trial…** and pick `answer-key.json`. tScore says how
   many cards it read correctly, names any wrong scores, and suggests what to look at: glare,
   focus, framing, or the punch itself. Then mark the results final and save the PDF and CSV.

**Check a test trial…** shows only for events with "TEST TRIAL" in their name. When you're done,
delete the event from **Manage events** on the home screen.

## Which cards to use

Your club's own cards are the better test: the same card, print and punch the camera will see on
the day.

- **Is your card listed under Card type in Event setup?** If not,
  [add it from one photo](card-types.md#add-a-card-type-from-one-photo) first, then choose it.
- **Not enough spare cards?** Use what you have and print practice cards for the rest. Choose **Add another
  card type** and **VIC 16 sections** as well: tScore reads the practice cards as that type.
- **Does your club mark its cards with a pen, or can't the camera find your card?** Use the practice
  cards to try the Scan desk. On the day, type your club's cards in on **Manual entry**.

The practice cards are a generic tScore card, not a copy of any club's card. They have the same
layout tScore reads: the black section column, rows 1 to 16, and 0 1 | 2 3 5.
