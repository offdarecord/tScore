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

/** The colours of the picture's handles, shared with the steps beside it. */
export const HANDLE_COLOURS = { row: '#1c7ed6', column: '#f08c00' } as const;
const ROW = HANDLE_COLOURS.row;
const COLUMN = HANDLE_COLOURS.column;
const CELL = '#e03131';
const READ = '#2f9e44';
const LABEL = '#fff';

/** The picture's pixels a millimetre at most, then twice that zoomed in. */
const PX_PER_MM = 5;
/** The picture's most height and width on screen before it scrolls. */
const MAX_HEIGHT = 720;
const MAX_WIDTH = 480;

/** What the keyboard moves: a column across, or the top or bottom row up and down. */
export type Handle = { kind: 'column'; index: number } | { kind: 'top' } | { kind: 'bottom' };

const handleKey = (h: Handle) => (h.kind === 'column' ? `column-${h.index}` : h.kind);

/**
 * Where the picture draws its handles, in card mm (x right, y up): each column's number, and the
 * handles of the top and bottom rows. Shared with "How to place the circles", which points at them.
 */
export function handlePlaces(card: CardSize, placed: Placed) {
  const { rows, grid } = placed;
  const knob = Math.max(card.width_mm, card.height_mm) / 70;
  const rowAt = (k: number) => grid.origin_y_mm + (k + 0.5) * grid.row_mm;
  const right = knob * 4.6;
  const tab = right - knob * 0.5;
  const top = rowAt(rows - 1);
  return {
    knob,
    left: knob * 1.6,
    right,
    tab,
    rowAt,
    /** The column numbers' height: just above the top row, kept on the picture. */
    heads: Math.min(card.height_mm - knob, top + grid.row_mm / 2 + knob * 1.6),
    /** The row handles' middle across. */
    tabX: card.width_mm + knob * 0.4 + tab / 2,
  };
}

/** A bubble being dragged: which one, where the pointer picked it up, and everything's place then. */
interface Drag {
  readonly column: number;
  /** Rows up from the bottom one, which is 0. */
  readonly row: number;
  readonly from: { readonly x: number; readonly y: number };
  readonly placed: Placed;
  /** The handle it was picked up by, which stays lit while it moves. */
  readonly by: string | null;
}

/** For "How to place the circles": a handle shown as pointed at, and a hand, in card mm. */
export interface Showing {
  readonly handle: Handle | null;
  readonly hand: { readonly x: number; readonly y: number; readonly holding: boolean } | null;
}

