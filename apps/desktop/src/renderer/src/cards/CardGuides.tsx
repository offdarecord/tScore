import { Button, Group, Stack } from '@mantine/core';
import type { TeachColumn, TeachGrid } from '@tscore/vision';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Pictures for Teach a card's guides (#180): the straightened blank card with the row and
 * column guides to drag into place (step 4), and a marked card straightened with a ring on each
 * mark read (step 7), so a grid that sits even half a cell off is plain to see.
 */

interface CardSize {
  readonly width_mm: number;
  readonly height_mm: number;
}

export const ROW = '#1c7ed6';
export const COLUMN = '#f08c00';
export const CELL = '#e03131';
const READ = '#2f9e44';

/** A guide that can be dragged: the bottom or top row line, or a score's column. */
type Guide = { kind: 'bottom' } | { kind: 'top' } | { kind: 'column'; index: number };

const sameGuide = (a: Guide | null, b: Guide) =>
  !!a && a.kind === b.kind && (a.kind !== 'column' || (b.kind === 'column' && a.index === b.index));

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const tenth = (x: number) => Math.round(x * 10) / 10;
/** Row guides keep hundredths, as their number boxes do, so a nudge never snaps them. */
const hundredth = (x: number) => Math.round(x * 100) / 100;

/** A larger picture: this many pixels a millimetre at most, then twice that zoomed in. */
const PX_PER_MM = 4;
/** The picture's most height on screen before it scrolls. */
const MAX_HEIGHT = 720;

/**
 * The straightened blank card with the grid drawn on it. Drag the blue row guides (bottom and
 * top) and the orange column guides into place; each is also a slider for the keyboard (arrow
 * keys move 0.1 mm, with Shift 1 mm). The numbers beside it fine-tune the same values.
 */
