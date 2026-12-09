import { describe, expect, it } from 'vitest';
import { CAMERA_ENVELOPE } from './camera-envelope.js';
import { BENCH_CARDS, benchFrames, CAMERA_SETTINGS } from './camera-bench.js';
import {
  checkBlankCard,
  checkMat,
  checkTestCard,
  compareForTuning,
  compareWhiteBalance,
  passMarks,
  SHARPNESS_AT_BLUR,
  sharpnessAtBlur,
  type CardStep,
} from './camera-setup.js';
import { simulateCamera, type CameraStep } from './camera-sim.js';
import { measureFrame } from './reader.js';
import {
  roundShadow,
  syntheticCard,
  syntheticLitMat,
  syntheticMat,
  withHand,
} from './synthetic.js';
import { drawTestCard, TEST_CARD_PATTERN } from './test-card.js';

// The Camera setup check (#277), on drawn mats and cards only, through the camera simulator.

/** A blank VIC 16 card upright in a 960 × 1280 picture, as the desk reads it once turned. */
const BLANK = {
  punches: [],
  width: 960,
  height: 1280,
  columnWidth: 34,
  at: { x: 0.5, y: 0.5 },
  angle: 0,
} as const;

const through = (steps: readonly CameraStep[], frame = syntheticCard(BLANK)) =>
  simulateCamera(frame, { name: 'test', steps });

const kinds = (r: { problems: readonly { kind: string }[] }) => r.problems.map((p) => p.kind);

/** The 0.9.0 reader's envelope, which handles no column above 0.3 and no shadow edge. */
const STRICT = passMarks({ ...CAMERA_ENVELOPE, columnPaper: 0.3, shadowEdge: null });

/** Tests that draw and read whole pictures: slower on CI runners than locally. */
const SLOW = { timeout: 30_000 };

describe('the pass marks', () => {
  it('come from the reader envelope the camera bench measured (#276)', () => {
    const marks = passMarks();
    expect(marks.columnPaper).toBe(CAMERA_ENVELOPE.columnPaper);
    expect(marks.matPaper).toBe(CAMERA_ENVELOPE.matPaper);
    expect(marks.cardPx).toBe(CAMERA_ENVELOPE.cardPx);
    expect(marks.glare).toBe(CAMERA_ENVELOPE.glare);
    expect(marks.sharpness).toBe(sharpnessAtBlur(CAMERA_ENVELOPE.blur ?? 0));
    // Paper is never brighter than white: a mat above matPaper of white is too light for any.
    expect(marks.matLevel).toBeCloseTo((CAMERA_ENVELOPE.matPaper ?? 0) * 255);
    expect(marks.shadowEdge).toBe(CAMERA_ENVELOPE.shadowEdge);
  });

  it('move with the envelope', () => {
    const marks = passMarks({ ...CAMERA_ENVELOPE, columnPaper: 0.65, cardPx: 200, blur: null });
    expect(marks).toMatchObject({ columnPaper: 0.65, cardPx: 200, sharpness: null });
  });

  it('take sharpness from the bench card blurred as the table says', () => {
    const frames = benchFrames(BENCH_CARDS[0] ?? (undefined as never), 2);
    for (const [blur, sharpness] of SHARPNESS_AT_BLUR) {
      for (const f of frames) {
        const blurred = simulateCamera(f.frame, {
          name: 'blur',
          steps: [{ kind: 'blur', sigma: blur }],
        });
        expect(measureFrame(blurred).sharpness).toBeCloseTo(sharpness, 1);
      }
    }
  }, 30_000);
});

