# Real captures

Photos of real cards through real document cameras, for the camera-variety bench (#276).
`packages/vision/src/captures.test.ts` reads every picture here and checks it against its
sidecar. With no pictures here the test passes.

## What may go here (privacy first)

- **Blank cards** and cards **punched in a known test pattern**, nothing else.
- **No rider labels, names, numbers, handwriting or event details.** Use cards that were never
  given to a rider. If a card has a label space, leave it empty or stick on a blank label.
- Nothing from a real event: real event photos stay out of the repository.
- Only the card on the mat: no hands, faces, screens or paperwork in view. Crop if needed.

## How to take them

For each camera, take each pattern:

1. under **even light** (the camera's own light, or a lamp to one side, no shadow on the card);
2. under **a shadow** across the card (for example an overhead light behind you, or a hand
   held over part of the card), the way it happens at the desk;
3. on **the black mat**, and on **at least two other mats**: a charcoal or dark-grey one, and a
   dark-coloured one (navy, dark green or dark brown). Matte, not shiny.

Use the camera's usual setup on the black mat: straight down, the whole card in view with a
margin. Take the picture with tScore's scan desk, the Windows **Camera** app or the camera's
own software, at the size the desk uses (for example 1280 × 720 or 1920 × 1080).

Save it as **PNG**. If the camera saves JPEG, open it in Paint and **Save as** PNG: nothing is
lost (the JPEG's own blur and blocks are kept, which is what we want to test). Crop to the
card and mat, with a margin, to keep files small (under about 2 MB).

## Names

`<camera>-<mat>-<light>-<pattern>.png`, lower case, hyphens, for example:

- `kb700-black-even-blank.png`
- `kb700-charcoal-shadow-pattern-a.png`
- `first-camera-navy-even-pattern-b.png`

## Sidecar

Beside each picture, a JSON file with the same name (`kb700-black-even-pattern-a.json` for pattern A below):

```json
{
  "camera": "Gawervan KB-700",
  "light": "even",
  "mat": "black",
  "card": "regional-16",
  "turn": 0,
  "expect": "safe",
  "rows": [[0], [1], [2], [3], [5], [], [0, 1, 2, 5], [2], [3], [5], [0], [1], [2], [3], [5], [0]]
}
```

- `camera`: the camera's make and model, as on the [tested-camera list](../../../docs/guide/cameras.md).
- `light`: `even` or `shadow` (or a few words, such as `shadow over the column`).
- `mat`: what the card lies on: `black`, or its shade or colour (`charcoal`, `dark grey`,
  `navy`, `dark green`, `dark brown`), and `shiny` if it has any sheen.
- `card`: the card type's id in `presets/card-profiles/` (`regional-16` for VIC 16 sections,
  `tas-15` for TAS 15 sections).
- `rows`: for every section from section 1, the score values punched: `[]` for none, `[2]` for
  a 2, all but one value for an inverse correction (`[0, 1, 2, 5]` reads as 3). A blank card is
  every row `[]`.
- `turn` (optional): degrees clockwise to turn the picture first (0, 90, 180 or 270), as set
  with **Rotate** at the scan desk, so the section column runs up the picture.
- `expect` (optional):
  - `safe` (the default): tScore may say "no card" or send rows to review, but must never read
    a row as the wrong score. Use this until the camera reads.
  - `read`: the card must be found and every row read right. Use this once the camera is on the
    tested list as reading.

## Suggested patterns

- **blank**: no holes.
- **pattern-a**: sections punched 0, 1, 2, 3, 5 in turn from section 1, except section 6 left
  blank and section 7 an inverse correction (all but 3). On a 15-section card, stop at section 15.
- **pattern-b**: every section a 5 (on the VIC card, the cell furthest from the column), except
  the first and last sections a 0.

Write the sidecar from the card in your hand, not from what tScore read.
