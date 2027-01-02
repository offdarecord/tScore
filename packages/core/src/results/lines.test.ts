import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EventSetup } from '../generated/event-setup.js';
import { CLASS_CATALOGUE } from '../import/catalogue.js';
import { english } from '../words.js';
import { classesFromSetup } from './from-setup.js';
import {
  classLine,
  colourFields,
  colourFrom,
  EXTRA_COLOURS,
  isLine,
  LINES,
  lineBackground,
  lineMarkHtml,
  lineOnResults,
  lineWords,
  ownColour,
} from './lines.js';
import { validateResults } from '../results-validation.js';
import { resultsHtml } from './output.js';
import type { Results } from '../generated/results.js';

describe('class line colours', () => {
  it('follow the class name until the desk chooses', () => {
    expect(classLine({ name: 'Trial 1' })).toBe('green');
    expect(classLine({ name: 'Trial 5' })).toBe('white');
    expect(classLine({ name: 'Sub Junior' })).toBe('black');
    // A regional name rides the line of the class it stands for; a kind of a class, its line.
    expect(classLine({ name: 'A Grade' })).toBe('red');
    expect(classLine({ name: 'Veterans 55 Plus' })).toBe('blue');
    expect(classLine({ name: 'Trial 4 Plus' })).toBe('blue_plus');
    // No usual line: none.
    expect(classLine({ name: 'Club Fun Class' })).toBeUndefined();
    // The desk's choice wins, and "none" prints no colour.
    expect(classLine({ name: 'Club Fun Class', line: 'blue' })).toBe('blue');
    expect(classLine({ name: 'Trial 1', line: 'none' })).toBeUndefined();
  });

  it('are known colours in the catalogue, each with a colour and words', () => {
    for (const c of CLASS_CATALOGUE.classes) if (c.line) expect(isLine(c.line)).toBe(true);
    for (const line of LINES) {
      expect(lineBackground(line)).toMatch(/#[0-9a-f]{6}/);
      expect(lineWords(line, english)).toMatch(/ line$/);
    }
    expect(lineBackground('red_white')).toBe('linear-gradient(135deg, #d0312d 50%, #ffffff 50%)');
    // Trial 4 Plus: blue with a white plus.
    expect(lineBackground('blue_plus')).toMatch(/^linear-gradient\(#ffffff.*, #1f5fbf$/);
  });

  it('can be an extra colour, or any other the desk mixed and named', () => {
    const purple = { name: 'Clubman', colour: '#8e3fb5' };
    const sky = { name: 'Clubman', colour: '#00AAFF', colour_name: 'Sky <b>' };
    expect(classLine(purple)).toEqual({ hex: '#8e3fb5' });
    expect(classLine(sky)).toEqual({ hex: '#00aaff', name: 'Sky <b>' });
    expect(classLine({ ...purple, line: 'none' })).toBeUndefined();
    // A colour that isn't one is never put in a page: the class keeps its usual line.
    expect(classLine({ name: 'Trial 1', colour: 'red;x' })).toBe('green');
    expect(lineWords({ hex: '#8e3fb5' }, english)).toBe('Purple line');
    expect(lineWords({ hex: '#00aaff', name: 'Sky' }, english)).toBe('Sky line');
    expect(lineWords({ hex: '#00aaff' }, english)).toBe('#00aaff line');
    for (const hex of Object.values(EXTRA_COLOURS)) {
      expect(lineWords({ hex }, english)).toMatch(/^[A-Z][a-z ]+ line$/);
    }
    for (const c of ['green', { hex: '#8e3fb5' }, { hex: '#00aaff', name: 'Sky' }] as const) {
      expect(colourFrom(colourFields(c))).toEqual(c);
    }
    expect(ownColour(' 8E3FB5')).toEqual({ hex: '#8e3fb5' });
    expect(ownColour('#8e3fb')).toBeUndefined();
  });

  it('reach the results only when the event shows them', () => {
    const setup = {
      classes: [
        { name: 'Trial 1', days: { '1': { sections: 10, laps: 4 } } },
        { name: 'Trial 2', line: 'none', days: { '1': { sections: 10, laps: 4 } } },
        { name: 'Trial 4 Plus', line: 'blue', days: { '1': { sections: 10, laps: 4 } } },
      ],
    } as unknown as EventSetup;
    expect(classesFromSetup(setup).map((c) => c.line)).toEqual(['green', undefined, 'blue']);
    const off = { ...setup, line_colours_on_results: false };
    expect(classesFromSetup(off).map((c) => c.line)).toEqual([undefined, undefined, undefined]);
    // The same for other printed pages, such as a rider's score sheet.
    expect(lineOnResults(setup, 'Trial 1')).toBe('green');
    expect(lineOnResults(setup, 'Trial 2')).toBeUndefined();
    expect(lineOnResults(off, 'Trial 1')).toBeUndefined();
    expect(lineMarkHtml('blue')).toBe('<i class="line" style="background: #1f5fbf"></i>');
    expect(lineMarkHtml(undefined)).toBe('');
  });

  it('print as a square and the colour’s name before the class heading', () => {
    const example = JSON.parse(
      readFileSync(
        new URL('../../../../schemas/examples/results.one-day.json', import.meta.url),
        'utf8',
      ),
    ) as Results;
    const [first, ...rest] = example.classes;
    const results: Results = { ...example, classes: [{ ...first!, line: 'red' }, ...rest] };
    const html = resultsHtml(results, { gaps: [], dates: '', footer: '' });
    expect(html).toContain(
      '<h2><i class="line" style="background: #d0312d"></i>Trial 2<span> · Red line · ',
    );
    expect(html).toContain('<h2>Juniors<span> · ');

    const mixed = { ...first!, colour: '#00aaff', colour_name: 'Sky <b>' };
    const own: Results = { ...example, classes: [mixed, ...rest] };
    expect(validateResults(own).ok).toBe(true);
    expect(resultsHtml(own, { gaps: [], dates: '', footer: '' })).toContain(
      '<h2><i class="line" style="background: #00aaff"></i>Trial 2<span> · Sky &lt;b&gt; line · ',
    );
  });
});
