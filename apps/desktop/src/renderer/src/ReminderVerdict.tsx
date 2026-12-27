import { fitted, PRINT } from './labels/sheetDrawing';

/** The tick or cross in a reminder's picture, with its words, in a 310-wide drawing. */
export function ReminderVerdict({
  good,
  words,
  x,
  y,
  shown,
}: {
  readonly good: boolean;
  readonly words: string;
  /** The middle of the tick. */
  readonly x: number;
  readonly y: number;
  /** How far it has faded in, 0 to 1. */
  readonly shown: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={shown}>
      <circle r={15} fill={good ? 'var(--ts-ok-solid)' : 'var(--ts-error-solid)'} />
      <path
        d={good ? 'M-7 0l5 5 9-10' : 'M-5-5l10 10M5-5l-10 10'}
        fill="none"
        stroke={PRINT.paper}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x={24}
        y={6}
        fontSize={fitted(words, 17, 272 - x)}
        fontWeight={700}
        fill={good ? 'var(--ts-ok-fg)' : 'var(--ts-error-fg)'}
      >
        {words}
      </text>
    </g>
  );
}
