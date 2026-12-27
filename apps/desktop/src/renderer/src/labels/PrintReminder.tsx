import { Button, Kbd } from '@mantine/core';
import { Fragment, useId, useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { LabelPreview } from '../../../shared/ipc';
import { isMac } from '../i18n';
import { Reminder } from '../Reminder';
import { usePlayed } from '../usePlayed';
import { PRINT_MS, PRINT_REST, printFrame, QUALITIES } from './printFrame';
import { PRINT, qrPath } from './sheetDrawing';

/**
 * "Before you print: choose best quality", shown each time card labels are saved. tScore can't
 * set the printer up itself (the labels print from Word), so this is the last chance to say it.
 * On 27 Dec 2026, 39 of 106 label QR codes didn't read, many of them printed patchily.
 */

/** The colours that stay the same in Light and Dark: ink on paper, and a printer. */
const DRAWN = { ...PRINT, fadedInk: '#3d3d3d', printer: '#343a40', slot: '#111418' } as const;

/** White specks and streaks over a patchy code, `n` modules wide: the same ones every time. */
function specks(n: number): string {
  // A small repeatable random sequence, so nothing flickers from frame to frame.
  let seed = 4;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (x: number, y: number, w: number, h: number) =>
    `M${x.toFixed(2)} ${y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}h${(-w).toFixed(2)}z`;
  const spots = Array.from({ length: Math.round(n * n * 0.55) }, () =>
    box(next() * n, next() * n, 0.2 + next() * 0.7, 0.15 + next() * 0.5),
  );
  const streaks = Array.from({ length: 9 }, () => box(0, next() * n, n, 0.28));
  return [...spots, ...streaks].join('');
}

/** A font size that keeps `text` inside `width`, whatever the language. */
const fitted = (text: string, size: number, width: number) =>
  Math.min(size, width / (Math.max(1, text.length) * 0.6));

function PrintPicture({ label, playing }: { label: LabelPreview; playing: boolean }) {
  const { t } = useTranslation();
  const clip = useId();
  const f = printFrame(usePlayed(playing, { ms: PRINT_MS, rest: PRINT_REST, times: 2 }));
  const n = label.qr.length;
  const code = useMemo(() => qrPath(label.qr), [label.qr]);
  const patchy = useMemo(() => specks(n), [n]);
  const best = f.quality === 'best';
  const [colour, words] = best
    ? ['var(--ts-ok-solid)', t('labels.remind.solid')]
    : ['var(--ts-error-solid)', t('labels.remind.patchy')];
  const setting = t(`labels.remind.${f.quality}`);
  const press = f.list > 0 && f.list < 1 ? 0.85 : 1;
  const heading = t('labels.remind.setting');
  return (
    <svg viewBox="0 0 310 350" width="100%" display="block">
      <clipPath id={clip}>
        <rect y={117} width={310} height={233} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <g transform={`translate(0 ${-20 + 206 * f.out})`} opacity={f.shown}>
          <rect x={35} width={240} height={136} rx={8} fill={DRAWN.paper} />
          <svg x={47} y={15} width={106} height={106} viewBox={`0 0 ${n} ${n}`}>
            <path d={code} fill={best ? DRAWN.ink : DRAWN.fadedInk} />
            {!best && <path d={patchy} fill={DRAWN.paper} />}
          </svg>
          <text x={168} y={62} fontSize={34} fontWeight={700} fill={DRAWN.ink}>
            {label.number}
          </text>
          <text
            x={168}
            y={88}
            fontSize={fitted(label.lapText, 17, 98)}
            fontWeight={700}
            fill={DRAWN.ink}
          >
            {label.lapText}
          </text>
          {f.scan !== null && (
            <rect
              x={43}
              y={13.5 + 106 * f.scan}
              width={114}
              height={3}
              fill="var(--ts-info-border)"
            />
          )}
          <rect
            x={42}
            y={10}
            width={116}
            height={116}
            rx={7}
            fill="none"
            stroke={colour}
            strokeWidth={4}
            opacity={f.verdict}
          />
        </g>
      </g>
      <rect x={20} y={88} width={270} height={34} rx={10} fill={DRAWN.printer} />
      <rect x={29} y={109} width={252} height={8} rx={4} fill={DRAWN.slot} />
      <g transform="translate(50 150)" opacity={f.verdict}>
        <circle r={15} fill={colour} />
        <path
          d={best ? 'M-7 0l5 5 9-10' : 'M-5-5l10 10M5-5l-10 10'}
          fill="none"
          stroke={DRAWN.paper}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x={24}
          y={6}
          fontSize={fitted(words, 17, 222)}
          fontWeight={700}
          fill={best ? 'var(--ts-ok-fg)' : 'var(--ts-error-fg)'}
        >
          {words}
        </text>
      </g>
      <g fill="var(--mantine-color-text)" fontSize={15} fontWeight={600}>
        <rect
          x={20}
          y={10}
          width={270}
          height={66}
          rx={8}
          fill="var(--mantine-color-body)"
          stroke="var(--mantine-color-default-border)"
        />
        <text x={32} y={48} fontSize={fitted(heading, 15, 106)}>
          {heading}
        </text>
        <rect
          x={142}
          y={26}
          width={134}
          height={34}
          rx={5}
          fill="none"
          stroke={
            f.list > 0
              ? 'var(--ts-info-border)'
              : best
                ? 'var(--ts-ok-fg)'
                : 'var(--ts-warn-border)'
          }
          strokeWidth={2}
        />
        <text x={154} y={48} fontSize={fitted(setting, 15, 92)} fontWeight={700}>
          {setting}
        </text>
        <path d="M254 40l5 5 5-5" fill="none" stroke="currentColor" strokeWidth={2} />
        <g opacity={f.list}>
          <rect
            x={142}
            y={64}
            width={134}
            height={92}
            rx={5}
            fill="var(--mantine-color-body)"
            stroke="var(--mantine-color-dimmed)"
          />
          <rect
            x={145}
            y={67 + 29 * f.row}
            width={128}
            height={28}
            rx={3}
            fill={f.row === 2 ? 'var(--ts-ok-solid)' : 'var(--mantine-primary-color-filled)'}
          />
          {QUALITIES.map((q, i) => (
            <text
              key={q}
              x={154}
              y={86 + 29 * i}
              fontSize={fitted(t(`labels.remind.${q}`), 15, 116)}
              {...(i === f.row && { fill: DRAWN.paper })}
            >
              {t(`labels.remind.${q}`)}
            </text>
          ))}
        </g>
      </g>
      <path
        d="M0 0v20l4.700-4.700 3.500 8 3.500-1.600-3.500-7.700h7z"
        fill={DRAWN.paper}
        stroke={DRAWN.ink}
        strokeWidth={1.7}
        strokeLinejoin="round"
        opacity={f.pointer.shown}
        transform={`translate(${240 + 10 * f.pointer.arrive - 20 * f.pointer.down} ${136 - 90 * f.pointer.arrive + 92 * f.pointer.down}) scale(${press})`}
      />
    </svg>
  );
}

const ICONS = {
  quality: (
    <path d="M12 3l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 16.800l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.8z" />
  ),
  paper: (
    <Fragment>
      <rect x={4} y={3} width={16} height={18} rx={2} />
      <path d="M12 3v18M4 9h16M4 15h16" />
    </Fragment>
  ),
  size: <path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6" />,
  check: (
    <Fragment>
      <path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z" />
      <circle cx={12} cy={12} r={3} />
    </Fragment>
  ),
} as const;

const TIPS = ['quality', 'paper', 'size', 'check'] as const;

/** What was just saved: how many labels, and the first of them to draw. */
export interface SavedLabels {
  readonly labels: number;
  readonly first: LabelPreview;
}

export function PrintReminder({
  saved,
  opened,
  onClose,
  onOpenWord,
}: {
  readonly saved: SavedLabels;
  readonly opened: boolean;
  readonly onClose: () => void;
  readonly onOpenWord: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Reminder
      opened={opened}
      onClose={onClose}
      title={t('labels.remind.title')}
      lead={t('labels.remind.lead', { count: saved.labels })}
      picture={<PrintPicture label={saved.first} playing={opened} />}
      tips={TIPS.map((tip) => ({
        icon: ICONS[tip],
        title: t(`labels.remind.${tip}`),
        text: t(`labels.remind.${tip}Help`),
      }))}
      note={
        <Trans
          i18nKey={isMac ? 'labels.remind.whereMac' : 'labels.remind.where'}
          components={{ strong: <strong /> }}
        />
      }
    >
      <Button variant="default" onClick={onClose} rightSection={<Kbd>{t('keys.esc')}</Kbd>}>
        {t('app.close')}
      </Button>
      <Button data-autofocus onClick={onOpenWord} rightSection={<Kbd>{t('keys.enter')}</Kbd>}>
        {t('labels.openWord')}
      </Button>
    </Reminder>
  );
}