describe('step 1: the empty mat', () => {
  it.each([
    ['plain black', { mat: 30, noise: 6 }],
    ['very dark', { mat: 6, noise: 3 }],
    ['with a soft mesh texture', { mat: 30, mesh: { depth: 14, pitch: 9 }, noise: 6 }],
    ['with a gentle gradient', { mat: 40, shade: 0.3 }],
  ])('passes a mat that is %s', (_name, mat) => {
    expect(checkMat(syntheticLitMat(mat))).toMatchObject({ ok: true, problems: [] });
  });

  it('fails a mat too light for holes to show clearly', () => {
    const r = checkMat(syntheticLitMat({ mat: 110, noise: 6 }));
    expect(kinds(r)).toEqual(['tooLight']);
    expect(r.problems[0]).toMatchObject({ limit: passMarks().matLevel });
  });

  it('fails a shiny mat, and says where it shines', () => {
    const shiny = through(
      [{ kind: 'glare', at: { x: 0.5, y: 0.5 }, radius: 90, add: 120 }],
      syntheticLitMat({ mat: 30 }),
    );
    const r = checkMat(shiny);
    expect(kinds(r)).toEqual(['shiny']);
    expect(r.problems[0]).toMatchObject({ where: 'middle' });
  });

  it('fails a mat with a light weave', () => {
    const r = checkMat(syntheticMat({ mesh: { cell: 12, grey: 200, thread: 2 }, noise: 3 }));
    expect(kinds(r)).toEqual(['patterned']);
  });

  it('fails a shadowed mat (#271), and says where', () => {
    const r = checkMat(
      syntheticLitMat({ mat: 40, shadow: { x: 0.5, y: 0.45, radius: 0.18, depth: 0.55 } }),
    );
    expect(kinds(r)).toEqual(['shadow']);
    expect(r.problems[0]).toMatchObject({ where: 'middle' });
  });

  it('says which side of the picture is off the mat', () => {
    const r = checkMat(syntheticLitMat({ onMat: (_x, y) => y < 620 }));
    expect(r.problems).toEqual([{ kind: 'notFilling', sides: ['bottom'] }]);
  });
});

