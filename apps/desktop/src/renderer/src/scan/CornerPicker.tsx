import { Button, Group, Kbd, Paper, Stack, Text } from '@mantine/core';
import { CORNER_ORDER, type CardCorners, type Point } from '@tscore/vision';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  fitPicture,
  LOUPE_SIZE,
  loupeBackground,
  nudgeLast,
  placeLoupe,
  toBox,
  type Size,
} from './cornerLoupe';

/** Arrow keys move the cross this share of the picture; with Shift, a small step. */
const STEP = 0.02;
const FINE = 0.0025;

/**
 * The desk marks a card's four corners on a still camera picture (#106): top-left, top-right,
 * bottom-right, bottom-left. Click each, or move the cross with the arrow keys (Shift for small
 * steps) and press Enter or Space. Backspace takes the last corner back; Esc gives up.
 *
 * A loupe (#181) shows the picture magnified around the pointer, or the cross, so a corner can be
 * placed to the pixel; Ctrl (Cmd on a Mac) with an arrow nudges the last corner one picture pixel.
 */
export function CornerPicker({
  image,
  width,
  height,
  onPlaced,
  onDone,
  onCancel,
}: {
  /** The still picture (a data URL) and its size in pixels. */
  readonly image: string;
  readonly width: number;
  readonly height: number;
  /** Told how many corners are marked so far, so the desk can say which is next. */
  readonly onPlaced: (count: number) => void;
  readonly onDone: (corners: CardCorners) => void;
  readonly onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [points, setPoints] = useState<Point[]>([]);
  const [cross, setCross] = useState<Point>({ x: width / 2, y: height / 2 });
  const svg = useRef<SVGSVGElement>(null);
  const area = useRef<HTMLDivElement>(null);
  /** Where the loupe looks, in picture pixels; null when it's hidden. */
  const [lens, setLens] = useState<Point | null>(null);
  const [box, setBox] = useState<Size | null>(null);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.focus();
    setBox({ width: el.clientWidth, height: el.clientHeight });
  }, []);

  /** The pointer as a point on the picture, or null off it. */
  function pictureAt(e: MouseEvent<SVGSVGElement>): Point | null {
    const ctm = svg.current?.getScreenCTM();
    if (!ctm) return null;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    if (pt.x < 0 || pt.y < 0 || pt.x > width || pt.y > height) return null;
    return { x: pt.x, y: pt.y };
  }

  function place(p: Point) {
    const next = [...points, p];
    setCross(p);
    if (next.length < CORNER_ORDER.length) {
      setPoints(next);
      onPlaced(next.length);
      return;
    }
    setPoints([]);
    const [topLeft, topRight, bottomRight, bottomLeft] = next as [Point, Point, Point, Point];
    onDone({ topLeft, topRight, bottomRight, bottomLeft });
  }

  function undo() {
    if (!points.length) return;
    setPoints(points.slice(0, -1));
    onPlaced(points.length - 1);
  }

  function click(e: MouseEvent<SVGSVGElement>) {
    const p = pictureAt(e);
    if (!p) return;
    place(p);
    area.current?.focus();
  }

  function hover(e: MouseEvent<SVGSVGElement>) {
    const el = area.current;
    if (el && (el.clientWidth !== box?.width || el.clientHeight !== box.height))
      setBox({ width: el.clientWidth, height: el.clientHeight });
    setLens(pictureAt(e));
  }

  function key(e: KeyboardEvent<HTMLDivElement>) {
    const nudge = e.ctrlKey || e.metaKey;
    const step = nudge ? 1 : (e.shiftKey ? FINE : STEP) * Math.max(width, height);
    const move = (dx: number, dy: number) => {
      if (nudge && points.length) {
        // One pixel of the picture, for the corner just placed.
        const next = nudgeLast(points, dx, dy, { width, height });
        const last = next.at(-1);
        setPoints(next);
        if (last) {
          setCross(last);
          setLens(last);
        }
        return;
      }
      const c = {
        x: Math.min(width - 1, Math.max(0, cross.x + dx * step)),
        y: Math.min(height - 1, Math.max(0, cross.y + dy * step)),
      };
      setCross(c);
      setLens(c);
    };
    const actions: Record<string, () => void> = {
      ArrowLeft: () => move(-1, 0),
      ArrowRight: () => move(1, 0),
      ArrowUp: () => move(0, -1),
      ArrowDown: () => move(0, 1),
      Enter: () => place(cross),
      ' ': () => place(cross),
      Backspace: undo,
      Escape: onCancel,
    };
    const act = actions[e.key];
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    act();
  }

  const r = Math.max(width, height) / 90;
  const fit = box && fitPicture({ width, height }, box);
  let loupe: CSSProperties | null = null;
  if (lens && box && fit) {
    const place = placeLoupe(toBox(lens, fit), box);
    const bg = loupeBackground(lens, { width, height }, fit.scale, LOUPE_SIZE - 2 * RING);
    loupe = {
      left: place.left,
      top: place.top,
      backgroundImage: `url("${image}")`,
      backgroundSize: bg.size,
      backgroundPosition: bg.position,
    };
  }
  return (
    <Stack gap="xs" style={{ flex: 'none', width: 480 }}>
      <Paper
        withBorder
        radius="md"
        // eslint-disable-next-line no-restricted-syntax -- the camera's black background
        style={{ width: 480, height: 640, overflow: 'hidden', background: '#000' }}
      >
        <div
          ref={area}
          role="application"
          tabIndex={0}
          aria-label={t('scan.cornersPicture')}
          aria-describedby="corner-picker-help"
          onKeyDown={key}
          onBlur={() => setLens(null)}
          style={{ position: 'relative', width: '100%', height: '100%', outlineOffset: 2 }}
        >
          <svg
            ref={svg}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            onClick={click}
            onMouseMove={hover}
            onMouseLeave={() => setLens(null)}
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              cursor: 'crosshair',
            }}
          >
            <image href={image} x={0} y={0} width={width} height={height} />
            {points.length > 1 && (
              <polyline
                points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#40c057"
                strokeWidth={r / 3}
              />
            )}
            {points.map((p, i) => (
              <g key={i}>
                <circle
                  data-corner={i + 1}
                  cx={p.x}
                  cy={p.y}
                  r={r}
                  fill="none"
                  stroke="#40c057"
                  strokeWidth={r / 3}
                />
                <text
                  x={p.x + r * 1.4}
                  y={p.y - r * 1.4}
                  fill="#40c057"
                  fontSize={r * 2.4}
                  fontWeight={700}
                >
                  {i + 1}
                </text>
              </g>
            ))}
            <g stroke="#fab005" strokeWidth={r / 4}>
              <line x1={cross.x - r * 2} y1={cross.y} x2={cross.x + r * 2} y2={cross.y} />
              <line x1={cross.x} y1={cross.y - r * 2} x2={cross.x} y2={cross.y + r * 2} />
            </g>
          </svg>
          {loupe && (
            <div aria-hidden="true" data-testid="corner-loupe" style={{ ...LOUPE, ...loupe }}>
              <div style={{ ...HAIR, left: 0, right: 0, top: '50%', height: 1, marginTop: -0.5 }} />
              <div
                style={{ ...HAIR, top: 0, bottom: 0, left: '50%', width: 1, marginLeft: -0.5 }}
              />
            </div>
          )}
        </div>
      </Paper>
      <Text id="corner-picker-help" size="sm">
        {t('scan.cornersHelp')}
      </Text>
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          onClick={undo}
          disabled={points.length === 0}
          rightSection={<Kbd>{t('keys.backspace')}</Kbd>}
        >
          {t('scan.undoCorner')}
        </Button>
        <Button
          size="xs"
          variant="subtle"
          color="gray"
          onClick={onCancel}
          rightSection={<Kbd>{t('keys.esc')}</Kbd>}
        >
          {t('scan.cancelCorners')}
        </Button>
      </Group>
    </Stack>
  );
}

/** The loupe's ring, in screen pixels; the picture is centred inside it. */
const RING = 3;

/** The loupe: a circle over the picture that never takes a click. Its ring shows on any theme. */
const LOUPE: CSSProperties = {
  position: 'absolute',
  width: LOUPE_SIZE,
  height: LOUPE_SIZE,
  borderRadius: '50%',
  overflow: 'hidden',
  pointerEvents: 'none',
  backgroundColor: '#000',
  backgroundRepeat: 'no-repeat',
  imageRendering: 'pixelated',
  border: `${RING}px solid var(--mantine-color-body)`,
  boxShadow: '0 0 0 1px var(--mantine-color-default-border), 0 4px 12px rgba(0, 0, 0, 0.5)',
  boxSizing: 'border-box',
};

/** The loupe's crosshair: the same yellow as the cross, edged dark so it shows on white card. */
const HAIR: CSSProperties = {
  position: 'absolute',
  background: '#fab005',
  boxShadow: '0 0 0 0.5px rgba(0, 0, 0, 0.7)',
};