export function CardGuide(props: {
  url: string;
  card: CardSize;
  rows: number;
  grid: TeachGrid;
  columns: readonly TeachColumn[];
  cellMm: number;
  label: string;
  onGrid: (grid: TeachGrid) => void;
  onColumns: (columns: TeachColumn[]) => void;
}) {
  const { t } = useTranslation();
  const { card, grid, rows, columns, cellMm } = props;
  const W = card.width_mm;
  const H = card.height_mm;
  const [zoom, setZoom] = useState(1);
  // The guide being dragged, and how far the pointer was from it when picked up.
  const [dragging, setDragging] = useState<{ guide: Guide; offset: number } | null>(null);
  const [focused, setFocused] = useState<Guide | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const y = (mm: number) => H - mm;
  const line = Math.max(W, H) / 500;
  const top = grid.origin_y_mm + rows * grid.row_mm;
  const lines = Array.from({ length: rows + 1 }, (_, k) => grid.origin_y_mm + k * grid.row_mm);
  const scale = PX_PER_MM * zoom;

  // Moving a guide: the bottom keeps the row height, the top changes it, a column moves across.
  function moveTo(g: Guide, mm: number) {
    if (g.kind === 'bottom') {
      props.onGrid({ ...grid, origin_y_mm: hundredth(clamp(mm, 0, H - rows * grid.row_mm)) });
    } else if (g.kind === 'top') {
      const row = (clamp(mm, grid.origin_y_mm + rows * 0.5, H) - grid.origin_y_mm) / rows;
      props.onGrid({ ...grid, row_mm: Math.round(row * 100) / 100 });
    } else {
      props.onColumns(
        columns.map((c, i) => (i === g.index ? { ...c, x_mm: tenth(clamp(mm, 0, W)) } : c)),
      );
    }
  }

  const valueOf = (g: Guide) =>
    g.kind === 'bottom' ? grid.origin_y_mm : g.kind === 'top' ? top : (columns[g.index]?.x_mm ?? 0);

  /** Where the pointer is on the card, in millimetres (x right, y up). */
  function pointerMm(e: PointerEvent): { x: number; y: number } | null {
    const box = svg.current;
    const m = box?.getScreenCTM();
    if (!box || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: H - p.y };
  }

  const along = (g: Guide, p: { x: number; y: number }) => (g.kind === 'column' ? p.x : p.y);

  function start(g: Guide, e: PointerEvent<SVGGElement>) {
    e.preventDefault();
    e.currentTarget.focus();
    const p = pointerMm(e);
    if (!p) return;
    svg.current?.setPointerCapture(e.pointerId);
    setDragging({ guide: g, offset: along(g, p) - valueOf(g) });
  }

  function drag(e: PointerEvent) {
    if (!dragging) return;
    const p = pointerMm(e);
    if (p) moveTo(dragging.guide, along(dragging.guide, p) - dragging.offset);
  }

  function keys(g: Guide, e: KeyboardEvent) {
    const step = e.shiftKey ? 1 : 0.1;
    const more = g.kind === 'column' ? ['ArrowRight', 'ArrowUp'] : ['ArrowUp', 'ArrowRight'];
    const less = g.kind === 'column' ? ['ArrowLeft', 'ArrowDown'] : ['ArrowDown', 'ArrowLeft'];
    if (more.includes(e.key)) moveTo(g, valueOf(g) + step);
    else if (less.includes(e.key)) moveTo(g, valueOf(g) - step);
    else return;
    e.preventDefault();
  }

  /** A guide's slider attributes and handlers. */
  const slider = (g: Guide, name: string, min: number, max: number) => {
    const value = valueOf(g);
    return {
      role: 'slider',
      tabIndex: 0,
      'aria-label': name,
      'aria-valuemin': hundredth(min),
      'aria-valuemax': hundredth(max),
      'aria-valuenow': hundredth(value),
      'aria-valuetext': t('teach.guideMm', { mm: value.toFixed(g.kind === 'column' ? 1 : 2) }),
      'aria-orientation': g.kind === 'column' ? ('horizontal' as const) : ('vertical' as const),
      style: { cursor: g.kind === 'column' ? 'ew-resize' : 'ns-resize', outline: 'none' },
      onPointerDown: (e: PointerEvent<SVGGElement>) => start(g, e),
      onKeyDown: (e: KeyboardEvent) => keys(g, e),
      onFocus: () => setFocused(g),
      onBlur: () => setFocused(null),
    };
  };
  const active = (g: Guide) => sameGuide(dragging?.guide ?? null, g) || sameGuide(focused, g);
  const grab = line * 6;
  const knob = Math.max(W, H) / 70;

  const rowGuide = (g: Guide, mm: number, name: string, min: number, max: number) => (
    <g {...slider(g, name, min, max)}>
      <line x1={0} x2={W} y1={y(mm)} y2={y(mm)} stroke="transparent" strokeWidth={grab} />
      <line
        x1={0}
        x2={W}
        y1={y(mm)}
        y2={y(mm)}
        stroke={ROW}
        strokeWidth={active(g) ? line * 3 : line * 1.5}
      />
      <rect
        x={W - knob * 2.2}
        y={y(mm) - knob / 2}
        width={knob * 2}
        height={knob}
        rx={knob / 3}
        fill={ROW}
        stroke={active(g) ? '#fff' : 'none'}
        strokeWidth={line}
      />
    </g>
  );

  return (
    <Stack gap="xs" style={{ flex: 'none' }}>
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          aria-pressed={zoom === 2}
          onClick={() => setZoom(zoom === 1 ? 2 : 1)}
        >
          {t(zoom === 1 ? 'teach.zoomIn' : 'teach.zoomOut')}
        </Button>
      </Group>
      <div
        style={{
          maxHeight: MAX_HEIGHT,
          maxWidth: zoom === 1 ? 420 : 560,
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
          onPointerMove={drag}
          onPointerUp={() => setDragging(null)}
          onPointerCancel={() => setDragging(null)}
        >
          <image href={props.url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" />
          {lines.slice(1, -1).map((mm, k) => (
            <line
              key={k}
              x1={0}
              x2={W}
              y1={y(mm)}
              y2={y(mm)}
              stroke={ROW}
              strokeWidth={line}
              strokeOpacity={0.7}
            />
          ))}
          {columns.map((c, i) =>
            Array.from({ length: rows }, (_, k) => (
              <circle
                key={`${i}-${k}`}
                cx={c.x_mm}
                cy={y(grid.origin_y_mm + (k + 0.5) * grid.row_mm)}
                r={cellMm}
                fill="none"
                stroke={CELL}
                strokeWidth={line}
              />
            )),
          )}
          {rowGuide(
            { kind: 'bottom' },
            grid.origin_y_mm,
            t('teach.guideBottom'),
            0,
            H - rows * grid.row_mm,
          )}
          {rowGuide({ kind: 'top' }, top, t('teach.guideTop'), grid.origin_y_mm + rows * 0.5, H)}
          {columns.map((c, i) => {
            const g: Guide = { kind: 'column', index: i };
            return (
              <g key={i} {...slider(g, t('teach.guideColumn', { n: i + 1, score: c.score }), 0, W)}>
                <line
                  x1={c.x_mm}
                  x2={c.x_mm}
                  y1={0}
                  y2={H}
                  stroke="transparent"
                  strokeWidth={grab}
                />
                <line
                  x1={c.x_mm}
                  x2={c.x_mm}
                  y1={0}
                  y2={H}
                  stroke={COLUMN}
                  strokeWidth={active(g) ? line * 2 : line}
                  strokeOpacity={active(g) ? 0.9 : 0.55}
                />
                <circle
                  cx={c.x_mm}
                  cy={y(top) - knob * 1.6}
                  r={knob}
                  fill={COLUMN}
                  stroke={active(g) ? '#fff' : 'none'}
                  strokeWidth={line}
                />
                <text
                  x={c.x_mm}
                  y={y(top) - knob * 1.6}
                  dy="0.35em"
                  fontSize={knob * 1.3}
                  fill="#000"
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

/**
 * A blank card with the layout tScore found on it drawn over it (#186): each row's lines, a
 * circle on every score box, and each box's score above its column.
 */
export function FoundLayoutView(props: {
  url: string;
  card: CardSize;
  rows: number;
  grid: TeachGrid;
  columns: readonly TeachColumn[];
  cellMm: number;
  label: string;
}) {
  const { card, rows, grid, columns, cellMm } = props;
  const W = card.width_mm;
  const H = card.height_mm;
  const y = (mm: number) => H - mm;
  const line = Math.max(W, H) / 500;
  const top = grid.origin_y_mm + rows * grid.row_mm;
  const shown = Math.min(MAX_HEIGHT, H * PX_PER_MM);
  const knob = Math.max(W, H) / 70;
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
      {Array.from({ length: rows + 1 }, (_, k) => grid.origin_y_mm + k * grid.row_mm).map(
        (mm, k) => (
          <line
            key={k}
            x1={0}
            x2={W}
            y1={y(mm)}
            y2={y(mm)}
            stroke={ROW}
            strokeWidth={line}
            strokeOpacity={0.7}
          />
        ),
      )}
      {columns.map((c, i) => (
        <g key={i}>
          {Array.from({ length: rows }, (_, k) => (
            <circle
              key={k}
              cx={c.x_mm}
              cy={y(grid.origin_y_mm + (k + 0.5) * grid.row_mm)}
              r={cellMm}
              fill="none"
              stroke={CELL}
              strokeWidth={line * 1.5}
            />
          ))}
          <circle cx={c.x_mm} cy={y(top) - knob * 1.6} r={knob} fill={COLUMN} />
          <text
            x={c.x_mm}
            y={y(top) - knob * 1.6}
            dy="0.35em"
            fontSize={knob * 1.3}
            fill="#000"
            textAnchor="middle"
            fontWeight={700}
          >
            {c.score}
          </text>
        </g>
      ))}
    </svg>
  );
}