describe('step 2: a blank card', () => {
  it('passes a blank card under a good camera, with every measure inside its mark', SLOW, () => {
    const r = checkBlankCard(syntheticCard({ ...BLANK, noise: 4 }));
    expect(r.ok).toBe(true);
    for (const m of [r.column, r.mat, r.size, r.sharpness, r.glare]) {
      expect(m?.state).toBe('good');
    }
    expect(r.size?.value).toBeGreaterThan(500);
  });

  it('passes the first document camera the bench measured', SLOW, () => {
    const first = CAMERA_SETTINGS.find((s) => s.name.startsWith('first document camera'));
    expect(first).toBeDefined();
    expect(
      checkBlankCard(simulateCamera(syntheticCard(BLANK), first ?? (undefined as never))).ok,
    ).toBe(true);
  });

  it('fails a camera showing the column greyer than the envelope allows', SLOW, () => {
    const r = checkBlankCard(syntheticCard({ ...BLANK, columnShare: 0.61 }), STRICT);
    expect(kinds(r)).toEqual(['columnGrey']);
    expect(r.problems[0]).toMatchObject({ share: 0.61, mark: 0.3 });
    // As grey as no reader finds it: the column isn't found at all.
    expect(kinds(checkBlankCard(syntheticCard({ ...BLANK, columnShare: 0.92 })))).toEqual([
      'noColumn',
    ]);
  });

  it('fails a card too small in the picture', SLOW, () => {
    const r = checkBlankCard(syntheticCard({ ...BLANK, columnWidth: 12 }));
    expect(kinds(r)).toEqual(['small']);
    expect(r.problems[0]).toMatchObject({ mark: CAMERA_ENVELOPE.cardPx });
  });

  it('fails a mid-grey mat, too light against the paper for holes to show', SLOW, () => {
    expect(kinds(checkBlankCard(syntheticCard({ ...BLANK, mat: 100 })))).toEqual(['matLight']);
    expect(kinds(checkBlankCard(syntheticCard({ ...BLANK, mat: 130 })))).toEqual(['matLight']);
  });

  // A glare limit of +60 grey levels, as the reader had before #285, so glare fails without
  // clipping the drawn card's paper.
  const GLARE_60 = passMarks({ ...CAMERA_ENVELOPE, glare: 60 });

  it('fails glare on the black column', SLOW, () => {
    const r = checkBlankCard(
      through([{ kind: 'glare', at: { x: 0.5, y: 0.5 }, radius: 30, add: 90 }]),
      GLARE_60,
    );
    // Told as glare on the column, not on the paper. Glare this strong also clips the paper
    // beside the column, which may be reported too.
    expect(kinds(r)).toContain('columnGlare');
    expect(kinds(r)).not.toContain('glare');
  });

  it('fails glare on the card, and passes a little', SLOW, () => {
    const glare = (add: number) =>
      checkBlankCard(
        through(
          [{ kind: 'glare', at: { x: 0.5, y: 0.6 }, radius: 40, add }],
          syntheticCard({ ...BLANK, paper: 150, noise: 4 }),
        ),
        GLARE_60,
      );
    expect(glare(40).ok).toBe(true);
    expect(kinds(glare(90))).toContain('glare');
  });

  it('fails clipped white on the card', SLOW, () => {
    // Over one of the card's parts, on the paper left of the column (a spot split across parts'
    // edges can leave each under the share that counts).
    const r = checkBlankCard(through([{ kind: 'clip', at: { x: 0.455, y: 0.6 }, radius: 30 }]));
    expect(kinds(r)).toContain('clipped');
  });

  it.each([
    ['straight across', 0, 3],
    ['at a slant', 30, 3],
    ['with a softer edge', 0, 30],
  ])('fails a hard shadow edge across the card, %s', (_name, angle, edge) => {
    const frame = through([
      { kind: 'shadow', soft: false, depth: 0.5, angle, at: { x: 0.5, y: 0.5 }, edge },
    ]);
    // Failed when the reader handles no shadow edge...
    expect(kinds(checkBlankCard(frame, STRICT))).toEqual(['shadow']);
    // ...and noted when it handles a hard one.
    const handled = checkBlankCard(frame, passMarks({ ...CAMERA_ENVELOPE, shadowEdge: 1 }));
    expect(kinds(handled)).not.toContain('shadow');
    expect(handled.notes.map((n) => n.kind)).toEqual(['shadow']);
  });

  it("fails the camera head's round shadow on the card", SLOW, () => {
    const r = checkBlankCard(
      syntheticCard({ ...BLANK, light: roundShadow({ u: 6, v: 0.5, radius: 2, depth: 0.5 }) }),
      STRICT,
    );
    expect(kinds(r)).toEqual(['shadow']);
  });

  it('fails a blur of 2 pixels or more, and passes the envelope’s 1.5', SLOW, () => {
    expect(kinds(checkBlankCard(through([{ kind: 'blur', sigma: 2 }])))).toEqual(['blurred']);
    expect(kinds(checkBlankCard(through([{ kind: 'blur', sigma: 3 }])))).toEqual(['blurred']);
    expect(checkBlankCard(through([{ kind: 'blur', sigma: 1.5 }])).ok).toBe(true);
  });

  it('asks for a hand to be taken away, and finds no card on an empty mat', SLOW, () => {
    expect(
      kinds(checkBlankCard(withHand(syntheticCard(BLANK), { from: 'right', at: 0.6, reach: 0.4 }))),
    ).toContain('hand');
    expect(kinds(checkBlankCard(syntheticMat({ width: 960, height: 1280 })))).toEqual(['noCard']);
  });
});

