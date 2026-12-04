/**
 * Calling an event early (#164) and the class notes on the results (#165).
 *
 * When the desk lowers a class's laps after cards are in, the later laps are cancelled: their
 * cards are kept but not counted. If the desk says the event **was called early**, the results
 * say so: "(shortened from 4)" in the class heading and a note under it, drafted by tScore. The
 * desk can edit the note, clear it, untick the heading marker, or say it was a setup mistake
 * after all, which takes everything off the results.
 *
 * Pure: the event store keeps the facts (shortenings, the desk's edits); this works out what to
 * show and print from them.
 */
import { english, type Translate } from '../words.js';
import type { CardInput, ClassInput, EntryInput, EventInput } from './model.js';

/** The longest note the desk can type. */
export const CLASS_NOTE_MAX = 500;

/** One class and day whose laps were lowered after its first card was in. */
export interface Shortening {
  readonly className: string;
  readonly day: number;
  /** The laps planned before the event was shortened. */
  readonly fromLaps: number;
  /** The laps counted now. */
  readonly toLaps: number;
  /** The desk said the event was called early (not a setup mistake). */
  readonly calledEarly: boolean;
  /** Optional, from the confirm dialog, e.g. "weather". */
  readonly reason?: string;
  /** When the change was saved (ISO). */
  readonly at: string;
}

/** What the desk did to a class's note. Nothing stored means tScore's suggested text. */
export interface ClassNoteEdit {
  /** The desk's own text ('' = cleared, no note printed). Absent: use the suggested text. */
  readonly text?: string;
  /** The suggested text when the desk edited it: if it's changed since, the desk is told. */
  readonly basis?: string;
  /** Show "(shortened from N)" in the heading. On unless the desk unticks it. */
  readonly marker?: boolean;
}

/** A class's note as shown on the Results screen and printed. */
export interface ClassNote {
  readonly className: string;
  /** tScore's wording, or '' when the class wasn't called early. */
  readonly suggested: string;
  /** What's printed ('' = nothing). */
  readonly text: string;
  /** The desk has its own wording (or cleared it). */
  readonly edited: boolean;
  /** Edited, and the suggested text has changed since. */
  readonly changed: boolean;
  /** Show "(shortened from N)" in the heading (only matters when called early). */
  readonly marker: boolean;
  /** The class was shortened after cards were in (any day). */
  readonly shortened: boolean;
  /** …and the desk says it was called early. */
  readonly calledEarly: boolean;
  /** Per day called early: cards for the cancelled laps, not counted. */
  readonly days: readonly {
    readonly day: number;
    readonly fromLaps: number;
    readonly toLaps: number;
    readonly notCounted: number;
  }[];
}

const membersOf = (input: Pick<EventInput, 'entries'>, className: string): EntryInput[] =>
  input.entries.filter((e) => e.classes.includes(className) && e.status !== 'dns');

/** Cards for a shortened class and day's cancelled laps, kept but not counted. */
export function cardsNotCounted(
  input: Pick<EventInput, 'entries' | 'cards'>,
  s: Pick<Shortening, 'className' | 'day' | 'fromLaps' | 'toLaps'>,
): CardInput[] {
  const numbers = new Set(membersOf(input, s.className).map((e) => e.number));
  return input.cards
    .filter((c) => numbers.has(c.number) && c.day === s.day && c.lap > s.toLaps)
    .filter((c) => c.lap <= s.fromLaps)
    .sort((a, b) => a.lap - b.lap || a.number - b.number);
}

/**
 * tScore's wording for a class called early, e.g.
 * "Day 1 shortened from 4 laps to 3. The event was called at the end of lap 3 (weather, Sun 29
 * Nov, 1:42 pm). Results use laps 1–3 for day 1." then, on a new line, "1 lap 4 card handed in
 * before the call is not counted." '' when no day of the class was called early.
 */
