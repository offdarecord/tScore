# Cameras, mat and light

Which document cameras have been tried with tScore, the kit we recommend, and what to look for
when buying. For setting the camera up, see [Getting started](getting-started.md#what-you-need)
and [Camera setup](#camera-setup) below.

## Camera setup

Check each camera once on each laptop, at home before the first event: **Camera setup** on the
home screen. The scan desk offers it too, above the camera view, for a camera that hasn't been checked (**Check this
camera**, or **Not now**). It takes a few minutes, in three
steps:

1. **Empty mat.** First, stop too much light washing out the picture, as the moving picture
   beside the tips shows: shade the mat, press the small sun on top of the camera until the mat
   looks black in the picture, and leave the camera's own light off. Then clear the mat. tScore checks the mat fills the view, is dark enough (holes
   show as the mat through the card), is matte and plain (no shiny patch, no light weave), and
   is evenly lit (no shadow). A black mat counts as black even when the camera's colour shows
   it dark blue or orange; a dark blue or red cloth still fails. When the picture has a strong
   colour cast, tScore says so and offers **Reset this camera to its own settings**: a cast like
   that is usually a setting left on the camera from before, such as white balance at its
   coolest.
2. **Blank card.** Lay a blank scorecard on the mat, upright as cards are read at the desk.
   tScore finds the card and measures what the camera shows: how dark the black column is
   against the paper, how dark the mat is against the paper, the card's length in pixels, how
   sharp the picture is, and any glare. It also looks for clipped (pure white) paper and a
   shadow across the card. Then, where the camera lets it, **tScore tunes the camera**: it tries
   the camera's picture size, exposure, brightness, contrast, sharpness and white balance, and
   keeps the settings that show the darkest column against the paper and the sharpest card. Each
   setting is judged on several pictures, and kept only when clearly better than the camera's
   own; a camera is never left worse than it started. This can take
   a minute or two: leave the card still. A bar shows how far it has got, and the words under it
   say what is being tried. White balance is judged by how neutral the
   card's paper looks. When settings read the card equally well, tScore keeps automatic exposure
   and white balance (they follow the light through the day), a value away from the very end
   of a control's range, and the largest picture size. Between fixed exposures that both show
   the column clearly dark, it keeps the shorter: a short exposure freezes a camera swaying in
   the wind instead of smearing the picture. If it does keep a fixed exposure, it
   says **Exposure fixed for this light**: check again if the light changes, for example
   outdoors or in a different room. A camera that focuses itself keeps its
   autofocus. Only one without autofocus has its focus distance tuned, slowly and finely.
   A camera with no settings tScore can change gets advice instead: which Windows camera settings
   to change (Settings, Bluetooth & devices, Cameras), such as raising Contrast. When tuning
   keeps the brightness at the very end of its range, tScore says so: some cameras have their
   own brightness buttons, separate from the brightness tScore and Windows set, and if cards
   still come out too bright (or too dark), press the camera's own **−** (or **+**) button.
3. **Test card.** Print tScore's test card (**Save the test card (PDF)**) at actual size (100%,
   not "Fit to page"), cut it out at the corner marks and lay it on the mat, header at the top.
   Its black dots stand for punched holes, one in each section, so no punching is needed. Or
   punch a blank VIC 16 card to the pattern shown. tScore reads it and shows each row right or
   wrong. The printed test card also has a rider label at the top, a QR code and the number
   123, and tScore says whether each read, as the scan desk reads riders' labels. That's advice
   only: the rows alone pass or fail the step. If the label doesn't read, riders' labels may need
   the rider typed in with this camera; check for glare on the label and that the picture is
   sharp.

![tScore's test card: a VIC 16 card with a black dot in each section, and a rider label with a QR code and the number 123](images/test-card.svg)

The pass marks are the limits of what tScore's reader handles, as its camera test bench
measures them, so they move when the reader improves; the check shows each measure next to its
pass mark. It fails a camera, with the reason, when:

| Measure                    | Fails when                                                    |
| -------------------------- | ------------------------------------------------------------- |
| Column ÷ paper             | the black column shows too grey for the reader to find it     |
| Mat ÷ paper                | the mat is too light against the paper (a mid-grey mat fails) |
| Card length in the picture | the card is too small (under about 260 pixels long)           |
| Sharpness (column edges)   | the picture is blurred (about 2 pixels of blur or more)       |
| Glare                      | a bright spot on the card, or glare on the black column       |
| Clipped white              | part of the paper shows pure white                            |

A shadow across the card fails the check if the reader can't read through a hard shadow edge;
where it can, the check points the shadow out without failing, as even light is still safer. A measure within 15% of its limit still passes, marked **Passes, near the limit**.

The result and the settings chosen are kept for that camera on that laptop (by its name and USB
id). Once the blank card step passes, the settings it chose are applied each time the camera is
chosen, also after tScore restarts, even if the empty mat or test card step then fails: neither is
about the picture's sharpness, contrast or colour. If the blank card step doesn't pass, nothing
changes: the camera is left on its own settings. The result and the **Cameras checked** table say which step didn't pass and why, for example **Not passed: empty mat (part of the view isn't on the mat)**. The scan desk says under the camera whether the
check passed, and if not, which step failed, such as "the blank card was blurred", with **Check
again** beside it. When the settings are applied but a later step failed, it says both, such as
"Camera tuned on 8 Dec 2026; check not passed: the test card didn't read right". **Dismiss** hides that line for that
camera on that laptop until it is checked again (the result stays in Camera setup's table), and
**Not now** on the offer to check a camera is remembered the same way.

You choose the camera once on each laptop. Whichever screen you choose it on (Camera setup, the
scan desk, the pre-event check or setting up a card type), the others start with it, with its
rotation and its settings.

**Reset this camera to its own settings**, beside the camera's name in Camera setup, clears its
check and its settings and puts its autofocus, automatic exposure and automatic white balance
back on. Skipping is fine: the desk still works, and doubtful cards
still go to the Review queue.

### When the light changes during the day

The light on the mat changes through an event: the sun moves across a tent, clouds pass, a lamp
is switched on. With **Adjust the camera for the light** on (in the scan desk's Camera section,
on by default), tScore watches the paper, mat and column on each card it reads. When the last
few cards have stayed too bright or too dark, it steps the camera's exposure compensation (or
its brightness) a little, only between cards with the mat clear, and says so under the camera,
for example **Camera brightness adjusted for the light (−8)**. Each change is in the log.

