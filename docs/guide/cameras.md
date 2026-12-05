# Cameras, mat and light

Which document cameras have been tried with tScore, the kit we recommend, and what to look for
when buying. For setting the camera up, see [Getting started](getting-started.md#what-you-need).

## Tested cameras

Tried with real punched cards on a black mat, at the scan desk.

| Camera                    | tScore | Result                                                                                                                                                                                                        | Settings needed |
| ------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Our first document camera | 0.9.0  | **Reads.** The black column shows dark (about a quarter as bright as the paper).                                                                                                                              | None            |
| Gawervan KB-700           | 0.9.0  | **Doesn't read: no cards found.** It shows the black column as brown-grey (about 0.6 as bright as the paper) and adds a fine honeycomb texture. tScore can't find the column.                                 | None found yet  |
| Gawervan KB-700           | 0.9.1  | **Should read; not yet tried with real cards.** tScore 0.9.1 judges the column against the card's own paper. On the test bench, drawn cards with the KB-700's grey column and honeycomb all read, none wrong. | Not known yet   |

A camera that doesn't read never gives wrong scores: cards stay unread, and you type them in on
**Manual entry**. From tScore 0.9.1 the reader judges the column against the card's own paper
([#275](https://github.com/offdarecord/tScore/issues/275)), so cameras that show it grey, like
the KB-700, should read.

> [!TIP]
> Tried another camera? Tell us how it went
> ([open an issue](https://github.com/offdarecord/tScore/issues/new)): the camera's make and
> model, the tScore version, and whether cards read. Photos of blank or test-punched cards with
> no names on them help most (see
> [real captures](https://github.com/offdarecord/tScore/tree/main/fixtures/cards/captures)).

## Recommended kit

- **Camera:** a USB document camera on a rigid stand, as in
  [Choosing a document camera](getting-started.md#choosing-a-document-camera). Prefer one from the
  tested list that reads.
- **Mat:** a sheet of **matte** black EVA foam or black card, A4 or larger. Any matte mat
  **darker than a mid-dark grey** works: in the camera's picture the mat should look no more than
  about a quarter as bright as the card's white paper. Charcoal, navy, dark green and dark brown
  are all fine; a mid-grey mat is too light, as the holes no longer stand out. Not shiny, and
  not a pattern.
- **Light:** **diffuse, even light** from more than one side: the camera's own LED light, or
  a lamp to each side. **Not one overhead lamp**: a single light above or behind you throws a
  hard-edged shadow of your head, hand or the camera across the card. On the bench, a hard
  shadow across the card sends about half its rows to review, however soft or sharp its edge; a
  gentle fall-off of light across the card is fine. **Nothing glossy**: a shiny mat, laminated
  or glossy cards and a shiny desk reflect the light as glare. A faint glare spot is fine;
  brighter glare over the holes sends rows to review.

## What to look for when buying

tScore's test bench puts drawn cards through the things cameras do to their picture. With tScore
0.9.1, on that bench:

- **Blacks that look black.** The column reads when it shows up to about 0.8 as bright as the
  paper, so cameras that "lift" blacks to grey (as the KB-700 does) read. Darker is still safer:
  look at a black card in the shop's or seller's sample photos.
- **Sharp enough.** Cards read with a slight blur (about 1.5 pixels) but not a soft focus.
  Autofocus that settles, or a fixed focus set for the desk.
- **Big enough in the picture.** A card read down to about 260 pixels long, but larger is
  safer: Full HD (1920 × 1080) or better, with the card filling a good part of the view.
- **Picture settings you can change** in Windows (Settings, Bluetooth & devices, Cameras):
  contrast, sharpness and brightness. On the bench, strong sharpening sends a third of rows to
  review. Whether raising the contrast lets a camera like the KB-700 read isn't tested yet.
- **Little or no "HDR" or "WDR"** processing, or a way to turn it off: it lightens dark areas,
  including the column.
- **A diffused light:** a built-in light that spreads its light, not a bare bright spot over
  the card.

Things the bench shows cameras usually cope with: colour casts, ordinary noise, JPEG
compression, the card turned up to about 35°, and the camera tilted a little.
