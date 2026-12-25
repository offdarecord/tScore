# Series points

Many clubs run their trials as a series, and publish a points tally after each round. tScore
works it out from each round's **final** results, so nobody has to copy results into a
spreadsheet.

## Make a series

1. On Home, choose **Series points**.
2. Type the series name (for example "Winter Series 2027") and choose **Make series**.
3. Under **Rounds**, add each round's event: pick it from **Add a round from your events**, or
   choose **Add from file…** and find its `event.sqlite`. Rounds are numbered by date.

Series are kept in the **Series** folder inside tScore's events folder (see
[Where your events are kept](getting-started.md#where-your-events-are-kept)), one small file each. Removing a round or a series
never changes the events themselves.

**Rounds run by other clubs?** When clubs share a series, each round is scored on a different
laptop. See [A series run by several clubs](series-across-clubs.md) for getting every round onto
one laptop for the tally.

## Rules

- **Points for 1st, 2nd, 3rd …**: the usual scale is 25, 22, 20, 18, 16, then 15 down to 1.
  Type your club's scale and choose **Save points**. Places past the end score 0.
- **Rounds that count**: every round, or only each rider's best rounds (for example best 3 of 4).
  With best rounds, the tally shows both the full total and the best-rounds total.
- **Equal totals**: share the place (1, 2, 2, 4), or split them by most round wins, then the
  better result in the latest round.

DNF and No award riders score 0 for the round (a rider who didn't finish one day of a
multi-day round is DNF for that round). A round a rider didn't ride is left blank.
Non-competitive riders take no series points and aren't listed.

Each class has its own tally, matched by class name (see [Classes](#classes) for a class
named differently at one round). Riders are matched by **licence number**,
or by name when there isn't one, so a new number at a later round doesn't matter. Licence
numbers come from each round's entry list (Ridernet and Entryplace exports have them). Sidecar
pairs match by licence when both riders have one, otherwise by their names. Names match
ignoring capitals, spaces and accents. A rider who changes class has a line in each class.

Licence numbers are only used for matching. They're never shown in the tally, the PDF or the
CSV.

### Check these riders

tScore doesn't guess. When a class has one of these, the series screen lists it under **Check
these riders in the entry lists**:

- **One licence number under two names** (for example "Sam Stone" at one round and "Samuel
  Stone" at another): counted as one rider, shown by the latest round's name. Check it isn't a
  mistyped licence number.
- **One name under two licence numbers**: counted as separate riders. They may be two riders
  with the same name; if they're one person, ask the club that ran the round to check its
  entry list.

A round entered without a licence number for a rider joins the rider with that name, unless
two licence numbers share the name; then it stays a line of its own.

### Same rider?

A rider without a licence number is matched by name only, so "Sam Stone" at one round and
"Samuel Stone" at another make two lines and split their points. The series screen lists pairs
like these under **Same rider?**: two lines in the same class that never rode the same round,
where the first name is shortened in one (Sam and Samuel, Bill and William), one has a middle
name, or the names are one letter apart (Jon and John).

For each pair, choose **Same rider** to count them as one line, shown by the latest round's name,
or **Different riders** to keep them apart and stop asking. Nothing is joined until you choose.
Your answer is saved with the series and changes the tally, the PDF and the CSV. It never changes
the rounds themselves. Each answer is listed under **Your answers**, with **Undo**.

**Different riders** also splits one licence number under two names, when they really are two
people.

## Classes

The **Classes** list shows every class name in the counted rounds, and the rounds it's in, for
example "Masters 35+: Round 3". A name that's only in one round stands out.

When a club named a class differently (for example "Masters 35+" at one round and "Masters" at
the others), choose **Counts as** beside the odd name and pick the series class, here
"Masters". The tally then shows one Masters class, in Masters' place, with each rider on one
line across all the rounds. Best rounds, equal totals and junior surnames work as for any
class: if either name was a junior class, surnames show as an initial for the whole class.

> [!TIP]
> Fix odd class names here, not by renaming the class in the round's event. "Counts as" is kept
> in the series file and never changes the rounds, so it still holds when a club sends a
> corrected round. Choose **Itself** to count the class on its own again.

tScore never counts one class as another by itself: different names can mean different rules,
for example "Veterans 55 Plus" and "Veterans 60+".

A round that ran **both** classes can't have them counted as one: each has its own 1st place, so
that round would have two winners. tScore refuses and says which round, for example "Round 2
ran both Masters and Masters 35+: their places can't be combined." If a round sent later runs
both, the two classes are tallied apart again and the list says why.

## Which rounds count

Only rounds whose results are **final** count (see [Mark results final](results.md#mark-results-final)).
A round that isn't final yet, or has been reopened for a correction, is listed under **Not
counted yet** until it's marked final again.

## Save the tally to share

Choose **Save PDF…** or **Save CSV…**. Turn on **Junior surnames as an initial** to apply that rule
to every round's junior classes, as for round results.
