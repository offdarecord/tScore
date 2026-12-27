import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { EventSetup } from '../generated/event-setup.js';
import type { EntryInput } from '../results/model.js';
import { alignmentTestDocx, labelsDocx } from './docx.js';
import {
  PLAIN_PAD_MM,
  QR_COLUMN_MM,
  QR_PAD_LEFT_MM,
  QR_PAD_RIGHT_MM,
  QR_SIZE_MM,
  planLabels,
  qrPayload,
  textPadding,
  textWidth,
  type CardLabel,
} from './plan.js';
import { qrMatrix, qrPng } from './qr.js';
import { labelTemplate, LABEL_TEMPLATES } from './templates.js';
import { fitName, textWidthMm } from './text.js';

const twips = (mm: number) => Math.round(mm * 56.6929);

// Invented riders only.
const setup = (days = 1): EventSetup => ({
  schema: 'tscore.event_setup/1',
  event: { name: 'Example Club Trial', code: 'DEMO1' },
  days: Array.from({ length: days }, (_, i) => ({ day: i + 1 })),
  classes: [
    { name: 'Trial 2', days: { '1': { sections: 10, laps: 4 }, '2': { sections: 10, laps: 4 } } },
    { name: 'Juniors', days: { '1': { sections: 10, laps: 3 } } },
    { name: 'Minder', scored: false, days: { '1': { sections: 10, laps: 4 } } },
  ],
});

