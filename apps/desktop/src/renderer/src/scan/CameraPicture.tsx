import { qrMatrix } from '@tscore/core';
import { useTranslation } from 'react-i18next';
import { PRINT, qrPath } from '../labels/sheetDrawing';
import { ReminderVerdict } from '../ReminderVerdict';
import { usePlayed } from '../usePlayed';
import { CAMERA_MS, CAMERA_REST, cameraFrame } from './cameraFrame';

/**
 * The scan desk reminder's moving picture: a document camera like the two tested ones, its
 * buttons close up, and the small sun pressed until a card reads. Drawn here, not a video, so it
 * stays sharp and stops for reduced motion.
 */

/** The colours of the real things drawn, the same in Light and Dark: a grey camera on black. */
const DRAWN = {
  light: '#6c7278',
  middle: '#565c62',
  dark: '#3b4046',
  black: '#17191c',
  line: '#ced4da',
  joint: '#f1f3f5',
  head: '#343a40',
  edge: '#5c636a',
  button: '#495057',
  pressed: '#1971c2',
  mark: '#adb5bd',
  sun: '#ffd43b',
  mat: '#16181b',
  hole: '#111418',
  bubble: '#777777',
} as const;

/** Where the head's buttons are in the drawing of the whole camera. */
const HEAD = { x: 205, y: 65 } as const;

/** The whole camera, with a card on the mat. It never changes, so it's drawn once. */
const WHOLE = (
  <g transform="translate(-12 0) scale(.205)" strokeLinejoin="round" strokeLinecap="round">
    <path d="M760 1330L1150 1200L1530 1300L1130 1470Z" fill={DRAWN.mat} />
    <path d="M1010 1322L1170 1262L1290 1294L1122 1364Z" fill={PRINT.paper} />
    <path d="M1064 1339L1232 1277" stroke={DRAWN.mat} strokeWidth={16} strokeLinecap="butt" />
    <path d="M1035 1319l22-8 18 5-22 8z" fill={DRAWN.mat} />
    <path
      d="M183 1270V1335C190 1375 250 1380 300 1374C380 1365 420 1395 460 1420C500 1442 560 1442 610 1432C670 1420 706 1402 708 1372V1305Z"
      fill={DRAWN.dark}
    />
    <path
      d="M183 1270C190 1200 270 1155 345 1150L525 1192C560 1213 600 1222 650 1232C700 1245 712 1270 708 1308C700 1345 640 1374 560 1374C480 1370 450 1337 400 1318C340 1297 290 1314 240 1312C205 1309 183 1297 183 1270Z"
      fill={DRAWN.middle}
    />
    <path d="M200 520L312 500L520 1195L400 1215Z" fill={DRAWN.black} />
    <path d="M297 505L503 1208" stroke={DRAWN.middle} strokeWidth={38} />
    <path d="M172 516L396 1245" stroke={DRAWN.light} strokeWidth={54} />
    <path d="M212 498L622 198" stroke={DRAWN.light} strokeWidth={84} />
    <path d="M238 528L640 236" stroke={DRAWN.middle} strokeWidth={26} />
    <path d="M640 188h36" stroke={DRAWN.dark} strokeWidth={62} />
    <path d="M650 232L712 226L885 268V318L808 336L646 296Z" fill={DRAWN.dark} />
    <path d="M660 230L720 226L885 268L812 286Z" fill={DRAWN.middle} />
    <path d="M1030 412V436Q1070 470 1140 469Q1235 467 1247 440V410Z" fill={DRAWN.black} />
    <path
      d="M806 288V360L1100 432Q1180 449 1240 426Q1256 418 1257 402L1263 356Q1200 380 1100 370Z"
      fill={DRAWN.dark}
    />
    <path
      d="M806 288L932 264L1190 322Q1263 339 1263 358Q1250 392 1170 388Q1130 386 1100 376Z"
      fill={DRAWN.light}
    />
    <g
      transform="translate(1057 319) rotate(5) scale(1 .3)"
      fill="none"
      stroke={DRAWN.line}
      strokeWidth={5}
    >
      <circle r={98} fill={DRAWN.black} fillOpacity={0.2} />
      <circle r={44} />
      <path d="M-98 0H-44M44 0H98M0-98V-44M0 44V98" />
    </g>
    <circle cx={1010} cy={302} r={9} fill={DRAWN.sun} />
    <circle cx={1108} cy={337} r={7} fill={DRAWN.sun} />
    <g fill={DRAWN.joint}>
      <circle cx={171} cy={516} r={14} />
      <circle cx={619} cy={194} r={14} />
      <circle cx={395} cy={1244} r={14} />
    </g>
  </g>
);

