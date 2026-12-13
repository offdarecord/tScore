/**
 * Class line colours: the colour of the arrows and number plates each class rides, printed as a
 * small square beside the class name on results. The usual line for a class comes from the
 * class catalogue (presets/classes/); the desk can choose another for an event, or none.
 */
import type { Class, EventSetup } from '../generated/event-setup.js';
import { CLASS_CATALOGUE, catalogueLineOf, type ClassCatalogue } from '../import/catalogue.js';
import type { Translate } from '../words.js';

/** Every line colour, in the order the desk is offered them (hardest line first in Australia). */
export const LINES = [
  'green',
  'red',
  'yellow',
  'blue',
  'blue_plus',
  'white',
  'black',
  'red_white',
  'orange',
] as const;

export type Line = (typeof LINES)[number];

/**
 * How each line is drawn: one colour, or two for a split square. Strong, print-safe colours;
 * every square also gets a dark border so white and yellow show on white paper.
 */
export const LINE_COLOURS: Readonly<Record<Line, readonly [string] | readonly [string, string]>> = {
  green: ['#2e8540'],
  red: ['#d0312d'],
  yellow: ['#f5c400'],
  blue: ['#1f5fbf'],
  blue_plus: ['#1f5fbf'],
  white: ['#ffffff'],
  black: ['#111111'],
  red_white: ['#d0312d', '#ffffff'],
  orange: ['#ef7d00'],
};

/** The border every line square gets, so a white or yellow square still shows. */
export const LINE_BORDER = '#333333';

/** Lines marked with a white plus on their colour (Trial 4 Plus rides blue, marked +). */
export const LINE_PLUS: ReadonlySet<Line> = new Set<Line>(['blue_plus']);

/**
 * A CSS background for a line's square: a solid colour, two halves split corner to corner, or a
 * colour with a white plus drawn on it.
 */
export function lineBackground(line: Line): string {
  const [a, b] = LINE_COLOURS[line];
  if (LINE_PLUS.has(line)) {
    const bar = 'linear-gradient(#ffffff, #ffffff) center / ';
    return `${bar}64% 20% no-repeat, ${bar}20% 64% no-repeat, ${a}`;
  }
  return b ? `linear-gradient(135deg, ${a} 50%, ${b} 50%)` : a;
}

export function isLine(value: unknown): value is Line {
  return typeof value === 'string' && (LINES as readonly string[]).includes(value);
}

/**
 * The line a class rides at this event: the desk's choice if made ("none" for no colour),
 * otherwise the usual line for its name from the catalogue, if any.
 */
export function classLine(
  cls: { readonly name: string; readonly line?: Class['line'] | undefined },
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): Line | undefined {
  if (cls.line === 'none') return undefined;
  return cls.line ?? catalogueLineOf(cls.name, catalogue);
}

/**
 * The line a class shows on printed results (the results PDF, a rider's score sheet): none when
 * the event has line colours turned off, or the class has no line.
 */
export function lineOnResults(
  setup: Pick<EventSetup, 'classes' | 'line_colours_on_results'>,
  className: string,
): Line | undefined {
  if (setup.line_colours_on_results === false) return undefined;
  const cls = setup.classes.find((c) => c.name === className);
  return classLine(cls ?? { name: className });
}

/**
 * The small square in a line's colour, for printed pages: put it just before the class name,
 * with `LINE_MARK_CSS` in the page's style and the colour's name (`lineWords`) beside it.
 * Empty for no line.
 */
export function lineMarkHtml(line: Line | undefined): string {
  return line ? `<i class="line" style="background: ${lineBackground(line)}"></i>` : '';
}

/** The style for `lineMarkHtml`: a 3.2 mm square with a dark border, so white shows on paper. */
export const LINE_MARK_CSS = `.line { display: inline-block; width: 3.2mm; height: 3.2mm; margin-right: 2mm; border: 0.75pt solid ${LINE_BORDER}; border-radius: 0.6mm; vertical-align: -0.2mm; }`;

/** A line's name for the results, e.g. "Green line". */
export function lineWords(line: Line, t: Translate): string {
  const english: Record<Line, string> = {
    green: 'Green line',
    red: 'Red line',
    yellow: 'Yellow line',
    blue: 'Blue line',
    blue_plus: 'Blue plus line',
    white: 'White line',
    black: 'Black line',
    red_white: 'Red and white line',
    orange: 'Orange line',
  };
  return t(`core.line.${line}`, english[line]);
}
