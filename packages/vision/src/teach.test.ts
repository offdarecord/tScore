import {
  cardProfile,
  checkCardProfile,
  MARKING_STYLE_THRESHOLDS,
  type CardProfile,
  type MarkingStyle,
} from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { readerProfile, REGIONAL_16 } from './reader.js';
import { syntheticCard } from './synthetic.js';
import {
  blankReferenceFromStraight,
  checkThresholds,
  CELL_MM,
  cornersFromPose,
  findColumnOnBlank,
  gridFromColumn,
  guidesLookOff,
  lookForColumnOnBlank,
  practiceCard,
  proposeThresholds,
  readTeachCard,
  rowCentresMm,
  startingColumns,
  straightenCard,
  taughtProfile,
  verdictOf,
  type TaughtCard,
  type TeachLayout,
} from './teach.js';

// Teaching the drawn regional card as if it were a club's own card (#107). Invented cards only.

/** The regional card's size and where its grid sits, as measured on a real blank VIC card. */
const REGIONAL = cardProfile('regional-16') as CardProfile;
const CARD = REGIONAL.card;
const ON_CARD = REGIONAL.grid.on_card!;

/** Teach the drawn card; `off` moves the guides (columns across, rows up) by that many mm. */
function teach(
  style: MarkingStyle,
  locator: TeachLayout['locator'] = 'black-column',
  off: { x_mm?: number; y_mm?: number } = {},
) {
  const blank = practiceCard(0, style);
  const pose = findColumnOnBlank(blank.frame, 16);
  expect(pose).not.toBeNull();
  const grid = gridFromColumn(pose!, blank.corners, CARD);
  expect(grid).not.toBeNull();
  const straight = straightenCard(blank.frame, blank.corners, CARD);
  expect(straight).not.toBeNull();
  const layout: TeachLayout = {
    id: 'example-club-16',
    name: 'Example club card',
    card: CARD,
    rows: 16,
    locator,
    grid: { ...grid!, origin_y_mm: grid!.origin_y_mm + (off.y_mm ?? 0) },
    columns: startingColumns(grid!).map((c) => ({ ...c, x_mm: c.x_mm + (off.x_mm ?? 0) })),
    cell_mm: CELL_MM[style],
    marking_style: style,
    correction_rules: 'inverse-all-but-one',
  };
  const start = MARKING_STYLE_THRESHOLDS[style];
  const draft = taughtProfile(layout, {
    ...start,
    tuned_from: { source: 'synthetic', cards: 0, rows: 0, rows_read: 0, wrong_auto_accepts: 0 },
  });
  const reference = blankReferenceFromStraight(straight!, draft);
  const cards: TaughtCard[] = [];
  for (let seed = 1; seed <= 5; seed++) {
    const c = practiceCard(seed, style);
    const r = readTeachCard(
      c.frame,
      draft,
      reference,
      locator === 'manual-corners' ? c.corners : undefined,
    );
    if (!r.ok) throw new Error(`card ${seed}: ${r.reason}`);
    cards.push({ darkness: r.card.rows.map((row) => row.darkness), answers: c.answers });
  }
  return { grid: grid!, draft, cards, reader: readerProfile(draft) };
}

