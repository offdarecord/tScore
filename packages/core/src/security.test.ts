import { strFromU8, unzipSync } from 'fflate';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CARD_PROFILES } from './card-profiles.js';
import { cardShareMailto } from './card-share.js';
import type { Results } from './generated/results.js';
import { labelsDocx } from './labels/docx.js';
import { planLabels } from './labels/plan.js';
import { labelTemplate } from './labels/templates.js';
import { computeResults } from './results/compute.js';
import { DEMO_EVENT, DEMO_OPTIONS } from './results/demo-event.test-fixture.js';
import type { EventInput } from './results/model.js';
import { classPictureHtml, csvField, resultsCsv, resultsHtml } from './results/output.js';
import { riderSheetsHtml } from './results/rider-sheet.js';
import { computeSeries, seriesCsv, seriesHtml } from './series.js';
import { newEventSetup } from './setup-defaults.js';
import { suggestionMailto } from './suggestion.js';
import { importResultsFile } from './trp/import.js';

// Which security standard each of these answers is in docs/maintainers/security-standards.md.
// Names here are attacks, not people.

/** Text that would do something if a page, a spreadsheet or Word took it as more than text. */
const HOSTILE = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "' onmouseover='alert(1)",
  '</style></title></td><iframe src="https://example.invalid">',
  '<!-- ',
  ']]><w:p/>',
  '&lt;b&gt;&#x3c;',
  '{{event}} ${1+1}',
  "'); DROP TABLE entry; --",
  '=HYPERLINK("https://example.invalid","x")',
];

/** The demo event with `text` in every place an outsider's words can reach. */
function eventSaying(text: string): EventInput {
  return {
    ...DEMO_EVENT,
    name: text,
    club: text,
    venue: text,
    classes: DEMO_EVENT.classes.map((c) => (c.name === 'Trial 2' ? { ...c, name: text } : c)),
    entries: DEMO_EVENT.entries.map((e) => ({
      ...e,
      riders: e.riders.map(() => ({ givenName: text, familyName: text })),
      club: text,
      classes: e.classes.map((c) => (c === 'Trial 2' ? text : c)),
    })),
  };
}

/** Every page tScore makes for printing or sharing, from the same event. */
function pages(text: string): Record<string, string> {
  const { results: made } = computeResults(eventSaying(text), DEMO_OPTIONS);
  const results: Results = {
    ...made,
    classes: made.classes.map((c) => ({ ...c, note: text })),
  };
  const machines = new Map(DEMO_EVENT.entries.map((e) => [e.number, text]));
  const thanks = {
    sections: [{ section: 1, name: text, observer: text }],
    officials: [{ role: text, name: text }],
  };
  const revisionNote = { replaces: 1, replacedAt: text, reason: text, changes: [text] };
  const opts = { gaps: [], dates: text, footer: text, machines, thanks, revisionNote };
  const cls = results.classes[0]!;
  const rules = { points: [20], ties: 'share' as const };
  return {
    'results PDF': resultsHtml(results, opts),
    'results summary PDF': resultsHtml(results, { ...opts, layout: 'summary' }),
    'results page for phones': resultsHtml(results, { ...opts, medium: 'phone' }),
    'class picture': classPictureHtml(results, cls, 0, { gaps: [], dates: text }),
    'series PDF': seriesHtml(computeSeries([{ round: 1, results }], rules), {
      name: text,
      roundLabels: [text],
      rules,
      footer: text,
    }),
    'rider sheets': riderSheetsHtml(
      results.classes.flatMap((c) =>
        c.entries.map((entry) => ({
          cls: c,
          entry,
          place: '1st',
          placed: 1,
          machine: text,
          cards: [{ day: 1, lap: 1, byHand: true, changes: [] }],
        })),
      ),
      { results, provisional: false, dates: text, footer: text },
    ),
  };
}

/** The tags and attribute names a browser would see: what the page is made of, without its text. */
function shape(html: string): string[] {
  return [...html.replace(/<style>[\s\S]*?<\/style>/g, '').matchAll(/<[/!a-zA-Z][^>]*>/g)].map(
    ([tag]) => tag.replace(/"[^"]*"/g, '""'),
  );
}

