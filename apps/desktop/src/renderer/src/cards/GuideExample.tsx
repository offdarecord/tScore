/**
 * What good looks like on Teach a card's columns step (#187): a drawn piece of a card with its
 * guides placed right (each red circle on a printed score number, where the punch goes), and
 * beside it the common mistake (circles in the gaps between the numbers), crossed out.
 */
import { Group, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { CELL, COLUMN, ROW } from './CardGuides';

const SCORES = [0, 1, 2, 3, 5];
const ROWS = 3;
/** Drawing units: one cell is this wide and tall. */
const CELL_W = 20;
const CELL_H = 22;
const LEFT = 26;
const TOP = 8;
const WIDTH = LEFT + SCORES.length * CELL_W + 16;
const HEIGHT = TOP + ROWS * CELL_H + 8;
const RADIUS = 7;

/** A piece of a card: printed score numbers in rows, with the guides drawn on it. */
function Piece({ good }: { readonly good: boolean }) {
  // Wrong: the circles and column guides sit half a cell over, in the gaps between the numbers.
  const shift = good ? 0 : CELL_W / 2;
  const across = (i: number) => LEFT + (i + 0.5) * CELL_W;
  const down = (r: number) => TOP + (r + 0.5) * CELL_H;
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width={Math.round(WIDTH * 1.6)}
      height={Math.round(HEIGHT * 1.6)}
      aria-hidden="true"
      style={{ display: 'block', borderRadius: 4 }}
    >
      {/* The card stays card-coloured in dark mode too, as a real card does. */}
      <rect x={0} y={0} width={WIDTH} height={HEIGHT} fill="#f4f1e8" stroke="#868e96" />
      {Array.from({ length: ROWS }, (_, r) => (
        <g key={r}>
          <text x={6} y={down(r) + 4} fontSize={10} fill="#495057" fontFamily="sans-serif">
            {r + 1}
          </text>
          {SCORES.map((s, i) => (
            <text
              key={s}
              x={across(i)}
              y={down(r) + 4}
              fontSize={11}
              textAnchor="middle"
              fill="#212529"
              fontFamily="sans-serif"
            >
              {s}
            </text>
          ))}
        </g>
      ))}
      {/* Blue row guides on the printed row lines. */}
      {Array.from({ length: ROWS + 1 }, (_, r) => (
        <line
          key={r}
          x1={LEFT - 4}
          x2={WIDTH - 4}
          y1={TOP + r * CELL_H}
          y2={TOP + r * CELL_H}
          stroke={ROW}
          strokeWidth={1}
        />
      ))}
      {SCORES.map((s, i) => (
        <line
          key={s}
          x1={across(i) + shift}
          x2={across(i) + shift}
          y1={TOP - 4}
          y2={TOP + ROWS * CELL_H + 4}
          stroke={COLUMN}
          strokeWidth={1}
          strokeDasharray="3 2"
        />
      ))}
      {Array.from({ length: ROWS }, (_, r) =>
        SCORES.map((s, i) => (
          <circle
            key={`${r}-${s}`}
            cx={across(i) + shift}
            cy={down(r)}
            r={RADIUS}
            fill="none"
            stroke={CELL}
            strokeWidth={1.4}
          />
        )),
      )}
      {!good && (
        <g stroke="#c92a2a" strokeWidth={3} strokeLinecap="round" opacity={0.85}>
          <line x1={6} y1={6} x2={WIDTH - 6} y2={HEIGHT - 6} />
          <line x1={WIDTH - 6} y1={6} x2={6} y2={HEIGHT - 6} />
        </g>
      )}
    </svg>
  );
}

/** "What good looks like", and "Not like this", side by side, with one caption. */
export function GuideExample() {
  const { t } = useTranslation();
  return (
    <Stack gap={6} component="figure" m={0} aria-label={t('teach.exampleLabel')}>
      <Group gap="md" align="flex-start" wrap="nowrap">
        <Stack gap={2} align="center">
          <Piece good />
          <Text size="sm" fw={700}>
            {t('teach.exampleGood')}
          </Text>
        </Stack>
        <Stack gap={2} align="center">
          <Piece good={false} />
          <Text size="sm" fw={700}>
            {t('teach.exampleBad')}
          </Text>
        </Stack>
      </Group>
      <Text size="sm" component="figcaption">
        {t('teach.exampleCaption')}
      </Text>
    </Stack>
  );
}