/** One of the four buttons round the middle one: a quarter of a ring, centred `turn` degrees round. */
const QUARTER = (() => {
  const at = (r: number, degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  };
  return `M${at(27, -39)}L${at(57, -42)}A57 57 0 0 1 ${at(57, 42)}L${at(27, 39)}A27 27 0 0 0 ${at(27, -39)}Z`;
})();

/** A sun `r` across its middle, with rays `ray` long. */
function Sun({ at, r, ray, width }: { at: number; r: number; ray: number; width: number }) {
  return (
    <g
      transform={`translate(${at} ${at})`}
      stroke={DRAWN.sun}
      strokeWidth={width}
      strokeLinecap="round"
    >
      <circle r={r} fill={DRAWN.sun} />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={`M${r + 4} 0h${ray}`} transform={`rotate(${45 * i})`} />
      ))}
    </g>
  );
}

const FLIP = <path d="M-10 6L-2-6V6zM10 6L2-6V6z" fill={DRAWN.mark} />;

/** The head from above, as on the real camera: big and small suns, picture flips, focus. */
function Buttons({ pressed }: { pressed: boolean }) {
  return (
    <>
      <path d="M0 52h26v40H0z" fill={DRAWN.button} />
      <path
        d="M22 6h210a66 66 0 0 1 0 132H22a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z"
        fill={DRAWN.head}
        stroke={DRAWN.edge}
        strokeWidth={2}
      />
      <g transform="translate(168 72)">
        {[225, 315, 135, 45].map((turn) => (
          <path
            key={turn}
            d={QUARTER}
            transform={`rotate(${turn})`}
            fill={turn === 45 && pressed ? DRAWN.pressed : DRAWN.button}
          />
        ))}
        <circle r={21} fill={DRAWN.button} />
        <path
          d="M-9-4v-5h5M9-4v-5h-5M-9 4v5h5M9 4v5h-5"
          fill="none"
          stroke={DRAWN.mark}
          strokeWidth={2}
        />
        <g transform="translate(30 -30)">{FLIP}</g>
        <g transform="translate(-30 30) rotate(90)">{FLIP}</g>
        <Sun at={-30} r={7} ray={5} width={2.8} />
        <Sun at={30} r={3.6} ray={1.8} width={2.2} />
      </g>
    </>
  );
}

const CODE = qrMatrix('TS1;E=sample;R=12;D=1;L=1');

/** The card in the camera's picture: an invented rider, and one punched hole a row. */
const CARD = {
  number: '12',
  name: 'Ellis Moor',
  qr: qrPath(CODE.map((row) => row.map((on) => (on ? '1' : '0')).join(''))),
  columns: [112, 130, 178, 196, 214],
  holes: [3, 4, 1, 3, 0, 2, 4, 1, 3, 0],
} as const;