describe('teach a card', () => {
  it('finds the black column on the blank card, where the regional card has it', () => {
    const { grid } = teach('punch');
    expect(grid.origin_x_mm).toBeCloseTo(ON_CARD.origin_x_mm, 0);
    expect(grid.origin_y_mm).toBeCloseTo(ON_CARD.origin_y_mm, 0);
    expect(grid.unit_mm).toBeGreaterThan(8.85);
    expect(grid.unit_mm).toBeLessThan(9.8);
    expect(grid.row_mm / grid.unit_mm).toBeCloseTo(REGIONAL.grid.row_pitch, 1);
  });

  it('finds and measures a black column whose section numbers fill most of its width (#178)', () => {
    // 15 sections, like a club card whose white numbers are almost as wide as the column.
    const card = { ...REGIONAL_16, rows: 15 };
    for (const placed of [{}, { angle: -7, columnWidth: 52, width: 900, height: 1100 }]) {
      const columnWidth = placed.columnWidth ?? 44;
      const blank = syntheticCard({ punches: [], digitWidth: 0.8, ...placed }, card);
      const pose = findColumnOnBlank(blank, 15);
      expect(pose).not.toBeNull();
      expect(pose!.width).toBeGreaterThan(columnWidth * 0.95);
      expect(pose!.width).toBeLessThan(columnWidth * 1.05);
      // The column spans the 15 rows and the header.
      expect(pose!.length / (16 * 0.675 * columnWidth)).toBeCloseTo(1, 1);
      expect(pose!.pitch).toBeCloseTo(0.675, 1);
    }
  }, 60_000);

  it('says when a dark column was there but could not be measured', () => {
    const blank = practiceCard(0, 'punch').frame;
    // The column is there, but it can't span 6 rows and a header.
    expect(lookForColumnOnBlank(blank, 6)).toEqual({ pose: null, seen: true });
    const empty = syntheticCard({ punches: [], at: { x: 5, y: 5 } });
    expect(lookForColumnOnBlank(empty, 16)).toEqual({ pose: null, seen: false });
  }, 60_000);

  for (const style of ['punch', 'pen-hole', 'ink'] as const) {
    it(`proposes thresholds that read every ${style} card right`, () => {
      const { cards, reader } = teach(style);
      const p = proposeThresholds(cards, reader, style);
      expect(p.check.wrong).toBe(0);
      expect(p.check.right).toBe(p.check.rows);
      expect(p.check.rows).toBe(5 * 16);
      expect(p.confidence_gap).toBeGreaterThanOrEqual(
        MARKING_STYLE_THRESHOLDS[style].confidence_gap / 2,
      );
    });
  }

  it('reads from the corners marked on each card', () => {
    const { cards, reader } = teach('punch', 'manual-corners');
    const p = proposeThresholds(cards, reader, 'punch');
    expect(p.check.wrong).toBe(0);
    expect(p.check.right).toBe(p.check.rows);
  });

  it('counts a row the club corrected as wrong, so the profile shows it', () => {
    const { cards, reader } = teach('punch');
    const first = cards[0]!;
    const changed: TaughtCard = {
      ...first,
      answers: first.answers.map((a, k) => (k === 0 ? (a === 5 ? 0 : 5) : a)),
    };
    const check = checkThresholds([changed, ...cards.slice(1)], reader, {
      mark: 0.55,
      confidence_gap: 0.2,
    });
    expect(check.wrong).toBe(1);
    expect(check.readings[0]?.[0]?.verdict).toBe('wrong');
  });

  it("doesn't send most rows to a person over one mistyped answer", () => {
    const { cards, reader } = teach('punch');
    const first = cards[0]!;
    const typo: TaughtCard = {
      ...first,
      answers: first.answers.map((a, k) => (k === 0 ? (a === 5 ? 0 : 5) : a)),
    };
    // Three cards, as few as the wizard takes: a typo there once dragged the mark to 0.08.
    const p = proposeThresholds([typo, ...cards.slice(1, 3)], reader, 'punch');
    expect(p.check.right).toBe(p.check.rows - 1);
    expect(p.check.readings[0]?.[0]?.verdict).not.toBe('right');
  });

  it('makes a profile that passes the profile rules, always assisted', () => {
    const { draft } = teach('ink');
    const profile = checkCardProfile(draft);
    expect(profile.trust).toBe('assisted');
    expect(profile.grid.on_card).toBeDefined();
    expect(profile.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
  });

  it('a row with no mark is right only when read as empty', () => {
    const empty = { section: 1, darkness: [0, 0, 0], punched: [false, false, false] };
    expect(
      verdictOf({ ...empty, value: null, inverse: false, flag: 'NO_PUNCH', margin: 1 }, null),
    ).toBe('right');
    expect(
      verdictOf({ ...empty, value: null, inverse: false, flag: 'LOW_CONF', margin: 0 }, null),
    ).toBe('person');
    expect(verdictOf({ ...empty, value: 2, inverse: false, margin: 1 }, null)).toBe('wrong');
  });

  describe('when the guides are off the card (#180)', () => {
    // The gap between the drawn card's 0 and 1 columns.
    const GAP_MM = 5;

    /** Whether tScore warns, with thresholds proposed from the drawn cards' real answers. */
    const warns = (...args: Parameters<typeof teach>) => {
      const { cards, reader } = teach(...args);
      return guidesLookOff(proposeThresholds(cards, reader, args[0]).check);
    };

    it("doesn't warn when the guides sit on the card", () => {
      expect(warns('punch', 'black-column')).toBe(false);
      expect(warns('punch', 'manual-corners')).toBe(false);
    }, 30_000);

    for (const locator of ['black-column', 'manual-corners'] as const) {
      for (const way of [1, -1]) {
        it(`warns when the columns are half a cell ${way > 0 ? 'right' : 'left'}, read by ${locator}`, () => {
          // Half a cell: half the gap between the 0 and 1 columns, about 2.5 mm on this card.
          expect(warns('punch', locator, { x_mm: way * GAP_MM * 0.5 })).toBe(true);
        }, 30_000);
      }
    }

    it('warns when the rows are half a row off on a card read from its corners', () => {
      // A row on the drawn card is about 6.6 mm.
      expect(warns('punch', 'manual-corners', { y_mm: 3.3 })).toBe(true);
    }, 30_000);

    it('warns at exactly the share it says', () => {
      expect(guidesLookOff({ rows: 80, right: 64 })).toBe(false);
      expect(guidesLookOff({ rows: 80, right: 63 })).toBe(true);
      expect(guidesLookOff({ rows: 0, right: 0 })).toBe(false);
    });

    it('places a read card and its rows where the reader looked', () => {
      const { draft } = teach('punch');
      const c = practiceCard(1);
      const r = readTeachCard(
        c.frame,
        draft,
        blankReferenceFromStraight(
          straightenCard(practiceCard(0).frame, practiceCard(0).corners, CARD)!,
          draft,
        ),
      );
      if (!r.ok) throw new Error(r.reason);
      const corners = cornersFromPose(r.card.pose, draft);
      expect(corners).not.toBeNull();
      for (const k of ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const) {
        expect(
          Math.hypot(corners![k].x - c.corners[k].x, corners![k].y - c.corners[k].y),
        ).toBeLessThan(6);
      }
      const rows = rowCentresMm(r.card.pose, draft);
      expect(rows).toHaveLength(16);
      const onCard = draft.grid.on_card!;
      expect(rows[15]).toBeCloseTo(
        onCard.origin_y_mm + 0.5 * r.card.pose.pitch * onCard.unit_mm,
        5,
      );
      expect(rows[0]).toBeGreaterThan(rows[15]!);
    });
  });
});
