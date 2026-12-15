import { describe, expect, it } from 'vitest';
import {
  LIGHT_EVERY,
  UNREAD_FRAMES,
  UNREAD_STEPS,
  LightAdjuster,
  judgeLight,
  lightControl,
  lightRange,
  type LightControl,
} from './light-adjust.js';
import type { FrameMeasures } from './measure.js';

// The scan desk keeping the camera's brightness right as the light changes (#326).

const range = lightRange({ columnPaper: 0.45, matPaper: 0.3 }, 200);
const card = (paper: number, over: Partial<FrameMeasures> = {}): FrameMeasures => ({
  mat: 10,
  paper,
  matShare: 10 / paper,
  columnShare: 0.2,
  card: { length: 600, width: 180 },
  sharpness: 0.8,
  ...over,
});
const brightness = (value: number): LightControl => ({
  name: 'brightness',
  min: -64,
  max: 64,
  step: 1,
  value,
});

describe('lightRange', () => {
  it('is around the paper level the check passed with, within the reader’s limits', () => {
    expect(range).toMatchObject({ paperLow: 165, paperHigh: 235 });
    expect(lightRange({ columnPaper: null, matPaper: null }, 240)).toMatchObject({
      paperLow: 205,
      paperHigh: 250,
    });
  });

  it('falls back to the reader’s limits with no check', () => {
    expect(lightRange({ columnPaper: 0.45, matPaper: 0.3 }, null)).toMatchObject({
      paperLow: 120,
      paperHigh: 250,
    });
  });
});

describe('judgeLight', () => {
  it('goes by the middle card, so one odd card moves nothing', () => {
    expect(judgeLight([card(200), card(252), card(205)], range)).toBe('ok');
    expect(judgeLight([card(240), card(245), card(205)], range)).toBe('bright');
    expect(judgeLight([card(150), card(140), card(205)], range)).toBe('dark');
  });

  it('counts a column or mat lifted towards grey as too bright', () => {
    expect(judgeLight([card(220, { columnShare: 0.5 })], range)).toBe('bright');
    expect(judgeLight([card(220, { matShare: 0.35 })], range)).toBe('bright');
  });
});

describe('LightAdjuster', () => {
  const fed = (papers: number[]) => {
    const a = new LightAdjuster(range);
    papers.forEach((p) => a.add(card(p)));
    return a;
  };

  it('stays put while the cards are inside the range', () => {
    expect(fed([200, 210, 190, 220, 205]).decide(brightness(0), true)).toEqual({ kind: 'none' });
  });

  it('waits for a few cards before judging', () => {
    expect(fed([245, 248].slice(0, LIGHT_EVERY - 1)).decide(brightness(0), true)).toEqual({
      kind: 'none',
    });
  });

  it('steps once, down, after the cards stay too bright; then waits for cards read with it', () => {
    const a = fed([240, 244, 246]);
    expect(a.decide(brightness(0), true)).toEqual({
      kind: 'step',
      control: 'brightness',
      from: 0,
      to: -8,
      why: 'bright',
    });
    // Straight after a step: nothing more until new cards are read.
    expect(a.decide(brightness(-8), true)).toEqual({ kind: 'none' });
  });

  it('steps up for cards too dark', () => {
    expect(fed([150, 140, 145]).decide(brightness(10), true)).toMatchObject({
      kind: 'step',
      to: 18,
      why: 'dark',
    });
  });

  it('never steps while a card is on the mat or waiting for Enter', () => {
    expect(fed([240, 244, 246]).decide(brightness(0), false)).toEqual({ kind: 'none' });
  });

  it('stops at the end of the control’s range and asks for the camera’s own button, once', () => {
    const a = fed([240, 244, 246]);
    expect(a.decide(brightness(-62), true)).toMatchObject({ kind: 'step', to: -64 });
    [241, 243, 247].forEach((p) => a.add(card(p)));
    expect(a.decide(brightness(-64), true)).toEqual({ kind: 'button', why: 'bright' });
    a.add(card(245));
    expect(a.decide(brightness(-64), true)).toEqual({ kind: 'none' });
  });

  it('asks for the camera’s button when it has no control tScore can set', () => {
    expect(fed([150, 140, 145]).decide(null, true)).toEqual({ kind: 'button', why: 'dark' });
  });
});

describe('paper burnt out to white', () => {
  const down = { kind: 'step', to: -8, why: 'bright' };

  it('steps down after one card, not a few', () => {
    const a = new LightAdjuster(range);
    a.add(card(254));
    expect(a.decide(brightness(0), false)).toEqual({ kind: 'none' });
    expect(a.decide(brightness(0), true)).toMatchObject(down);
    expect(a.decide(brightness(-8), true)).toEqual({ kind: 'none' });
    a.add(card(252));
    expect(a.decide(brightness(-8), true)).toMatchObject({ kind: 'step', to: -16 });
  });

  it('steps down while a card lies there unread, every few frames, until its paper shows', () => {
    const a = new LightAdjuster(range);
    const steps = (paper: number, value: number) =>
      Array.from({ length: UNREAD_FRAMES }, () => a.unread(card(paper), brightness(value)));
    expect(steps(255, 0).map((d) => d.kind)).toEqual(['none', 'none', 'step']);
    expect(steps(253, -8).at(-1)).toMatchObject({ kind: 'step', from: -8, to: -16 });
    expect(steps(240, -16).every((d) => d.kind === 'none')).toBe(true);
  });

  it('needs the frames running, and starts again once the card has gone', () => {
    const a = new LightAdjuster(range);
    a.unread(card(255), brightness(0));
    a.unread(card(255), brightness(0));
    a.unread(card(230), brightness(0));
    expect(a.unread(card(255), brightness(0))).toEqual({ kind: 'none' });
    a.unread(card(255), brightness(0));
    a.unreadOver();
    expect(a.unread(card(255), brightness(0))).toEqual({ kind: 'none' });
  });

  it('gives up after a few steps for one card: the light isn’t why it won’t read', () => {
    const a = new LightAdjuster(range);
    let value = 0;
    for (let i = 0; i < 40; i++) {
      const d = a.unread(card(255), brightness(value));
      if (d.kind === 'step') value = d.to;
    }
    expect(value).toBe(-8 * UNREAD_STEPS);
  });

  it('asks for the camera’s own button, once, when it can’t go further', () => {
    const a = new LightAdjuster(range);
    const all = Array.from({ length: 12 }, () => a.unread(card(255), brightness(-64)));
    expect(all.filter((d) => d.kind === 'button')).toHaveLength(1);
  });
});

describe('lightControl', () => {
  const caps = {
    brightness: { min: -64, max: 64, step: 1 },
    exposureCompensation: { min: -3, max: 3, step: 0.5 },
  };

  it('uses exposure compensation while the camera sets its own exposure', () => {
    expect(
      lightControl(caps, { exposureMode: 'continuous', exposureCompensation: 0, brightness: 0 }),
    ).toMatchObject({ name: 'exposureCompensation', step: 0.5 });
  });

  it('uses brightness with a fixed exposure, or no exposure compensation', () => {
    expect(lightControl(caps, { exposureMode: 'manual', brightness: 4 })).toMatchObject({
      name: 'brightness',
      value: 4,
    });
    expect(lightControl({ brightness: caps.brightness }, { brightness: 0 })).toMatchObject({
      name: 'brightness',
    });
  });

  it('is null for a camera with neither', () => {
    expect(lightControl({}, {})).toBeNull();
  });
});