function Card({ lap }: { lap: string }) {
  return (
    <>
      <rect x={55} y={142} width={200} height={196} rx={6} fill={DRAWN.mat} />
      <rect x={98} y={150} width={130} height={180} fill={PRINT.paper} />
      <svg x={104} y={155} width={46} height={46} viewBox={`0 0 ${CODE.length} ${CODE.length}`}>
        <path d={CARD.qr} fill={PRINT.ink} />
      </svg>
      <g fill={PRINT.ink} fontWeight={700}>
        <text x={158} y={178} fontSize={20}>
          {CARD.number}
        </text>
        <text x={184} y={178} fontSize={10}>
          {lap}
        </text>
        <text x={158} y={192} fontSize={9} fontWeight={400}>
          {CARD.name}
        </text>
      </g>
      {CARD.holes.map((hole, i) => (
        <g key={i} transform={`translate(0 ${218 + 11.4 * i})`}>
          <rect x={146} y={-4.7} width={18} height={9.6} fill={DRAWN.hole} />
          <text x={155} y={3} fontSize={8} fontWeight={700} fill={PRINT.paper} textAnchor="middle">
            {i + 1}
          </text>
          {CARD.columns.map((x, c) => (
            <circle
              key={x}
              cx={x}
              r={4}
              fill={c === hole ? DRAWN.hole : 'none'}
              stroke={DRAWN.bubble}
              strokeWidth={0.9}
            />
          ))}
        </g>
      ))}
    </>
  );
}

export function CameraPicture({ playing }: { readonly playing: boolean }) {
  const { t } = useTranslation();
  const at = usePlayed(playing, { ms: CAMERA_MS, rest: CAMERA_REST, times: 2 });
  const f = cameraFrame(at);
  const z = f.zoom;
  const scale = 1 + 2.6 * z;
  const close = 0.3 + 0.7 * z;
  const colour = f.clear ? 'var(--ts-ok-solid)' : 'var(--ts-error-solid)';
  const words = t(f.clear ? 'scan.remind.clear' : 'scan.remind.tooBright');
  return (
    <svg viewBox="0 0 310 350" width="100%" display="block">
      <g
        transform={`translate(${HEAD.x * (1 - scale) + (155 - HEAD.x) * z} ${20 * (1 - z) + HEAD.y * (1 - scale) + (82 - HEAD.y) * z}) scale(${scale})`}
        opacity={1 - Math.min(1, Math.max(0, (z - 0.45) / 0.4))}
      >
        {WHOLE}
        <circle
          cx={HEAD.x}
          cy={HEAD.y}
          r={42 + 3 * Math.sin(at * 110)}
          fill="none"
          stroke="var(--ts-info-border)"
          strokeWidth={4}
          opacity={f.ring}
        />
      </g>
      <g
        transform={`translate(${155 - 155 * close} ${82 - 72 * close}) scale(${close})`}
        opacity={Math.min(1, Math.max(0, (z - 0.4) / 0.4))}
      >
        <Buttons pressed={f.hand.press > 0.2} />
      </g>
      <g transform="translate(31 74) scale(.8)" opacity={f.picture}>
        <Card lap={t('core.labelLap', { lap: 1 })} />
        <rect x={55} y={142} width={200} height={196} rx={6} fill={PRINT.paper} opacity={f.wash} />
        <rect
          x={53}
          y={140}
          width={204}
          height={200}
          rx={8}
          fill="none"
          stroke={colour}
          strokeWidth={4}
          opacity={f.verdict}
        />
      </g>
      <ReminderVerdict
        good={f.clear}
        words={words}
        x={f.clear ? 83 : 73}
        y={170}
        shown={f.verdict}
      />
      <path
        d="M0 0c-4 0-6 3-6 6v22l-5-5c-3-3-8-2-9 1-1 2 0 4 1 5l13 17c2 3 5 5 9 5h11c7 0 12-5 13-12l2-14c1-5-2-8-6-8l-17-3V6c0-3-2-6-6-6z"
        fill={PRINT.paper}
        stroke={DRAWN.hole}
        strokeWidth={2.2}
        strokeLinejoin="round"
        opacity={f.hand.shown}
        transform={`translate(${240 - 39 * f.hand.arrive + 20 * f.hand.leave} ${190 - 65 * f.hand.arrive + 30 * f.hand.leave - 5 * f.hand.press})`}
      />
    </svg>
  );
}