Paper so bright that it's burnt out to white isn't waited on: one card like that is enough for a
step down. If a card lies there and can't be read because of it, tScore turns the camera down
while the card is still on the mat, a step about every second, until it reads. Leave the card
where it is.

When tScore's control is already at the end of its range, it asks for the camera's own button:
**Cards are coming out too bright, and tScore can't turn this camera down further. Press the
camera's own brightness − button.** Turning the switch off puts the camera back where the desk
found it, as Camera setup left it. None of this changes how a card is read: each card is still
read against its own paper, and doubtful rows still go to the Review queue.

### Glare from the camera's own light

Start with the camera's own light **off**, and switch it on only if the picture is too dark or
patchy. The light sits almost straight above the card, so it can shine back into the camera as a
grey patch, most often on the black column. Signs of it: a pale glow near the middle of the
picture, or sections going to the Review queue again and again on cards that are clearly punched.

Try these in order, with the same card each time:

1. Switch the camera's light off.
2. If the picture is now too dark, raise the brightness: run **Camera setup** again.
3. Switch off a ceiling light directly above the mat, or turn the desk so a bright window isn't
   reflected in the card.

## Tested cameras

Tried with real punched cards on a black mat, at the scan desk.

| Camera          | tScore | Result                                                                                                                                                                                                                                                                                                                                              | Settings needed             |
| --------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| INSWAN INS-1    | 0.9.0  | **Reads.** The black column shows dark (about a quarter as bright as the paper).                                                                                                                                                                                                                                                                    | None                        |
| Gawervan KB-700 | 0.9.0  | **Doesn't read: no cards found.** It shows the black column as brown-grey (about 0.6 as bright as the paper) and adds a fine honeycomb texture. tScore can't find the column.                                                                                                                                                                       | None found yet              |
| Gawervan KB-700 | 0.9.3  | **Reads.** Tried with real punched cards.                                                                                                                                                                                                                                                                                                           | Its own brightness − button |
| INSWAN INS-1    | 0.9.3  | **Reads, after pressing the camera's own brightness − button.** It has two brightness controls that add together: its own buttons (tScore and Windows can't see or set these), and Windows' Brightness slider, which tScore sets. Camera setup kept Windows' brightness at the bottom of its range, so only the buttons could turn it down further. | Its own brightness − button |

A camera that doesn't read never gives wrong scores: cards stay unread, and you type them in on
**Manual entry**. From tScore 0.9.1 the reader judges the column against the card's own paper
([#275](https://github.com/offdarecord/tScore/issues/275)), so cameras that show it grey read:
the KB-700 reads with tScore 0.9.3.

Both tested cameras are fine to buy. Each has a **brightness button** on top and an **LED light**
that starts off. When you plug either in, press its brightness button until cards aren't
over-exposed: **Camera setup** shows when it's right. Switch the light on when the light is dim or
patchy; both read cards with it on or off. The KB-700's sturdier neck holds steadier in the wind;
the INS-1 suits a desk under cover. Where to buy them, and cameras that should work but haven't
been tried yet: [Recommended hardware](https://offdarecord.github.io/tScore/hardware.html) on the tScore website.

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
  brighter glare over the holes sends rows to review. The VIC card's black column is itself
  glossy, so under the camera's light a grey band of glare often shows across it: that's
  expected, and tScore still finds and reads the card.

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
  review.
- **Little or no "HDR" or "WDR"** processing, or a way to turn it off: it lightens dark areas,
  including the column.
- **A diffused light:** a built-in light that spreads its light, not a bare bright spot over
  the card.

Things the bench shows cameras usually cope with: colour casts, ordinary noise, JPEG
compression, the card turned up to about 35°, and the camera tilted a little.
