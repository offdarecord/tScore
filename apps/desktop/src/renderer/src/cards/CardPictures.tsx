import { Button, Group, Stack } from '@mantine/core';
import type { TeachColumn } from '@tscore/vision';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { dragBubble, moveRow, type Placed } from './bubbles';

/**
 * Pictures for setting a card type up: the straightened blank card with a bubble on every score,
 * to drag into place (#445), and a marked card straightened with a ring on each mark read, so
 * bubbles that sit even half a cell off are plain to see (#180).
 */

interface CardSize {
  readonly width_mm: number;
  readonly height_mm: number;
}

const ROW = '#1c7ed6';
const COLUMN = '#f08c00';
const CELL = '#e03131';
const READ = '#2f9e44';

/** The picture's pixels a millimetre at most, then twice that zoomed in. */
const PX_PER_MM = 5;
/** The picture's most height and width on screen before it scrolls. */
const MAX_HEIGHT = 720;
const MAX_WIDTH = 480;

/** What the keyboard moves: a column across, or the top or bottom row up and down. */
type Handle = { kind: 'column'; index: number } | { kind: 'top' } | { kind: 'bottom' };

/** A bubble being dragged: which one, where the pointer picked it up, and everything's place then. */
interface Drag {
  readonly column: number;
  /** Rows up from the bottom one, which is 0. */
  readonly row: number;
  readonly from: { readonly x: number; readonly y: number };
  readonly placed: Placed;
}

/**
 * The blank card with a bubble on every score. Drag any bubble onto its score: sideways moves its
 * whole column; up or down, the top and bottom rows move on their own with the rows between
 * spread evenly, and a row between moves them all. Each column's number, and the tab on the top
 * and bottom rows, are sliders for the keyboard (arrow keys move 0.1 mm, with Shift 1 mm).
 */
