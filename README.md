<p align="center">
  <img src="assets/tscore-banner.jpg" width="900" alt="tScore: from punch to podium. Free, offline, Windows and Mac.">
</p>

# tScore

**Free, open-source scoring for motorcycle trials, built for club volunteers at venues with no internet.**

> **Status: early version.** tScore is new and still growing: try it at home before you use it
> at an event.
> Follow progress in [Releases](https://github.com/offdarecord/tScore/releases) and the
> [changelog](CHANGELOG.md).

tScore is a Windows desktop app that:

1. **Scores trials events.** Single or multiple days, classes, sections and laps; DNF/DNS, penalties,
   second classes and sidecars; results ranked with the usual tie-breaks.
2. **Reads punched observer scorecards** with a cheap USB document camera, so nobody types
   scores. Only cards that need a human go to a review queue.
3. **Handles pre-event work.** Imports the online entry list, generates rider numbers, and
   prints card labels with a QR code.
4. **Shows live scores** on a TV or second monitor plugged into the laptop, for riders and
   spectators, while the desk keeps scoring on the laptop's own screen.
5. **Publishes results** as PDF, CSV and JSON, and later directly to results sites, queued
   offline and sent when back in reception.

Everything works offline. Scanned cards keep their photo, and every score has its
history in an audit log.

## Use tScore at your club

tScore is free for any club, region or championship. To bring it to yours, start with
[Bringing tScore to your region](docs/regions/README.md): what it takes, and what to send us. Questions
and offers of help go to [tscoreapp@outlook.com](mailto:tscoreapp@outlook.com).

Website: **<https://offdarecord.github.io/tScore/>**

## Download

Get `tScore-Setup-<version>.exe` from the
[latest release](https://github.com/offdarecord/tScore/releases/latest) and run it (Windows 10 or
11; no administrator password needed). The installer isn't code-signed, so Windows may show
**Windows protected your PC**: choose **More info**, then **Run anyway**. To check that the file
is exactly the one GitHub built, compare its SHA-256 code with the one on the release page:
[Check your download](docs/guide/getting-started.md#check-your-download-optional). Then read
[Getting started](docs/guide/getting-started.md). To remove tScore: Windows Settings → Apps →
tScore → Uninstall.

## See it work

<p>
  <img src="docs/media/manual-entry.png" width="49%" alt="Manual entry: a rider's scores typed as one string of digits, the lap changed with L, and a drawing of the card filling in beside it">
  <img src="docs/media/results.png" width="49%" alt="Results: a class ranked with lap totals, totals and counts of 0s to 5s, marked provisional while cards are missing">
</p>
<p>
  <img src="docs/media/progress.png" width="49%" alt="Progress: which cards are in for every rider and lap, with overdue riders flagged">
  <img src="docs/media/card-labels.png" width="49%" alt="Card labels: a sheet of labels with rider name, class, lap and a QR code on each">
</p>

More in [the tour](docs/tour.md). The pictures use an invented event and come from the real app
(`npm run screenshots`).

## What you need

| Item            | What                                                                                                   | Approx. cost (Nov 2026)   |
| --------------- | ------------------------------------------------------------------------------------------------------ | ------------------------- |
| Laptop          | Windows 10 or 11, 64-bit. Or a Mac (beta) with a recent macOS.                                         | The club's own            |
| Document camera | A USB document camera on a rigid stand, looking straight down at the desk.                             | A$140–200                 |
| Card labels     | Avery **L7651** / J8651 (Officeworks PPS78651): A4, 65 per sheet, 38.1 × 21.2 mm.                      | One pack does many events |
| Printer         | Any A4 printer that takes label sheets.                                                                | The club's own            |
| Black mat       | An A4 sheet of **matte** black EVA foam or black card, under the camera. Not shiny: glare hides holes. | A$5–10                    |

The scan desk comes to about **A$150–220** on top of the laptop. The cameras we've tested, and
where to buy them and the labels: [Recommended hardware](https://offdarecord.github.io/tScore/hardware.html). No camera yet? Cards can be
typed in on **Manual entry** instead. What to look for in a camera, and a 15-minute check when it
arrives: [What you need](docs/guide/getting-started.md#what-you-need). To rehearse a whole event at
home first, download the [Test trial kit](docs/guide/test-trial.md) from the latest release.

## Privacy

tScore will not transfer any information to other networked systems unless specifically
requested by the user or the person installing or operating it, with one exception: when the
laptop is online and no event is open, the Windows app asks GitHub whether a newer version exists
(an ordinary HTTPS request to github.com, which sees the laptop's IP address and the tScore
version), and downloads it if so. See [Updates](docs/guide/getting-started.md#updates).

There are no tScore accounts or servers, and nobody at tScore can see your events or riders.
Results are saved where you choose. Two things to know:

- **Synced folders.** If the laptop's Documents folder is synced to OneDrive, iCloud Drive or
  another cloud service, tScore keeps a backup copy there and that service uploads it to the
  laptop's own account. It holds riders' names; card photos are left out unless you choose to
  include them. See [Events and OneDrive](docs/guide/backups.md#events-and-onedrive-and-other-synced-folders).
- **Entry Place.** If you choose to import from Entry Place, you sign in there in your own browser,
  and tScore asks it for your events and their entry lists.

**Suggest a feature** opens your own email program with text you can read first; tScore sends
nothing itself.

The website's own [privacy section](https://offdarecord.github.io/tScore/#privacy) covers visits,
email updates and card photos you email us.

How we look after security and privacy, including the weekly checks, is in
[SECURITY.md](SECURITY.md).

## For developers

Requirements: Windows 10/11 x64, [Node.js 24 LTS](https://nodejs.org/), Git.

```sh
git clone https://github.com/offdarecord/tScore.git
cd tScore
npm install
npm start
```

| Command               | What it does                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm start`           | Run the desktop app in development mode                                                                                          |
| `npm test`            | Unit tests                                                                                                                       |
| `npm run test:e2e`    | Launch the real app and click through it (Playwright, accessibility check)                                                       |
| `npm run check`       | Lint, format check, type-check and tests (what CI runs)                                                                          |
| `npm run dist`        | Build the Windows installer into `apps/desktop/release/`                                                                         |
| `npm run site`        | Build the website (GitHub Pages) into `_site/`                                                                                   |
| `npm run screenshots` | Refresh the README and tour pictures in `docs/media/`, and the German ones in `docs/media/de/` (demo event; before each release) |

### Layout

| Path              | What                                                             |
| ----------------- | ---------------------------------------------------------------- |
| `packages/core`   | Event model, scoring, ranking, results. Pure TypeScript          |
| `packages/vision` | Card reading. Pure TypeScript; runs in Node and in a Web Worker  |
| `apps/desktop`    | Electron app: main process, preload, React + Mantine UI          |
| `schemas/`        | JSON Schemas for tScore's file formats (MIT)                     |
| `assets/`         | tScore artwork (banner) for the README and project pages         |
| `presets/`        | Class lists, rulesets, label templates, card profiles, as data   |
| `fixtures/`       | Anonymised test data: card images, golden events                 |
| `docs/guide/`     | The user guide, also built into the app as its Help              |
| `docs/adr/`       | Architecture decision records: _why_ things are the way they are |
| `.claude/skills/` | Maintainer workflows for Claude Code                             |

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Licence

- Application: [Apache License 2.0](LICENSE) (see also [NOTICE](NOTICE)).
- File formats in `schemas/`: [MIT](schemas/LICENSE).
- Documentation in `docs/`: [CC BY 4.0](docs/LICENSE).
- The tScore logo, app icon and banner (`assets/`, `apps/desktop/build/icon.*`): **all rights
  reserved**, not covered by the licences above ([details](assets/LICENSE)).
- The Entry Place logo on Entry Place buttons belongs to Entry Place and is used with their
  permission; it isn't covered by the licences above
  ([details](apps/desktop/src/renderer/src/assets/entry-place/LICENSE)).

"tScore" is the name of this project; modified versions should use a different name and their
own icon.