describe('pages for printing and sharing', () => {
  const plain = pages('Plain');

  it.each(HOSTILE)('are built the same whatever a name, club, class or note says: %s', (text) => {
    for (const [page, html] of Object.entries(pages(text))) {
      expect(shape(html), page).toEqual(shape(plain[page]!));
    }
  });

  it('are built the same for any text at all', async () => {
    const nasty = fc.string({
      unit: fc.constantFrom('<', '>', '"', "'", '&', '/', '=', '!', '-', 'a', ' ', '`', ';'),
      minLength: 1,
      maxLength: 24,
    });
    // A name that is blank once tidied leaves its line out, which changes the page honestly.
    await fc.assert(
      fc.property(nasty, (junk) => {
        for (const [page, html] of Object.entries(pages(`N${junk}N`))) {
          expect(shape(html), page).toEqual(shape(plain[page]!));
        }
      }),
      { numRuns: 60 },
    );
  });

  it('run nothing and fetch nothing', () => {
    for (const [page, html] of Object.entries(plain)) {
      expect(html, `${page} shows the words under test`).toContain('Plain');
      expect(html, page).not.toMatch(/<script|<iframe|<object|<embed|<link|\son\w+=|javascript:/i);
      expect(html, page).not.toMatch(/(?:src|srcset|poster)="(?!data:image\/)/i);
      expect(html, page).not.toMatch(/@import|url\((?!["']?data:)/i);
    }
  });
});

describe('spreadsheet files (CSV)', () => {
  /** What a spreadsheet reads back (RFC 4180). */
  function read(csv: string): string[][] {
    const rows: string[][] = [[]];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < csv.length; i++) {
      const c = csv[i]!;
      if (quoted) {
        if (c !== '"') cell += c;
        else if (csv[i + 1] === '"') cell += csv[i++];
        else quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === ',' || c === '\n') {
        rows.at(-1)!.push(cell);
        cell = '';
        if (c === '\n') rows.push([]);
      } else if (c !== '\r') cell += c;
    }
    return rows;
  }

  it('hold no formula, and keep every name in its own cell', async () => {
    const text = fc.string({
      unit: fc.constantFrom('=', '+', '-', '@', '\t', '\r', '\n', '"', ',', "'", 'A', '1'),
      minLength: 1,
      maxLength: 12,
    });
    await fc.assert(
      fc.property(text, (v) => {
        const [row, ...more] = read(`${csvField(v)},end`.replace(/,end$/, ',end\n'));
        // One cell, then the next: nothing in the text started a cell or a row of its own.
        expect(row).toHaveLength(2);
        expect(more).toEqual([[]]);
        if (v !== '-') expect(row![0]).not.toMatch(/^[=+\-@\t\r]/);
      }),
      { numRuns: 500 },
    );
  });

  it('carry hostile names through the results and series files as text', () => {
    for (const text of ['=1+1', '+1', '-1+1', '@SUM(A1)', '\t=1+1']) {
      const { results } = computeResults(eventSaying(text), DEMO_OPTIONS);
      const rules = { points: [20], ties: 'share' as const };
      const tally = computeSeries([{ round: 1, results }], rules);
      const opts = { name: text, roundLabels: [text], rules, footer: '' };
      for (const csv of [resultsCsv(results), seriesCsv(tally, opts)]) {
        for (const cell of read(csv.replace(/^\uFEFF/, '')).flat()) {
          expect(cell).not.toMatch(/^[=+@\t\r]|^-./);
        }
      }
    }
  });
});

describe('card labels (Word)', () => {
  const usual = newEventSetup('2027-02-06');
  const setup = {
    ...usual,
    event: { name: 'X', code: 'X1' },
    classes: [{ name: 'Trial 2', order: 1, days: { '1': { sections: 5, laps: 2 } } }],
  };
  const doc = (name: string) => {
    const template = labelTemplate(undefined);
    const plan = planLabels(
      setup,
      [
        {
          number: 1,
          riders: [{ givenName: name, familyName: name }],
          competitionStatus: 'competitive',
          status: 'riding',
          classes: [setup.classes[0]!.name],
        },
      ],
      template,
    );
    const files = unzipSync(labelsDocx(plan.slots, template, { code: name }));
    return { files, xml: strFromU8(files['word/document.xml']!) };
  };

  it.each(HOSTILE)('stay one document of plain text: %s', (text) => {
    const { files, xml } = doc(text);
    expect(shape(xml)).toEqual(shape(doc('Plain').xml));
    // No macros, no links to anything outside the file.
    expect(Object.keys(files).join()).not.toMatch(/vba|\.bin/i);
    for (const [name, data] of Object.entries(files)) {
      if (name.endsWith('.rels')) expect(strFromU8(data)).not.toContain('TargetMode="External"');
    }
  });
});

describe('links that open the email app', () => {
  const extra = 'x&bcc=someone@example.invalid&attach=C:\\secret.txt\r\nBcc: a@example.invalid#?';

  it("can't be given another address, heading or attachment", () => {
    const links = [
      suggestionMailto(extra),
      cardShareMailto({ ...CARD_PROFILES[0]!, name: extra }, extra, extra),
    ];
    for (const link of links) {
      const url = new URL(link!);
      expect(url.protocol).toBe('mailto:');
      expect(url.pathname).toMatch(/^[\w.+-]+@[\w.-]+$/);
      expect([...url.searchParams.keys()]).toEqual(['subject', 'body']);
      expect(link).not.toMatch(/[\r\n]/);
    }
  });
});

describe('a results file from outside', () => {
  it('is read or refused, whatever is in it, and never changes how tScore works', async () => {
    const good = JSON.stringify(computeResults(DEMO_EVENT, DEMO_OPTIONS).results);
    const tricks = [
      `{"__proto__":{"hacked":true},"protocol":"trials-result/0.1"}`,
      `{"protocol":"trials-result/0.1","constructor":{"prototype":{"hacked":true}}}`,
      good.replace('{', '{"__proto__":{"hacked":true},'),
    ];
    for (const text of tricks) {
      try {
        importResultsFile(JSON.parse(text));
      } catch (err) {
        // Refused in words, with a code; not a crash part-way through.
        expect((err as { code?: string }).code).toBeTypeOf('string');
      }
      expect(({} as { hacked?: boolean }).hacked).toBeUndefined();
    }
    await fc.assert(
      fc.property(fc.jsonValue(), (json) => {
        for (const data of [json, { protocol: 'trials-result/0.1', event: json, classes: json }]) {
          try {
            importResultsFile(data);
          } catch (err) {
            expect((err as { code?: string }).code, String(err)).toBeTypeOf('string');
          }
        }
      }),
      { numRuns: 300 },
    );
  });
});
