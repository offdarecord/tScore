/**
 * Class line colours: the colour of the arrows and number plates each class rides, printed as a
 * small square beside the class name on results. The usual line for a class comes from the
 * class catalogue (presets/classes/); the desk can choose another for an event, or none. Clubs
 * elsewhere may use other colours: an extra one, or one the desk mixed and named.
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

/** A class's colour that isn't a line: an extra colour, or one the desk mixed and named. */
export interface OwnColour {
  /** As #rrggbb, in lower case. */
  readonly hex: string;
  /** What the desk called it; absent for an extra colour, whose name is translated. */
  readonly name?: string;
}

/** Any colour a class can have. */
export type ClassColour = Line | OwnColour;

/**
 * The extra colours offered under "More colours…", in order, by name. Events keep the colour
 * itself, so never change one: an event using it would lose its name.
 */
export const EXTRA_COLOURS = {
  purple: '#8e3fb5',
  pink: '#e64c9b',
  light_blue: '#4db6e8',
  navy: '#1b2a5c',
  teal: '#16807a',
  lime: '#8bc34a',
  dark_green: '#14532d',
  maroon: '#7a1730',
  brown: '#7a4a21',
  gold: '#c8982b',
  grey: '#8a8f98',
  cream: '#f3e6c0',
} as const;

export type ExtraColour = keyof typeof EXTRA_COLOURS;

/** The longest name for a colour the desk mixed, as in the schemas. */
export const MAX_COLOUR_NAME = 20;

/** Which extra colour this is, if it's one the desk didn't name itself. */
export function extraColourOf(colour: OwnColour): ExtraColour | undefined {
  if (colour.name) return undefined;
  return (Object.keys(EXTRA_COLOURS) as ExtraColour[]).find((k) => EXTRA_COLOURS[k] === colour.hex);
}

/** A colour from its code ("#8E3FB5" or "8e3fb5") and name; undefined if the code isn't one. */
export function ownColour(code: string, name?: string): OwnColour | undefined {
  const digits = /^#?([0-9a-f]{6})$/i.exec(code.trim())?.[1];
  if (!digits) return undefined;
  return { hex: `#${digits.toLowerCase()}`, ...(name && { name }) };
}

/** How a class's colour is kept, in an event's setup and in its results. */
export interface ColourFields {
  readonly line?: Line;
  readonly colour?: string;
  readonly colour_name?: string;
}

export function colourFields(colour: ClassColour | undefined): ColourFields {
  if (colour === undefined) return {};
  if (typeof colour === 'string') return { line: colour };
  return { colour: colour.hex, ...(colour.name && { colour_name: colour.name }) };
}

/** The colour kept in these fields, if any: the other way round from `colourFields`. */
export function colourFrom(fields: {
  readonly line?: Line | undefined;
  readonly colour?: string | undefined;
  readonly colour_name?: string | undefined;
}): ClassColour | undefined {
  return (fields.colour && ownColour(fields.colour, fields.colour_name)) || fields.line;
}

/** The border every line square gets, so a white or yellow square still shows. */
export const LINE_BORDER = '#333333';

/** Lines marked with a white plus on their colour (Trial 4 Plus rides blue, marked +). */
export const LINE_PLUS: ReadonlySet<Line> = new Set<Line>(['blue_plus']);

/**
 * A CSS background for a line's square: a solid colour, two halves split corner to corner, or a
 * colour with a white plus drawn on it.
 */
export function lineBackground(line: ClassColour): string {
  if (typeof line !== 'string') return line.hex;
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
  cls: Pick<Class, 'name' | 'line' | 'colour' | 'colour_name'>,
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): ClassColour | undefined {
  const { line, colour, colour_name } = cls;
  if (line === 'none') return undefined;
  return colourFrom({ line, colour, colour_name }) ?? catalogueLineOf(cls.name, catalogue);
}

/**
 * The line a class shows on printed results (the results PDF, a rider's score sheet): none when
 * the event has line colours turned off, or the class has no line.
 */
export function lineOnResults(
  setup: Pick<EventSetup, 'classes' | 'line_colours_on_results'>,
  className: string,
): ClassColour | undefined {
  if (setup.line_colours_on_results === false) return undefined;
  const cls = setup.classes.find((c) => c.name === className);
  return classLine(cls ?? { name: className });
}

/**
 * The small square in a line's colour, for printed pages: put it just before the class name,
 * with `LINE_MARK_CSS` in the page's style and the colour's name (`lineWords`) beside it.
 * Empty for no line.
 */
export function lineMarkHtml(line: ClassColour | undefined): string {
  return line ? `<i class="line" style="background: ${lineBackground(line)}"></i>` : '';
}

/** The style for `lineMarkHtml`: a 3.2 mm square with a dark border, so white shows on paper. */
export const LINE_MARK_CSS = `.line { display: inline-block; width: 3.2mm; height: 3.2mm; margin-right: 2mm; border: 0.75pt solid ${LINE_BORDER}; border-radius: 0.6mm; vertical-align: -0.2mm; }`;

/** A colour's name for the results, e.g. "Green line". */
export function lineWords(line: ClassColour, t: Translate): string {
  const key = typeof line === 'string' ? line : extraColourOf(line);
  if (!key) {
    const { hex, name = hex } = line as OwnColour;
    return t('core.ownLine', '{{name}} line', { name });
  }
  const english: Record<Line | ExtraColour, string> = {
    green: 'Green line',
    red: 'Red line',
    yellow: 'Yellow line',
    blue: 'Blue line',
    blue_plus: 'Blue plus line',
    white: 'White line',
    black: 'Black line',
    red_white: 'Red and white line',
    orange: 'Orange line',
    purple: 'Purple line',
    pink: 'Pink line',
    light_blue: 'Light blue line',
    navy: 'Navy line',
    teal: 'Teal line',
    lime: 'Lime line',
    dark_green: 'Dark green line',
    maroon: 'Maroon line',
    brown: 'Brown line',
    gold: 'Gold line',
    grey: 'Grey line',
    cream: 'Cream line',
  };
  return t(`core.line.${key}`, english[key]);
}
