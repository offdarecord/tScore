import { Badge } from '@mantine/core';
import type { CSSProperties } from 'react';
import i18next from '../i18n';
import { isOut, lightDark, type OutStatus } from './statusLook';

export { isOut, type OutStatus } from './statusLook';

/**
 * The one shared look for DNF and DNS riders (#162), used on Riders, Progress and Still on
 * course. Colour is never the only cue: the status words stay, in the badge.
 */

const WORDS = { dnf: 'riders.dnf', dns: 'riders.dns' } as const satisfies Record<OutStatus, string>;
const SHORT = { dnf: 'course.dnfShort', dns: 'course.dnsShort' } as const satisfies Record<
  OutStatus,
  string
>;

/** The 4 px accent bar on the left edge, drawn inside so it never moves the content. */
const bar = (status: OutStatus) => `inset 4px 0 0 ${lightDark(status, 'bar')}`;

/**
 * Props for a table row: `data-rider-status` (for tests and print) and the tint, which
 * replaces the table's stripe. Nothing for a rider who is riding.
 */
export function statusRow(status: string): {
  'data-rider-status'?: OutStatus;
  style?: CSSProperties;
} {
  if (!isOut(status)) return {};
  return {
    'data-rider-status': status,
    style: { backgroundColor: lightDark(status, 'tint') },
  };
}

/** Style for the row's first cell: the accent bar (a row can't draw its own box-shadow). */
export function statusBar(status: string): CSSProperties | undefined {
  return isOut(status) ? { boxShadow: bar(status) } : undefined;
}

/** Style for a tile (Still on course): the tint, normal text and the accent bar. */
export function statusTile(status: OutStatus): CSSProperties {
  return {
    background: lightDark(status, 'tint'),
    color: 'var(--mantine-color-text)',
    boxShadow: bar(status),
  };
}

/**
 * The coloured status badge: "Did not finish", or "DNF" when `short`. Nothing when riding. With
 * `days` (a multi-day event), the days they didn't finish: "Did not finish day 1" (#416).
 */
export function StatusBadge(props: {
  status: string;
  short?: boolean;
  days?: readonly number[] | undefined;
}) {
  const { status, days } = props;
  if (!isOut(status)) return null;
  const words =
    status === 'dnf' && days?.length && !props.short
      ? i18next.t('riders.dnfOnDays', { count: days.length, days: days.join(', ') })
      : i18next.t(props.short ? SHORT[status] : WORDS[status]);
  return (
    <Badge
      variant="filled"
      radius="sm"
      tt="none"
      fw={700}
      data-status-badge={status}
      {...(props.short && { title: i18next.t(WORDS[status]) })}
      style={{
        background: lightDark(status, 'badgeBg'),
        color: lightDark(status, 'badgeFg'),
        border: `1px solid ${lightDark(status, 'bar')}`,
      }}
    >
      {words}
    </Badge>
  );
}