export function suggestedNote(
  shortenings: readonly Shortening[],
  input: Pick<EventInput, 'entries' | 'cards'>,
  when: (iso: string) => string,
  t: Translate = english,
): string {
  const lines: string[] = [];
  for (const s of [...shortenings].filter((x) => x.calledEarly).sort((a, b) => a.day - b.day)) {
    const why = s.reason?.trim() ? `${s.reason.trim()}, ${when(s.at)}` : when(s.at);
    const parts = [
      t('core.noteShortened', 'Day {{day}} shortened from {{from}} laps to {{to}}.', {
        day: s.day,
        from: s.fromLaps,
        to: s.toLaps,
      }),
      t('core.noteCalled', 'The event was called at the end of lap {{lap}} ({{why}}).', {
        lap: s.toLaps,
        why,
      }),
      s.toLaps === 1
        ? t('core.noteUsesOne', 'Results use lap 1 for day {{day}}.', { day: s.day })
        : t('core.noteUses', 'Results use laps 1–{{to}} for day {{day}}.', {
            to: s.toLaps,
            day: s.day,
          }),
    ];
    lines.push(parts.join(' '));
    const byLap = new Map<number, number>();
    for (const c of cardsNotCounted(input, s)) byLap.set(c.lap, (byLap.get(c.lap) ?? 0) + 1);
    for (const [lap, count] of byLap) {
      lines.push(
        t(
          'core.noteNotCounted',
          count === 1
            ? '{{count}} lap {{lap}} card handed in before the call is not counted.'
            : '{{count}} lap {{lap}} cards handed in before the call are not counted.',
          { count, lap },
        ),
      );
    }
  }
  return lines.join('\n');
}

/** Each scored class's note, from the shortenings and the desk's edits. */
export function classNotes(
  input: Pick<EventInput, 'classes' | 'entries' | 'cards'>,
  shortenings: readonly Shortening[],
  edits: Readonly<Record<string, ClassNoteEdit>>,
  when: (iso: string) => string,
  t: Translate = english,
): ClassNote[] {
  return input.classes
    .filter((c) => c.scored)
    .map((cls) => {
      const mine = shortenings.filter((s) => s.className === cls.name);
      const early = mine.filter((s) => s.calledEarly);
      const suggested = suggestedNote(mine, input, when, t);
      const edit = edits[cls.name] ?? {};
      const edited = edit.text !== undefined;
      return {
        className: cls.name,
        suggested,
        text: (edited ? (edit.text ?? '') : suggested).trim(),
        edited,
        changed: edited && (edit.basis ?? '') !== suggested,
        marker: edit.marker !== false,
        shortened: mine.length > 0,
        calledEarly: early.length > 0,
        days: early
          .map((s) => ({
            day: s.day,
            fromLaps: s.fromLaps,
            toLaps: s.toLaps,
            notCounted: cardsNotCounted(input, s).length,
          }))
          .sort((a, b) => a.day - b.day),
      };
    });
}

/** The results input with each class's note, heading marker and "shortened" facts added. */
export function withClassNotes(input: EventInput, notes: readonly ClassNote[]): EventInput {
  const byName = new Map(notes.map((n) => [n.className, n]));
  return {
    ...input,
    classes: input.classes.map((cls): ClassInput => {
      const n = byName.get(cls.name);
      if (!n) return cls;
      const out: ClassInput = {
        ...cls,
        days: cls.days.map((d) => {
          const s = n.days.find((x) => x.day === d.day);
          return s && n.marker && s.fromLaps > d.laps ? { ...d, shortenedFrom: s.fromLaps } : d;
        }),
        ...(n.text && { note: { text: n.text, fromTscore: !n.edited } }),
        ...(n.calledEarly && {
          shortened: n.days.map((d) => ({
            day: d.day,
            plannedLaps: d.fromLaps,
            lapsCounted: d.toLaps,
            cardsNotCounted: d.notCounted,
          })),
        }),
      };
      return out;
    }),
  };
}