describe('tuning: which picture is better', () => {
  const step = (columnShare: number, extra = {}) =>
    checkBlankCard(syntheticCard({ ...BLANK, columnShare, ...extra }));

  it('prefers the darker column, then the sharper card, and never glare', SLOW, () => {
    const grey = step(0.92);
    const dark = step(0.2);
    expect(compareForTuning(dark, grey)).toBeLessThan(0);
    expect(compareForTuning(grey, dark)).toBeGreaterThan(0);
    const blurred = checkBlankCard(
      through([{ kind: 'blur', sigma: 2.5 }], syntheticCard({ ...BLANK, columnShare: 0.2 })),
    );
    expect(compareForTuning(dark, blurred)).toBeLessThan(0);
    const clipped: CardStep = { ...dark, problems: [{ kind: 'clipped', share: 0.1 }] };
    expect(compareForTuning(step(0.6), clipped)).toBeLessThan(0);
  });

  it('counts a picture as sharper only when clearly so (#296)', () => {
    const dark = step(0.2);
    const sharpness = dark.sharpness;
    if (!sharpness) throw new Error('no sharpness measured');
    const by = (k: number): CardStep => ({
      ...dark,
      sharpness: { ...sharpness, value: sharpness.value * k },
    });
    expect(compareForTuning(by(1.05), dark)).toBe(0);
    expect(compareForTuning(dark, by(1.05))).toBe(0);
    expect(compareForTuning(by(1.2), dark)).toBeLessThan(0);
    expect(compareForTuning(dark, by(1.2))).toBeGreaterThan(0);
  });
});

describe('step 3: the test card', () => {
  it('reads the printed test card, every row as printed', SLOW, () => {
    const r = checkTestCard(
      drawTestCard({ width: 960, height: 1280, columnWidth: 34, angle: 3, at: { x: 0.5, y: 0.5 } }),
    );
    expect(r.ok).toBe(true);
    expect(r.found && r.rows.map((x) => x.read)).toEqual(TEST_CARD_PATTERN);
  });

  it('shows a wrong row as failed', SLOW, () => {
    const other = [...TEST_CARD_PATTERN];
    other[4] = 1;
    const r = checkTestCard(drawTestCard({ pattern: other }));
    expect(r.ok).toBe(false);
    expect(r.found && r.rows.filter((x) => !x.ok).map((x) => x.section)).toEqual([5]);
  });

  it('says when no card is found', SLOW, () => {
    expect(checkTestCard(syntheticMat())).toMatchObject({ ok: false, found: false });
  });
});

describe('a camera colour cast (#325)', () => {
  const casts = CAMERA_SETTINGS.filter((s) => s.family === 'colour');

  it.each(casts.map((s) => [s.name, s] as const))(
    'passes a black mat under the bench’s %s',
    (_, setting) => {
      const seen = simulateCamera(syntheticLitMat({ mat: 30, noise: 3 }), setting, 1);
      const r = checkMat(seen);
      expect(r.problems).toEqual([]);
      expect(r.ok).toBe(true);
    },
  );

  it('names a strong cast on the mat, and none on a plain black mat', () => {
    const blue = casts.find((s) => s.name.startsWith('strong blue'))!;
    expect(checkMat(simulateCamera(syntheticLitMat({ mat: 30, noise: 3 }), blue, 1)).cast).toBe(
      'blue',
    );
    expect(checkMat(syntheticLitMat({ mat: 30, noise: 3 })).cast).toBeUndefined();
  });

  it('judges white balance by the paper: the neutral one is better', SLOW, () => {
    const card = syntheticCard({ ...BLANK, noise: 3 });
    const neutral = checkBlankCard(card);
    const blue = checkBlankCard(
      simulateCamera(
        card,
        { name: 'cool', steps: [{ kind: 'colour', gains: [0.8, 0.9, 1.25] }] },
        1,
      ),
    );
    expect(neutral.paperCast).toBeLessThan(0.05);
    expect(blue.paperCast).toBeGreaterThan(0.2);
    expect(compareWhiteBalance(neutral, blue)).toBeLessThan(0);
    expect(compareWhiteBalance(neutral, neutral)).toBe(0);
  });
});