const rider = (number: number, cls: string, extra: Partial<EntryInput> = {}): EntryInput => ({
  number,
  riders: [{ givenName: 'Avery', familyName: 'Stone' }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: [cls],
  ...extra,
});

const L7651 = labelTemplate('L7651');
const labels = (slots: readonly (CardLabel | null)[]) => slots.filter((s) => s !== null);

describe('planLabels', () => {
  it('gives each rider one label per lap their class rides', () => {
    const plan = planLabels(setup(), [rider(1, 'Trial 2'), rider(2, 'Juniors')], L7651);
    expect(plan.labels).toBe(7);
    expect(plan.riders).toBe(2);
    expect(plan.layout).toBe('row-per-rider');
    // One rider per row: rider 2 starts on the second row.
    expect(plan.slots.map((s) => s && `${s.number}/${s.lap}`)).toEqual([
      '1/1', '1/2', '1/3', '1/4', null, '2/1', '2/2', '2/3',
    ]); // prettier-ignore
    expect(plan.sheets).toBe(1);
  });

  it('skips minders, DNS riders and classes the setup lacks, and says why', () => {
    const plan = planLabels(
      setup(),
      [
        rider(1, 'Minder'),
        rider(2, 'Trial 2', { status: 'dns' }),
        rider(3, 'Trial 9'),
        rider(4, 'Trial 2'),
      ],
      L7651,
    );
    expect(plan.riders).toBe(1);
    expect(plan.skipped.map((s) => `${s.number}:${s.reason}`)).toEqual([
      '1:not_scored',
      '2:dns',
      '3:unknown_class',
    ]);
  });

  it('labels each day at a two-day event, and only the days a class rides', () => {
    const plan = planLabels(setup(2), [rider(1, 'Trial 2'), rider(2, 'Juniors')], L7651);
    expect(plan.labels).toBe(8 + 3);
    const first = labels(plan.slots)[0];
    expect(first?.lapText.text).toBe('D1·LAP 1');
    expect(labels(plan.slots).filter((s) => s.number === 2 && s.day === 2)).toHaveLength(0);
  });

  it('groups by lap, packs, and starts part-way into a sheet', () => {
    const riders = [rider(1, 'Trial 2'), rider(2, 'Juniors')];
    const byLap = planLabels(setup(), riders, L7651, { layout: 'by-lap' });
    expect(byLap.slots.map((s) => s && `${s.number}/${s.lap}`)).toEqual([
      '1/1', '2/1', '1/2', '2/2', '1/3', '2/3', '1/4',
    ]); // prettier-ignore
    const packed = planLabels(setup(), riders, L7651, { layout: 'packed', start: 3 });
    expect(packed.slots.slice(0, 3)).toEqual([null, null, expect.anything()]);
    expect(packed.slots).toHaveLength(2 + 7);
  });

  it('packs automatically when a class rides more laps than labels across a sheet', () => {
    const s = setup();
    const six: EventSetup = {
      ...s,
      classes: [{ name: 'Trial 2', days: { '1': { sections: 10, laps: 6 } } }],
    };
    expect(planLabels(six, [rider(1, 'Trial 2')], L7651).layout).toBe('packed');
  });

  it('prints only the chosen riders and day', () => {
    const plan = planLabels(setup(2), [rider(1, 'Trial 2'), rider(2, 'Trial 2')], L7651, {
      riders: [2],
      day: 2,
    });
    expect(labels(plan.slots).map((s) => `${s.number}/${s.day}/${s.lap}`)).toEqual([
      '2/2/1', '2/2/2', '2/2/3', '2/2/4',
    ]); // prettier-ignore
  });

  it('marks NC and No award riders, and puts the scan code in the QR', () => {
    const plan = planLabels(
      setup(),
      [
        rider(5, 'Trial 2', { competitionStatus: 'non_competitive' }),
        rider(6, 'Trial 2', { competitionStatus: 'no_award' }),
      ],
      L7651,
    );
    const all = labels(plan.slots);
    expect(all[0]?.classText.text).toBe('Trial 2 · NC');
    expect(all[4]?.classText.text).toBe('Trial 2 · NA');
    expect(all[0]?.qr).toBe('T2/DEMO1/5/1/1');
  });
});

describe('two laps on one card (#513)', () => {
  const two = (days = 1): EventSetup => {
    const s = setup(days);
    return { ...s, event: { ...s.event, laps_on_card: 2 } };
  };

  it('prints one label per card, a class riding an odd number of laps getting a one-lap card', () => {
    // Trial 2 rides 4 laps, Juniors 3.
    const plan = planLabels(two(), [rider(1, 'Trial 2'), rider(2, 'Juniors')], L7651);
    expect(plan.slots.map((s) => s && `${s.number}/${s.lap}-${s.lastLap ?? s.lap}`)).toEqual([
      '1/1-2', '1/3-4', null, null, null, '2/1-2', '2/3-3',
    ]); // prettier-ignore
    const [first, , , , , , last] = plan.slots;
    expect(first?.lapText.text).toBe('LAPS 1–2');
    expect(first?.qr).toBe('T2/DEMO1/1/1/1-2');
    expect(last?.lapText.text).toBe('LAP 3');
    expect(last?.qr).toBe('T2/DEMO1/2/1/3');
  });

  it('says the day on a two-day event, and groups by card', () => {
    const plan = planLabels(two(2), [rider(1, 'Trial 2')], L7651, { layout: 'by-lap' });
    expect(labels(plan.slots).map((s) => s.lapText.text)).toEqual([
      'D1·LAPS 1–2',
      'D1·LAPS 3–4',
      'D2·LAPS 1–2',
      'D2·LAPS 3–4',
    ]);
  });

  it('leaves out cards already printed, by their first lap', () => {
    const plan = planLabels(two(), [rider(1, 'Trial 2')], L7651, {
      exclude: new Set(['1/1/1']),
    });
    expect(labels(plan.slots).map((s) => s.lap)).toEqual([3]);
  });

  it('writes a one-lap QR code as before', () => {
    expect(qrPayload('DEMO1', 7, 1, 2)).toBe('T2/DEMO1/7/1/2');
    expect(qrPayload('DEMO1', 7, 1, 2, 2)).toBe('T2/DEMO1/7/1/2');
  });
});

describe('fitName', () => {
  const width = 21.7;
  it('keeps a name that fits', () => {
    expect(fitName('Avery', 'Stone', width)).toEqual({ text: 'Avery Stone', pt: 6.5 });
  });
  it('shortens a long name to F. SURNAME, then shrinks, then cuts it short', () => {
    expect(fitName('Maximilian', 'Worthington', width).text).toBe('M. WORTHINGTON');
    const longer = fitName('Alexandra', 'Featherstonehaugh-Worthington', width);
    expect(longer.pt).toBe(5.5);
    expect(longer.text.endsWith('…')).toBe(true);
    expect(textWidthMm(longer.text, longer.pt)).toBeLessThanOrEqual(width);
  });
});

describe('QR codes', () => {
  it('encodes the payload in a small code', () => {
    const grid = qrMatrix(qrPayload('DEMO1', 123, 2, 4));
    expect(grid.length).toBe(25); // version 2: about 0.5 mm per module at 13 mm
  });
  it('keeps every label at 25 × 25 squares or fewer, with the strongest correction that fits', () => {
    // A QR code's correction level is in the two squares beside its bottom-left finder pattern.
    const level = (grid: boolean[][]) => {
      const n = grid.length;
      const bits = (Number(grid[n - 1]?.[8]) << 1) | Number(grid[n - 2]?.[8]);
      return ['M', 'L', 'H', 'Q'][bits ^ 0b10];
    };
    const of = (code: string, number: number, lastLap?: number) =>
      qrMatrix(qrPayload(code, number, 1, 1, lastLap));
    expect(of('TT', 14)).toHaveLength(25);
    expect(level(of('TT', 14))).toBe('H');
    expect(level(of('DEMO1', 123, 2))).toBe('H');
    expect(level(of('CLUBTRIAL', 123, 2))).toBe('Q');
    // The longest event code and number there can be.
    const longest = qrMatrix(qrPayload('ABCDEFGH-1234567', 99999, 99, 10, 11));
    expect(longest).toHaveLength(25);
    expect(level(longest)).toBe('M');
  });

  it('writes a PNG', () => {
    const png = qrPng('T2/DEMO1/1/1/1');
    expect([...png.slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });
});

describe('labelsDocx', () => {
  const plan = planLabels(
    setup(),
    Array.from({ length: 20 }, (_, i) =>
      rider(i + 1, i % 3 ? 'Trial 2' : 'Juniors', {
        riders: [{ givenName: i === 4 ? 'Maximilian' : 'Avery', familyName: `Stone & Co ${i}` }],
      }),
    ),
    L7651,
  );

  it('writes a Word document with one table per sheet and a QR image per label', () => {
    const files = unzipSync(labelsDocx(plan.slots, L7651, { code: 'DEMO1' }));
    const doc = strFromU8(files['word/document.xml'] ?? new Uint8Array());
    expect(doc.match(/<w:tbl>/g)).toHaveLength(plan.sheets);
    expect(Object.keys(files).filter((f) => f.startsWith('word/media/'))).toHaveLength(plan.labels);
    expect(doc).toContain('Stone &amp; Co 1');
    // Page margins put the first label at the template's position (10.7 mm, 4.7 mm).
    expect(doc).toContain('w:top="607"');
    expect(doc).toContain('w:left="266"');
  });

  it('moves everything by the printer offset', () => {
    const doc = strFromU8(
      unzipSync(labelsDocx(plan.slots, L7651, { code: 'DEMO1', offsetXmm: 1, offsetYmm: -0.5 }))[
        'word/document.xml'
      ] ?? new Uint8Array(),
    );
    expect(doc).toContain(`w:top="${Math.round(10.2 * 56.6929)}"`);
    expect(doc).toContain(`w:left="${Math.round(5.7 * 56.6929)}"`);
  });

  it('writes an alignment test page with every position outlined', () => {
    const doc = strFromU8(
      unzipSync(alignmentTestDocx(L7651, { code: 'DEMO1' }))['word/document.xml'] ??
        new Uint8Array(),
    );
    expect(doc).toContain('w:val="dotted"');
    expect(doc).toContain('>65<');
  });

  it('centres the text with clear space each side when there is no QR code', () => {
    const plain = planLabels(setup(), [rider(7, 'Trial 2')], L7651, { qr: false });
    const doc = strFromU8(
      unzipSync(labelsDocx(plain.slots, L7651, { code: 'DEMO1', qr: false }))[
        'word/document.xml'
      ] ?? new Uint8Array(),
    );
    expect(PLAIN_PAD_MM).toBeGreaterThanOrEqual(2.5);
    // Number line, name and class are all centred; nothing is left-aligned.
    expect(doc).toContain('<w:jc w:val="center"/>');
    expect(doc).not.toContain('<w:jc w:val="left"/>');
    // Clear space each side comes from indenting the lines ...
    const { left, right } = textPadding(false);
    expect(doc).toContain(
      `<w:ind w:left="${twips(left - 0.8)}" w:right="${twips(right - 0.6)}"/><w:jc w:val="center"/>`,
    );
    // ... so the cells, and the table indent Word lines them up by, are as measured.
    expect(doc).toContain(`<w:tblInd w:w="${twips(0.8)}" w:type="dxa"/>`);
    expect(doc).not.toContain('word/media');
    // Names fit inside the clear space.
    const width = textWidth(L7651, false);
    expect(width).toBeCloseTo(L7651.label.width_mm - 2 * PLAIN_PAD_MM);
    for (const s of plain.slots)
      if (s) expect(textWidthMm(s.name.text, s.name.pt)).toBeLessThanOrEqual(width);
  });

  it('keeps the text on the left beside a QR code', () => {
    const doc = strFromU8(
      unzipSync(labelsDocx(plan.slots, L7651, { code: 'DEMO1' }))['word/document.xml'] ??
        new Uint8Array(),
    );
    expect(doc).toContain('<w:jc w:val="left"/>');
    expect(textPadding(true)).toEqual({ left: 0.8, right: 0.6 });
  });

  it('keeps the QR code well in from the label edge, at full size', () => {
    // A sheet fed at a slight angle drifts sideways down the page. Before 0.9.8 the code's dark
    // squares started 1.7 mm in from the left edge, and the bottom rows printed off the label.
    const room = QR_COLUMN_MM - QR_PAD_LEFT_MM - QR_PAD_RIGHT_MM;
    expect(room).toBeGreaterThan(QR_SIZE_MM); // the image fits its cell, with no rounding risk
    const imageLeft = QR_PAD_LEFT_MM + (room - QR_SIZE_MM) / 2;
    const modules = qrMatrix(qrPayload('DEMO1', 123, 2, 4)).length + 2; // one light module each side
    const darkLeft = imageLeft + QR_SIZE_MM / modules;
    expect(darkLeft).toBeGreaterThanOrEqual(1.5 * 1.73);
    // Same size code as before, so the scan desk reads it as well as ever.
    expect(QR_SIZE_MM).toBe(13);
    // At least 2 light modules between the code and the text beside it.
    const darkRight = imageLeft + QR_SIZE_MM - QR_SIZE_MM / modules;
    expect(QR_COLUMN_MM + textPadding(true).left - darkRight).toBeGreaterThan(
      (2 * QR_SIZE_MM) / modules,
    );
    // The Word file uses the inset: the QR cell's padding, and the table indent that follows it.
    const doc = strFromU8(
      unzipSync(labelsDocx(plan.slots, L7651, { code: 'DEMO1' }))['word/document.xml'] ??
        new Uint8Array(),
    );
    expect(doc).toContain(`<w:tblInd w:w="${twips(QR_PAD_LEFT_MM)}" w:type="dxa"/>`);
    expect(doc).toContain(`<w:left w:w="${twips(QR_PAD_LEFT_MM)}" w:type="dxa"/>`);
    expect(doc).toContain(`<w:gridCol w:w="${twips(QR_COLUMN_MM)}"/>`);
  });

  it('is the same file every time', () => {
    expect(labelsDocx(plan.slots, L7651, { code: 'DEMO1' })).toEqual(
      labelsDocx(plan.slots, L7651, { code: 'DEMO1' }),
    );
  });
});

it('ships a valid default template', () => {
  expect(LABEL_TEMPLATES.map((t) => t.id)).toContain('L7651');
  expect(labelTemplate(undefined).id).toBe('L7651');
});

it('leaves out labels already printed: late entries and added laps', () => {
  const riders = [rider(1, 'Trial 2'), rider(2, 'Trial 2')];
  const printed = new Set(['1/1/1', '1/1/2', '1/1/3']);
  const plan = planLabels(setup(), riders, L7651, { exclude: printed });
  expect(plan.slots.map((s) => s && `${s.number}/${s.lap}`)).toEqual([
    '1/4', null, null, null, null, '2/1', '2/2', '2/3', '2/4',
  ]); // prettier-ignore
  expect(plan.riders).toBe(2);
  expect(
    planLabels(setup(), [rider(1, 'Trial 2')], L7651, { exclude: new Set([...printed, '1/1/4']) })
      .labels,
  ).toBe(0);
});

it('leaves minders out unless asked, then prints them for the laps their class has', () => {
  const withMinderLaps: EventSetup = {
    ...setup(),
    classes: setup().classes.map((c) =>
      c.name === 'Minder' ? { ...c, days: { '1': { sections: 10, laps: 2 } } } : c,
    ),
  };
  const riders = [rider(1, 'Trial 2'), rider(2, 'Minder')];
  expect(planLabels(withMinderLaps, riders, L7651).skipped.map((s) => s.reason)).toEqual([
    'not_scored',
  ]);
  const both = planLabels(withMinderLaps, riders, L7651, { includeNotScored: true });
  expect(both.skipped).toEqual([]);
  expect(labels(both.slots).filter((s) => s.number === 2)).toHaveLength(2);
  // With no laps set for the Minder class, there's nothing to print, and that's the reason given.
  expect(
    planLabels(
      {
        ...setup(),
        classes: setup().classes.map((c) =>
          c.name === 'Minder' ? { ...c, days: { '1': { sections: 10, laps: 0 } } } : c,
        ),
      },
      riders,
      L7651,
      { includeNotScored: true },
    ).skipped.map((s) => s.reason),
  ).toEqual(['no_laps']);
});