export function CardBubbles(props: {
  url: string;
  card: CardSize;
  placed: Placed;
  cellMm: number;
  label: string;
  /** Saved: shown, not moved. */
  fixed: boolean;
  onPlace: (placed: Placed) => void;
}) {
  const { t } = useTranslation();
  const { card, placed, cellMm, fixed, onPlace } = props;
  const { rows, grid, columns } = placed;
  const W = card.width_mm;
  const H = card.height_mm;
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const y = (mm: number) => H - mm;
  const line = Math.max(W, H) / 500;
  const knob = Math.max(W, H) / 70;
  const rowAt = (k: number) => grid.origin_y_mm + (k + 0.5) * grid.row_mm;
  const fit = Math.min(PX_PER_MM, MAX_HEIGHT / H, MAX_WIDTH / W);
  const scale = fit * zoom;

  /** Where the pointer is on the card, in millimetres (x right, y up). */
  function pointerMm(e: PointerEvent): { x: number; y: number } | null {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: H - p.y };
  }

  function pick(column: number, row: number, e: PointerEvent) {
    const from = pointerMm(e);
    if (fixed || !from) return;
    e.preventDefault();
    svg.current?.setPointerCapture(e.pointerId);
    setDrag({ column, row, from, placed });
  }

  function move(e: PointerEvent) {
    const p = drag && pointerMm(e);
    if (!drag || !p) return;
    onPlace(dragBubble(drag.placed, card, drag, { x: p.x - drag.from.x, y: p.y - drag.from.y }));
  }

  function nudge(h: Handle, by: number) {
    if (h.kind === 'column') {
      onPlace(dragBubble(placed, card, { column: h.index, row: -1 }, { x: by, y: 0 }));
    } else {
      onPlace({ ...placed, grid: moveRow(placed, card, h.kind, by) });
    }
  }

  function keys(h: Handle, e: KeyboardEvent) {
    const step = e.shiftKey ? 1 : 0.1;
    const [more, less] =
      h.kind === 'column' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowUp', 'ArrowDown'];
    if (e.key !== more && e.key !== less) return;
    e.preventDefault();
    nudge(h, e.key === more ? step : -step);
  }

  /** A handle's slider attributes, for the keyboard and screen readers. */
  const slider = (h: Handle, name: string, value: number, max: number) => {
    const key = h.kind === 'column' ? `column-${h.index}` : h.kind;
    return {
      role: 'slider',
      tabIndex: fixed ? -1 : 0,
      'aria-label': name,
      'aria-disabled': fixed,
      'aria-valuemin': 0,
      'aria-valuemax': Math.round(max),
      'aria-valuenow': Math.round(value * 100) / 100,
      'aria-valuetext': t('photo.handleMm', { mm: value.toFixed(1) }),
      'aria-orientation': h.kind === 'column' ? ('horizontal' as const) : ('vertical' as const),
      style: { cursor: fixed ? 'default' : 'grab', outline: 'none' },
      stroke: focused === key ? '#fff' : 'none',
      strokeWidth: line * 2,
      onKeyDown: (e: KeyboardEvent) => !fixed && keys(h, e),
      onFocus: () => setFocused(key),
      onBlur: () => setFocused(null),
    };
  };

  return (
    <Stack gap="xs" style={{ flex: 'none' }}>
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          aria-pressed={zoom === 2}
          onClick={() => setZoom(zoom === 1 ? 2 : 1)}
        >
          {t(zoom === 1 ? 'photo.zoomIn' : 'photo.zoomOut')}
        </Button>
      </Group>
      <div
        style={{
          maxHeight: MAX_HEIGHT,
          maxWidth: MAX_WIDTH,
          overflow: 'auto',
          // eslint-disable-next-line no-restricted-syntax -- the camera's black background
          background: '#000',
        }}
      >
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          role="group"
          aria-label={props.label}
          width={W * scale}
          height={H * scale}
          style={{ display: 'block', touchAction: 'none', userSelect: 'none' }}
          onPointerMove={move}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
        >
          <image href={props.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" />
          {(rows > 1 ? (['top', 'bottom'] as const) : (['top'] as const)).map((kind) => {
            const k = kind === 'top' ? rows - 1 : 0;
            return (
              <g
                key={kind}
                {...slider({ kind }, t(`photo.${kind}Handle`), rowAt(k), H)}
                onPointerDown={(e) => {
                  // The picture must not jump under the pointer.
                  e.currentTarget.focus({ preventScroll: true });
                  // Sideways is nothing here: a tab belongs to no column.
                  pick(-1, k, e);
                }}
              >
                <rect
                  x={W - knob * 0.9}
                  y={y(rowAt(k)) - knob}
                  width={knob * 0.9}
                  height={knob * 2}
                  rx={knob / 3}
                  fill={ROW}
                />
              </g>
            );
          })}
          {columns.map((c, i) =>
            Array.from({ length: rows }, (_, k) => (
              <circle
                key={`${i}-${k}`}
                data-bubble={`${i + 1}-${rows - k}`}
                cx={c.x_mm}
                cy={y(rowAt(k))}
                r={cellMm}
                // Filled, though clear, so the whole bubble can be picked up.
                fill="transparent"
                stroke={CELL}
                strokeWidth={drag?.column === i ? line * 3 : line * 1.5}
                style={{ cursor: fixed ? 'default' : 'grab' }}
                onPointerDown={(e) => pick(i, k, e)}
              />
            )),
          )}
          {columns.map((c, i) => {
            const at = Math.max(knob, y(rowAt(rows - 1) + grid.row_mm / 2) - knob * 1.6);
            return (
              <g
                key={i}
                {...slider(
                  { kind: 'column', index: i },
                  t('photo.columnHandle', { n: i + 1, score: c.score }),
                  c.x_mm,
                  W,
                )}
                onPointerDown={(e) => {
                  // The picture must not jump under the pointer.
                  e.currentTarget.focus({ preventScroll: true });
                  pick(i, -1, e);
                }}
              >
                <circle cx={c.x_mm} cy={at} r={knob} fill={COLUMN} />
                <text
                  x={c.x_mm}
                  y={at}
                  dy="0.35em"
                  fontSize={knob * 1.3}
                  fill="#000"
                  stroke="none"
                  textAnchor="middle"
                  fontWeight={700}
                  aria-hidden="true"
                >
                  {c.score}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Stack>
  );
}

/**
 * A marked card straightened as it was read: the rows and columns where tScore looked, a faint
 * circle on every cell and a bold ring on each mark read. Rings beside the holes, or none at all
 * on a marked row, mean the guides don't sit on the card.
 */
export function ReadCardView(props: {
  url: string;
  card: CardSize;
  /** Each row's centre, mm up from the bottom, section 1 first. */
  rowCentres: readonly number[];
  columns: readonly TeachColumn[];
  cellMm: number;
  /** Each row's marks read, one per column. */
  marks: readonly (readonly boolean[])[];
  label: string;
}) {
  const { card, rowCentres, columns, cellMm, marks } = props;
  const W = card.width_mm;
  const H = card.height_mm;
  const y = (mm: number) => H - mm;
  const line = Math.max(W, H) / 500;
  const first = rowCentres[0] ?? 0;
  const last = rowCentres[rowCentres.length - 1] ?? 0;
  const pitch = rowCentres.length > 1 ? (first - last) / (rowCentres.length - 1) : 0;
  // The picture's height on screen: as large as the guides' picture, without zoom.
  const shown = Math.min(MAX_HEIGHT, H * PX_PER_MM);
  const bounds = rowCentres.length
    ? [...rowCentres.map((c) => c + pitch / 2), last - pitch / 2]
    : [];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={props.label}
      width={(W * shown) / H}
      height={shown}
      // eslint-disable-next-line no-restricted-syntax -- the camera's black background
      style={{ display: 'block', flex: 'none', background: '#000' }}
    >
      <image href={props.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" />
      {bounds.map((mm, k) => (
        <line
          key={k}
          x1={0}
          x2={W}
          y1={y(mm)}
          y2={y(mm)}
          stroke={ROW}
          strokeWidth={line}
          strokeOpacity={0.6}
        />
      ))}
      {rowCentres.map((mm, k) =>
        columns.map((c, i) =>
          marks[k]?.[i] ? (
            <circle
              key={`${k}-${i}`}
              cx={c.x_mm}
              cy={y(mm)}
              r={cellMm * 1.35}
              fill="none"
              stroke={READ}
              strokeWidth={line * 3}
            />
          ) : (
            <circle
              key={`${k}-${i}`}
              cx={c.x_mm}
              cy={y(mm)}
              r={cellMm}
              fill="none"
              stroke={CELL}
              strokeWidth={line}
              strokeOpacity={0.6}
            />
          ),
        ),
      )}
    </svg>
  );
}
