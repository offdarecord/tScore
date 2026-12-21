import { describe, expect, it } from 'vitest';
import type { Entry, Results } from '../generated/results.js';
import { validateResults } from '../results-validation.js';
import { computeResults } from './compute.js';
import { DEMO_EVENT, DEMO_OPTIONS } from './demo-event.test-fixture.js';
import { gateTieBreaks } from '../scores.js';
import {
  classPictureHtml,
  pictureParts,
  BOM,
  gapWords,
  lapColumns,
  ordinal,
  placeChanges,
  placeLabels,
  resultsCsv,
  resultsHtml,
  sectionsCsv,
  sectionsCsvPath,
  thanksFromSetup,
  tieBreakWords,
} from './output.js';

const report = computeResults(DEMO_EVENT, DEMO_OPTIONS);
const trial2 = () => {
  const c = report.results.classes.find((x) => x.name === 'Trial 2');
  if (!c) throw new Error('no Trial 2');
  return c;
};

/** One rider's block (a tbody) in the printable results. */
const riderBlock = (html: string, name: string) =>
  new RegExp(`<tbody[^>]*>(?:(?!</tbody>).)*${name}(?:(?!</tbody>).)*</tbody>`, 's').exec(
    html,
  )?.[0] ?? '';

const entry = (over: Partial<Entry>): Entry => ({
  number: 1,
  riders: [{ name: 'A B' }],
  competition_status: 'competitive',
  status: 'finished',
  position: 1,
  total: 0,
  ...over,
});

describe('place labels', () => {
  it('writes ordinals the Australian way', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th',
    ]); // prettier-ignore
  });

  it('marks every rider in a shared placing, and names the other groups', () => {
    expect(
      placeLabels([
        entry({ position: 1 }),
        entry({ position: 2 }),
        entry({ position: 2, tied_with_previous: true }),
        entry({ position: 4 }),
        entry({ competition_status: 'no_award', position: null }),
        entry({ competition_status: 'non_competitive', position: null, total: null }),
        entry({ status: 'dnf', position: null }),
        entry({ status: 'dns', position: null, total: null }),
      ]),
    ).toEqual(['1st', '2nd=', '2nd=', '4th', 'NA', 'NC', 'DNF', 'DNS']);
  });
});

describe('the results CSV', () => {
  const csv = resultsCsv(report.results);
  const lines = csv.slice(BOM.length).trimEnd().split('\r\n');

  it('starts with a byte-order mark so Excel reads names with accents correctly', () => {
    expect(csv.startsWith(BOM)).toBe(true);
    expect(lines[0]).toBe(
      'Class,Place,Name,Club,Status,Lap 1,Lap 2,Penalties,Total,0s,1s,2s,3s,5s',
    );
  });

  it("leaves out a non-competitive rider's lap scores, penalties and total, keeping counts", () => {
    const nc = lines.find((l) => l.includes(',Pat Test,'));
    expect(nc).toMatch(/^Trial 2,NC,Pat Test,,,,,,,\d+,\d+,\d+,\d+,\d+$/);
  });

  it('has one row per entry per class', () => {
    const entries = report.results.classes.reduce((n, c) => n + c.entries.length, 0);
    expect(lines).toHaveLength(entries + 1);
  });

  it("doesn't let a name or club run as a spreadsheet formula", () => {
    const sneaky: Results = {
      ...report.results,
      classes: [
        {
          ...trial2(),
          entries: [entry({ riders: [{ name: '=HYPERLINK("x")' }], club: '+Club, Inc' })],
        },
      ],
    };
    expect(resultsCsv(sneaky)).toContain(`"'=HYPERLINK(""x"")","'+Club, Inc"`);
  });
});