/**
 * The blank card with a bubble on every score. Drag any bubble onto its score: sideways moves its
 * whole column; up or down, the top and bottom rows move on their own with the rows between
 * spread evenly, and a row between moves them all. Each column's orange number above the top row
 * drags like that column's top bubble, and the blue handles beside the top and bottom rows,
 * named for their sections, move those rows. Each row's section number is shown beside it, and
 * the row or column a handle moves lights up while it's pointed at (#445). The numbers and the
 * handles are sliders for the keyboard (arrow keys move 0.1 mm, with Shift 1 mm).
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
  /** Played, not used ("How to place the circles"): no zoom, and this hand and highlight. */
  showing?: Showing;
  /** The picture's most height on screen. */
  maxHeight?: number;
}) {
  const { t } = useTranslation();
  const { card, placed, cellMm, fixed, onPlace, showing } = props;
  const { rows, grid, columns } = placed;
  const W = card.width_mm;
  const H = card.height_mm;
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const y = (mm: number) => H - mm;
  const line = Math.max(W, H) / 500;
  // Room left of the card for the section numbers, and right of it for the row handles.
  const { knob, left, right, tab, rowAt, heads, tabX } = handlePlaces(card, placed);
  const wide = W + left + right;
  const fit = Math.min(PX_PER_MM, (props.maxHeight ?? MAX_HEIGHT) / H, MAX_WIDTH / wide);
  const scale = fit * (showing ? 1 : zoom);
  const still = fixed || !!showing;

  /** Where the pointer is on the card, in millimetres (x right, y up). */
  function pointerMm(e: PointerEvent): { x: number; y: number } | null {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: H - p.y };
  }

  function pick(column: number, row: number, e: PointerEvent, by: Handle | null = null) {
    const from = pointerMm(e);
    if (still || !from) return;
    e.preventDefault();
    svg.current?.setPointerCapture(e.pointerId);
    setDrag({ column, row, from, placed, by: by && handleKey(by) });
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
    const key = handleKey(h);
    return {
      role: 'slider',
      tabIndex: still ? -1 : 0,
      'aria-label': name,
      'aria-disabled': still,
      'aria-valuemin': 0,
      'aria-valuemax': Math.round(max),
      'aria-valuenow': Math.round(value * 100) / 100,
      'aria-valuetext': t('photo.handleMm', { mm: value.toFixed(1) }),
      'aria-orientation': h.kind === 'column' ? ('horizontal' as const) : ('vertical' as const),
      style: {
        cursor: still ? 'default' : h.kind === 'column' ? 'move' : 'ns-resize',
        outline: 'none',
      },
      stroke: focused === key ? LABEL : 'none',
      strokeWidth: line * 2,
      onKeyDown: (e: KeyboardEvent) => !still && keys(h, e),
      onFocus: () => setFocused(key),
      onBlur: () => setFocused(null),
      onPointerEnter: () => setPointed(key),
      onPointerLeave: () => setPointed(null),
    };
  };

  // What lights up: the handle pointed at, focused or being dragged (or the one being shown).
  const lit = showing
    ? showing.handle && handleKey(showing.handle)
    : drag
      ? drag.by
      : (pointed ?? focused);
  const litRow = lit === 'top' ? rows - 1 : lit === 'bottom' ? 0 : null;
  const litColumn = lit?.startsWith('column-') ? Number(lit.slice(7)) : null;
  const ends = rows > 1 ? ([rows - 1, 0] as const) : ([0] as const);

  return (
    <Stack gap="xs" style={{ flex: 'none' }}>
      {!showing && (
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
      )}
      <div
        style={{
          maxHeight: props.maxHeight ?? MAX_HEIGHT,
          maxWidth: MAX_WIDTH,
          overflow: showing ? 'hidden' : 'auto',
          // eslint-disable-next-line no-restricted-syntax -- the camera's black background
          background: '#000',
        }}
      >
        <svg
          ref={svg}
          viewBox={`${-left} 0 ${wide} ${H}`}
          role="group"
          aria-label={props.label}
          width={wide * scale}
          height={H * scale}
          style={{ display: 'block', touchAction: 'none', userSelect: 'none' }}
          onPointerMove={move}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
        >
          <image href={props.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" />
          {litRow !== null && (
            <rect
              x={0}
              y={y(rowAt(litRow) + grid.row_mm / 2)}
              width={W}
              height={grid.row_mm}
              fill={ROW}
              fillOpacity={0.25}
            />
          )}
          {litColumn !== null && columns[litColumn] && (
            <rect
              x={columns[litColumn].x_mm - cellMm * 1.6}
              y={0}
              width={cellMm * 3.2}
              height={H}
              fill={COLUMN}
              fillOpacity={0.25}
            />
          )}
          {/* Each row's section number, section 1 at the top. */}
          {Array.from({ length: rows }, (_, k) => (
            <text
              key={k}
              x={-left / 2}
              y={y(rowAt(k))}
              dy="0.35em"
              fontSize={Math.min(knob * 1.1, grid.row_mm * 0.8)}
              fill={LABEL}
              textAnchor="middle"
              fontWeight={700}
              aria-hidden="true"
            >
              {rows - k}
            </text>
          ))}
          {ends.map((k) => {
            const kind = k === rows - 1 ? 'top' : 'bottom';
            const at = y(rowAt(k));
            const name = t('photo.rowTab', { n: rows - k });
            const w = tab;
            return (
              <g key={kind}>
                <line
                  x1={0}
                  x2={W + knob * 0.4}
                  y1={at}
                  y2={at}
                  stroke={ROW}
                  strokeWidth={line * 1.4}
                  strokeDasharray={`${line * 4} ${line * 3}`}
                />
                <g
                  {...slider({ kind }, t(`photo.${kind}Handle`), rowAt(k), H)}
                  onPointerDown={(e) => {
                    // The picture must not jump under the pointer.
                    e.currentTarget.focus({ preventScroll: true });
                    // Sideways is nothing here: a handle belongs to no column.
                    pick(-1, k, e, { kind });
                  }}
                >
                  <rect
                    x={W + knob * 0.4}
                    y={at - knob * 1.5}
                    width={w}
                    height={knob * 3}
                    rx={knob / 2}
                    fill={ROW}
                  />
                  <text
                    x={tabX}
                    y={at - knob * 0.35}
                    fontSize={knob * 1.5}
                    fill={LABEL}
                    stroke="none"
                    textAnchor="middle"
                    fontWeight={700}
                    aria-hidden="true"
                  >
                    ↕
                  </text>
                  <text
                    x={tabX}
                    y={at + knob * 1.05}
                    fontSize={Math.min(knob * 0.95, (w * 0.9) / Math.max(1, name.length * 0.58))}
                    fill={LABEL}
                    stroke="none"
                    textAnchor="middle"
                    fontWeight={700}
                    aria-hidden="true"
                  >
                    {name}
                  </text>
                </g>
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
                // The top and bottom rows' bubbles are the ones to place: bolder.
                strokeWidth={
                  drag?.column === i || litColumn === i
                    ? line * 3
                    : k === 0 || k === rows - 1
                      ? line * 2.2
                      : line * 1.5
                }
                style={{ cursor: still ? 'default' : 'grab' }}
                onPointerDown={(e) => pick(i, k, e)}
              />
            )),
          )}
          {columns.map((c, i) => {
            const at = y(heads);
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
                  // The number heads its column and rides on the top row: sideways moves the
                  // column, up or down the top row, as its top circle would. People reach for the
                  // numbers first, so they must move both ways.
                  pick(i, rows - 1, e, { kind: 'column', index: i });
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
          {showing?.hand && (
            <text
              x={showing.hand.x}
              y={y(showing.hand.y)}
              dx={-knob * 0.6}
              dy={knob * 1.6}
              fontSize={knob * 2.4}
              aria-hidden="true"
            >
              {showing.hand.holding ? '✊' : '👆'}
            </text>
          )}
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