describe('a picture per class (#547)', () => {
  it('shares a long class evenly, at most 20 riders a picture', () => {
    expect(pictureParts(0)).toEqual([{ from: 0, to: 0 }]);
    expect(pictureParts(20)).toEqual([{ from: 0, to: 20 }]);
    expect(pictureParts(21)).toEqual([
      { from: 0, to: 11 },
      { from: 11, to: 21 },
    ]);
    expect(pictureParts(45).map((p) => p.to - p.from)).toEqual([15, 15, 15]);
  });

  const cls = trial2();
  const opts = { gaps: [], dates: 'Sat 6 Feb 2027' };

  it('shows the event, the class and its riders in the summary layout, with the credit', () => {
    const html = classPictureHtml(report.results, cls, 0, opts);
    expect(html).toContain(`<h1>${report.results.event.name}</h1>`);
    expect(html).toContain('Sat 6 Feb 2027');
    expect(html).toContain('<table class="summary">');
    expect(html).toContain('Results brought to you by');
    expect(html).not.toMatch(/<script|src="http/);
    expect(html).not.toContain('of 1)');
  });

  it("never shows a non-competitive rider's scores", () => {
    const html = classPictureHtml(report.results, cls, 0, opts);
    const row = /<tr class="rider[^"]*">(?:(?!<\/tr>).)*Pat Test(?:(?!<\/tr>).)*<\/tr>/s.exec(
      html,
    )?.[0];
    expect(row).toContain('>NC<');
    expect(row).toContain('<td class="n total"></td>');
  });

  it('numbers the pictures of a long class, keeping places from the whole class', () => {
    const long = { ...cls, entries: Array.from({ length: 3 }, () => cls.entries).flat() };
    long.entries = [...long.entries, ...long.entries].slice(0, 24);
    const first = classPictureHtml(report.results, long, 0, opts);
    const second = classPictureHtml(report.results, long, 1, opts);
    expect(first).toContain('<span class="part">(1 of 2)</span></h2>');
    expect(second).toContain('<span class="part">(2 of 2)</span></h2>');
    expect(first.match(/<tr class="rider/g)).toHaveLength(12);
    expect(second.match(/<tr class="rider/g)).toHaveLength(12);
    // The 13th rider is placed as in the whole class (with its count-back mark, if any).
    const place = /<tr class="rider[^"]*"><td class="place">([^<]*)</.exec(second)?.[1] ?? '';
    expect(place.replaceAll('*', '')).toBe(placeLabels(long.entries)[12]);
  });

  it('says PROVISIONAL while cards are missing', () => {
    const gaps = [
      { kind: 'missing_card', number: 1, className: 'Trial 2', day: 1, lap: 2 },
    ] as const;
    expect(classPictureHtml(report.results, cls, 0, { ...opts, gaps })).toContain(
      'PROVISIONAL: positions may change.',
    );
  });
});

describe('the results page for phones (#96)', () => {
  const base = { gaps: [], dates: 'Sat 6 Feb 2027', footer: 'tScore', medium: 'phone' } as const;
  const page = resultsHtml(report.results, base);
  const print = resultsHtml(report.results, { ...base, medium: 'print' });

  it('fits a phone, loads nothing and runs nothing', () => {
    expect(page).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">');
    expect(page).toContain(`default-src 'none'; img-src data:`);
    expect(page).not.toMatch(/<script|src="http|@import|url\(/i);
    expect(print).not.toContain('viewport');
  });

  it('links to each class, and lets wide tables scroll sideways', () => {
    expect(page).toMatch(/<nav aria-label="Classes"><a href="#class-1">/);
    expect(page).toContain('<section id="class-1">');
    expect(page.match(/<div class="scroll"><table/g)?.length).toBe(
      page.match(/<section id=/g)?.length,
    );
  });

  it('holds what the PDF holds, so the same publishing rules apply', () => {
    const body = (h: string) =>
      h
        .slice(h.indexOf('</nav>') > 0 ? h.indexOf('</nav>') : h.indexOf('<body>'))
        .replace(/<section id="class-\d+">/g, '<section>')
        .replace(/<div class="scroll">|<\/div>(?=\s*<\/section>|<p class="skipnote)/g, '');
    expect(riderBlock(page, 'Pat Test')).toBe(riderBlock(print, 'Pat Test'));
    expect(body(page)).toContain(riderBlock(print, 'Pat Test'));
  });

  it('works for the summary too', () => {
    const summary = resultsHtml(report.results, { ...base, layout: 'summary' });
    expect(summary).toContain('<div class="scroll"><table class="summary">');
  });
});

describe('the printable results (PDF)', () => {
  const html = resultsHtml(report.results, { gaps: [], dates: 'Sat 6 Feb 2027', footer: 'tScore' });

  it('has a table per class, headed with its sections, laps and rider counts', () => {
    expect(lapColumns(trial2()).map((c) => c.label)).toEqual(['Lap 1', 'Lap 2']);
    expect(html).toContain('<h2>Trial 2<span> · 5 sections × 2 laps</span></h2>');
    // Entered, started, finished and placed, under the heading.
    expect(html).toMatch(/<\/h2>\s*<p class="counts"><b>6<\/b> entered · <b>\d+<\/b> started/);
    expect(html).not.toContain('PROVISIONAL');
  });

  it("never contains a non-competitive rider's scores", () => {
    const block = riderBlock(html, 'Pat Test');
    expect(block).toContain('>NC<');
    // One line, no lap label, no section scores, no penalty or total: only the counts.
    expect(block.match(/<tr/g)).toHaveLength(1);
    expect(block).toContain(
      '<td class="lap"></td><td class="s" colspan="5"></td><td class="n"></td><td class="n"></td><td class="n total"></td>',
    );
  });

  it('is marked provisional, saying why, while cards are missing', () => {
    const gaps = [
      { kind: 'missing_card', number: 1, className: 'Trial 2', day: 1, lap: 2 },
      { kind: 'missing_card', number: 1, className: 'Trial 3', day: 1, lap: 2 },
      { kind: 'undecided_score', number: 2, className: 'Trial 2', day: 1, lap: 1, section: 3 },
    ] as const;
    expect(gapWords(gaps)).toBe('1 card still missing and 1 score undecided.');
    expect(resultsHtml(report.results, { gaps, dates: '', footer: '' })).toContain(
      'PROVISIONAL: 1 card still missing and 1 score undecided. Positions may change.',
    );
  });

  it('escapes names, so a name can never become markup', () => {
    const odd: Results = {
      ...report.results,
      classes: [{ ...trial2(), entries: [entry({ riders: [{ name: '<b>Al & Co</b>' }] })] }],
    };
    const out = resultsHtml(odd, { gaps: [], dates: '', footer: '' });
    expect(out).toContain('&lt;b&gt;Al &amp; Co&lt;/b&gt;');
    expect(out).not.toContain('<b>Al');
  });

  it('shows the event logo by the title and sponsors at the end, and nothing but pictures', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const jpg = 'data:image/jpeg;base64,/9j/4AAQ';
    const out = resultsHtml(report.results, {
      gaps: [],
      dates: '',
      footer: '',
      logos: { event: png, sponsors: [jpg, 'data:text/html;base64,PHNjcmlwdD4=', 'x" onerror="y'] },
    });
    expect(out).toContain(`<img class="event-logo" src="${png}" alt="">`);
    expect(out).toContain(
      `Supported by</p><div><img class="sponsor-logo" src="${jpg}" alt=""></div>`,
    );
    expect(out).not.toContain('text/html');
    expect(out).not.toContain('onerror');
    expect(html).not.toContain('Supported by');
  });

  it('explains the tie-break rule in words', () => {
    expect(tieBreakWords(report.results)).toBe(
      'Lowest total wins. Ties are split by most 0s, then most 1s, then most 2s, then most 3s, then fewest 5s, then a ride-off.',
    );
  });
});

describe('final results and revisions', () => {
  const final = (revision: number, event = DEMO_EVENT) =>
    computeResults(event, { ...DEMO_OPTIONS, status: 'final', revision }).results;

  it('prints FINAL instead of PROVISIONAL, with the revision from 2 on', () => {
    const html = resultsHtml(final(1), { gaps: [], dates: '', footer: '' });
    expect(html).toContain('FINAL RESULTS');
    expect(html).not.toContain('REVISION');
    expect(html).not.toContain('PROVISIONAL');
    const revised = resultsHtml(final(2), {
      gaps: [],
      dates: '',
      footer: '',
      revisionNote: {
        replaces: 1,
        replacedAt: 'Sat 6 Feb 2027 17:05',
        reason: 'Rider 2 <card misread>',
        changes: ['Trial 2: rider 2, 2nd → 1st'],
      },
    });
    expect(revised).toContain('FINAL RESULTS · REVISION 2');
    expect(revised).toContain('Replaces revision 1 of Sat 6 Feb 2027 17:05.');
    expect(revised).toContain('Rider 2 &lt;card misread&gt;');
    expect(revised).toContain('<li>Trial 2: rider 2, 2nd → 1st</li>');
  });

  it('lists the places that changed, and riders added or removed', () => {
    const before = final(1);
    expect(placeChanges(before, before)).toEqual([]);
    // A big penalty on rider 1 moves them down; everyone they passed moves up.
    const event = {
      ...DEMO_EVENT,
      entries: DEMO_EVENT.entries.map((e) =>
        e.number === 1
          ? { ...e, penalties: [...(e.penalties ?? []), { points: 50, reason: 'time' as const }] }
          : e,
      ),
    };
    const changes = placeChanges(before, final(2, event));
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.some((c) => c.includes('rider 1,') && c.includes('→'))).toBe(true);
    const fewer = {
      ...before,
      classes: before.classes.map((c) => ({
        ...c,
        entries: c.entries.filter((e) => e.number !== 1),
      })),
    };
    expect(placeChanges(before, fewer).some((c) => c.endsWith('removed'))).toBe(true);
  });
});

describe('thanking observers and officials (PDF)', () => {
  const setup = {
    days: [
      {
        day: 1,
        section_details: [
          { section: 1, name: 'Creek bed', observer: 'Pat Brown & Sam Lee' },
          { section: 2, name: 'Rock step' },
          { section: 4, observer: '<b>Alex</b>' },
        ],
      },
    ],
    officials: [{ role: 'Clerk of Course', name: 'Jo Smith' }],
  };

  it('lists sections with their names and observers, then other officials', () => {
    const thanks = thanksFromSetup(setup);
    expect(thanks?.sections.map((s) => s.section)).toEqual([1, 2, 4]);
    const html = resultsHtml(report.results, {
      gaps: [],
      dates: '',
      footer: '',
      ...(thanks && { thanks }),
    });
    expect(html).toContain('Thanks to our observers and officials');
    expect(html).toContain('<span>Section 1 · Creek bed</span>: Pat Brown &amp; Sam Lee');
    expect(html).toContain('<span>Clerk of Course</span>: Jo Smith');
    // Names are text, never markup.
    expect(html).toContain('&lt;b&gt;Alex&lt;/b&gt;');
    expect(html).not.toContain('<b>Alex</b>');
  });

  it('says the day for a two-day event', () => {
    const two = {
      ...setup,
      days: [...setup.days, { day: 2, section_details: [{ section: 1, observer: 'Kim' }] }],
    };
    expect(thanksFromSetup(two)?.sections.at(-1)).toEqual({ day: 2, section: 1, observer: 'Kim' });
  });

  it('is left out when turned off, or with nobody to thank', () => {
    expect(thanksFromSetup({ ...setup, thanks_on_results: false })).toBeUndefined();
    expect(
      thanksFromSetup({ days: [{ day: 1, section_details: [{ section: 1, name: 'Creek' }] }] }),
    ).toBeUndefined();
    expect(thanksFromSetup({ days: [{ day: 1 }] })).toBeUndefined();
    expect(resultsHtml(report.results, { gaps: [], dates: '', footer: '' })).not.toContain(
      'Thanks to our',
    );
  });
});

describe("every section's score (#163)", () => {
  const html = resultsHtml(report.results, { gaps: [], dates: '', footer: '' });

  it('prints a one-day rider as a block, one line per lap, with no rider number', () => {
    const block = riderBlock(html, 'Alex Example');
    expect(block.match(/<tr/g)).toHaveLength(2);
    // Lap 1 of rider 1: 0, 1, 0, 2, 0 then the lap total, bold.
    expect(block).toContain(
      '<td class="lap">L1</td><td class="s clean">0</td><td class="s">1</td><td class="s clean">0</td><td class="s">2</td><td class="s clean">0</td><td class="n laptotal">3</td>',
    );
    expect(block).toContain('<td class="lap">L2</td>');
    // Place, rider, penalty, total and counts span the block.
    expect(block).toContain('<td class="place" rowspan="2">');
    expect(block).toContain('<td class="n total" rowspan="2">4</td>');
    expect(html).not.toContain('No.</th>');
    expect(html).not.toContain('Day</th>');
    expect(html).toMatch(
      /<th>Place<\/th><th>Rider<\/th><th>Lap<\/th><th class="s">1<\/th>.*<th class="s">5<\/th><th class="n">Lap<\/th><th class="n">Pen\.<\/th><th class="n">Total<\/th><th class="n">0s<\/th>/,
    );
  });

  it('greys a clean, bolds a 5, and bands every other rider', () => {
    const dnf = riderBlock(html, 'Chris Dummy');
    expect(dnf).toContain('<td class="s fail">5</td>');
    expect(html).toContain('<tbody class="rider band');
    expect(html).toMatch(/td\.s\.clean \{ color: #8c8c8c; \}/);
    // A rider's block never splits across a page.
    expect(html).toContain('tbody.rider { break-inside: avoid;');
  });

  it("leaves a DNF rider's lap not ridden empty, without saying a card is missing", () => {
    const dnf = riderBlock(html, 'Chris Dummy');
    expect(dnf).toContain('<td class="lap">L2</td><td class="s nocard" colspan="5"></td>');
    expect(dnf).not.toContain('No card in yet');
  });

  it("prints the machine under the name, never the rider's club (#371)", () => {
    const out = resultsHtml(report.results, {
      gaps: [],
      dates: '',
      footer: '',
      machines: new Map([[1, 'Example <250>']]),
    });
    expect(riderBlock(out, 'Alex Example')).toContain(
      '<div class="name">Alex Example</div><div class="machine">Example &lt;250&gt;</div>',
    );
    expect(riderBlock(out, 'Alex Example')).not.toContain('Example Motorcycle Club');
  });

  // Two days, a different number of sections each day, a section cancelled from lap 2 on day 1,
  // a card not in yet and a DNF rider. Invented riders.
  const twoDay = computeResults(
    {
      ...DEMO_EVENT,
      days: [
        { day: 1, date: '2027-02-06' },
        { day: 2, date: '2027-02-07' },
      ],
      classes: [
        {
          name: 'Trial 2',
          order: 1,
          scored: true,
          days: [
            { day: 1, sections: 3, laps: 2, skipped: [{ section: 2, fromLap: 2 }] },
            { day: 2, sections: 4, laps: 1 },
          ],
        },
      ],
      entries: DEMO_EVENT.entries
        .filter((e) => [1, 2, 5].includes(e.number))
        .map((e) => ({ ...e, classes: ['Trial 2'] })),
      cards: [
        { number: 1, day: 1, lap: 1, scores: [0, 1, 5] },
        { number: 1, day: 1, lap: 2, scores: [0, 3, 1] },
        { number: 1, day: 2, lap: 1, scores: [2, 0, 0, 1] },
        { number: 2, day: 1, lap: 1, scores: [1, 1, 1] },
        { number: 2, day: 1, lap: 2, scores: [0, 0, 0] },
        { number: 5, day: 1, lap: 1, scores: [5, 5, 3] },
      ],
    },
    { ...DEMO_OPTIONS, status: 'provisional', privacy: {} },
  );
  const two = resultsHtml(twoDay.results, { gaps: twoDay.gaps, dates: '', footer: '' });

  it('heads a two-day class by day, capitalised, with the widest day’s sections', () => {
    expect(two).toContain(
      '<h2>Trial 2<span> · Day 1: 3 sections × 2 laps; Day 2: 4 sections × 1 lap</span></h2>',
    );
    expect(two).toContain('<th class="s">4</th><th class="n">Lap</th><th class="n">Day</th>');
  });

  it('labels laps by day, totals each day once, and rules a dashed line between days', () => {
    const block = riderBlock(two, 'Alex Example');
    expect(block.match(/<tr/g)).toHaveLength(3);
    // Day 1 lap 1, three sections, then a blank where day 2's fourth section would be.
    expect(block).toContain(
      '<td class="lap">D1 L1</td><td class="s clean">0</td><td class="s">1</td><td class="s fail">5</td><td class="s"></td><td class="n laptotal">6</td><td class="n daytotal" rowspan="2">7</td>',
    );
    expect(block).toContain(
      '<tr class="newday"><td class="lap">D2 L1</td><td class="s">2</td><td class="s clean">0</td><td class="s clean">0</td><td class="s">1</td><td class="n laptotal">3</td><td class="n daytotal">3</td></tr>',
    );
  });

  it('shows a skipped section as a dash, never 0, with a note under the class', () => {
    const block = riderBlock(two, 'Alex Example');
    expect(block).toContain(
      '<td class="lap">D1 L2</td><td class="s clean">0</td><td class="s skip">-</td><td class="s">1</td>',
    );
    expect(two).toContain(
      '<p class="skipnote">- = section not scored (cancelled): Day 1 section 2 from lap 2.</p>',
    );
    expect(html).not.toContain('<p class="skipnote">');
  });

  it('says "No card in yet" across a lap whose card isn’t in', () => {
    const block = riderBlock(two, 'Sam Sample');
    expect(block).toContain(
      '<td class="lap">D2 L1</td><td class="s nocard" colspan="4">No card in yet</td><td class="n laptotal"></td>',
    );
    expect(two).toContain('PROVISIONAL: 1 card still missing.');
  });

  it("keeps every lap's section scores in the results payload, valid against the schema", () => {
    // What a results site or Entry Place receives: the same payload the PDF and CSV are built from.
    expect(validateResults(twoDay.results)).toEqual({ ok: true, value: twoDay.results });
    const alex = twoDay.results.classes[0]?.entries.find((e) => e.number === 1);
    expect(alex?.days?.map((d) => d.laps.map((l) => l.sections))).toEqual([
      [
        [0, 1, 5],
        [0, null, 1],
      ],
      [[2, 0, 0, 1]],
    ]);
    expect(twoDay.results.classes[0]?.days[0]?.skipped).toEqual([{ section: 2, from_lap: 2 }]);
  });

  it('shows DNF as the day total on each day a DNF rider didn’t finish (#416)', () => {
    // Marked DNF before #416 (no days): the days with a card missing, here both days.
    const block = riderBlock(two, 'Chris Dummy');
    expect(block).toContain('<td class="n daytotal" rowspan="2">DNF</td>');
    expect(block).toContain(
      '<tr class="newday"><td class="lap">D2 L1</td><td class="s nocard" colspan="4"></td><td class="n laptotal"></td><td class="n daytotal">DNF</td></tr>',
    );
  });

  it('fits 30 sections across portrait A4 by printing the class smaller', () => {
    const wide = (sections: number) =>
      resultsHtml(
        computeResults(
          {
            ...DEMO_EVENT,
            classes: [
              { name: 'Trial 2', order: 1, scored: true, days: [{ day: 1, sections, laps: 1 }] },
            ],
            entries: DEMO_EVENT.entries.filter((e) => e.number === 1),
            cards: [
              { number: 1, day: 1, lap: 1, scores: Array.from({ length: sections }, () => 0) },
            ],
          },
          { ...DEMO_OPTIONS, privacy: {} },
        ).results,
        { gaps: [], dates: '', footer: '' },
      );
    const widths = (out: string) =>
      [...out.matchAll(/<col style="width:([\d.]+)mm">/g)].map((m) => Number(m[1]));
    expect(wide(10)).toContain('<table class="scores">');
    expect(wide(20)).toContain('<table class="scores wide">');
    expect(wide(30)).toContain('<table class="scores widest">');
    for (const n of [10, 15, 20, 30]) {
      const cols = widths(wide(n));
      // Every fixed column plus the sections leave the rider column at least 28 mm of A4's 186.
      expect(186 - cols.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(28);
      expect(cols.length).toBe(n + 10);
    }
  });
});

describe('the section-scores CSV (#163)', () => {
  const lines = (csv: string) => csv.slice(BOM.length).trimEnd().split('\r\n');

  it('has one row per rider per lap, with every section and the lap total', () => {
    const rows = lines(sectionsCsv(report.results));
    expect(rows[0]).toBe('class,place,rider,club,day,lap,S1,S2,S3,S4,S5,lap_total');
    expect(rows).toContain('Trial 2,1st,Sam Sample,Example Motorcycle Club,1,1,1,0,0,0,3,4');
    expect(rows).toContain('Trial 2,2nd,Alex Example,Example Motorcycle Club,1,2,0,0,0,1,0,1');
    // A DNF rider's lap not ridden is empty; non-competitive and DNS riders have no rows.
    expect(rows).toContain('Trial 2,DNF,Chris Dummy,,1,2,,,,,,');
    expect(rows.some((r) => r.includes('Pat Test') || r.includes('Lee Absent'))).toBe(false);
    // Juniors' surnames as initials, as in every published output.
    expect(rows).toContain('Juniors,1st,Riley M.,,1,1,0,0,1,0,0,1');
    // Sidecars by both names.
    expect(rows.filter((r) => r.includes('Morgan Sample & Taylor Sample'))).toHaveLength(2);
  });

  it('marks a skipped section "-" and leaves a missing card empty', () => {
    const results = computeResults(
      {
        ...DEMO_EVENT,
        classes: [
          {
            name: 'Trial 2',
            order: 1,
            scored: true,
            days: [{ day: 1, sections: 3, laps: 2, skipped: [{ section: 2, fromLap: 2 }] }],
          },
        ],
        entries: DEMO_EVENT.entries.filter((e) => e.number === 1),
        cards: [{ number: 1, day: 1, lap: 2, scores: [1, 0, 2] }],
      },
      { ...DEMO_OPTIONS, status: 'provisional', privacy: {} },
    ).results;
    expect(lines(sectionsCsv(results))).toEqual([
      'class,place,rider,club,day,lap,S1,S2,S3,lap_total',
      'Trial 2,1st,Alex Example,Example Motorcycle Club,1,1,,,,',
      'Trial 2,1st,Alex Example,Example Motorcycle Club,1,2,1,-,2,3',
    ]);
  });

  it('is saved beside the summary', () => {
    expect(sectionsCsvPath('C:\\x\\DEMO1 results 2027-02-06.csv')).toBe(
      'C:\\x\\DEMO1 results 2027-02-06 sections.csv',
    );
    expect(sectionsCsvPath('/x/results')).toBe('/x/results sections.csv');
  });
});

describe('a gate trial (ADR 0018)', () => {
  const gate = computeResults(
    {
      ...DEMO_EVENT,
      scoring: {
        scoreValues: [0, 1, 2, 3, 5],
        direction: 'high_wins',
        tieBreaks: gateTieBreaks([0, 1, 2, 3, 5]),
        sectionRule: 'sum_of_gates',
      },
    },
    DEMO_OPTIONS,
  ).results;

  it('counts the scores the tie-breaks use, 11s down to 1s, in the CSV', () => {
    const head = resultsCsv(gate).slice(BOM.length).split('\r\n')[0];
    expect(head).toMatch(/,Total,11s,10s,9s,8s,7s,6s,5s,4s,3s,2s,1s$/);
  });

  it('says the gate tie-breaks under each table', () => {
    expect(tieBreakWords(gate)).toBe(
      'Highest total wins. Ties are split by most 11s, then most 10s, then most 9s, then most 8s, then most 7s, then most 6s, then most 5s, then most 4s, then most 3s, then most 2s, then most 1s, then a ride-off.',
    );
  });
});

describe('the summary results PDF', () => {
  const opts = { gaps: [], dates: 'Sat 6 Feb 2027', footer: 'tScore' };
  const full = resultsHtml(report.results, opts);
  const summary = resultsHtml(report.results, { ...opts, layout: 'summary' });

  it('has one line per rider, with lap totals and counts but no section scores', () => {
    const cls = trial2();
    const section = summary.split('<section>').find((x) => x.includes('<h2>Trial 2<')) ?? '';
    const rows = section.match(/<tr class="rider/g) ?? [];
    expect(rows).toHaveLength(cls.entries.length);
    expect(summary).toContain('<table class="summary">');
    expect(summary).not.toContain('<td class="s');
    expect(full).toContain('<td class="s');
  });

  it('keeps the heading, counts and places of the full PDF, and says where the rest is', () => {
    expect(summary).toContain('<h2>Trial 2<span> · 5 sections × 2 laps</span></h2>');
    expect(summary).toMatch(/<p class="counts"><b>6<\/b> entered/);
    expect(summary).toContain('Summary results');
    expect(summary).toMatch(/Every section(&#39;|')s score is in the full results\./);
    expect(full).not.toContain('Summary results');
  });
});
