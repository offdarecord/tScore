import i18next from '../i18n';
import { Paper, Table, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScanStats } from '@tscore/core';
import type { CardDesk } from '../../../shared/ipc';

/** A whole-number percentage, or a dash when there is nothing to count yet. */
function percent(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((100 * part) / whole)}%` : '–';
}

/** The reader's reasons, in the order they're listed (#230). */
const REASONS = ['LOW_CONF', 'MULTI_PUNCH', 'NO_PUNCH', 'EDGE_DAMAGED'] as const;

/**
 * How the desk found its cards' riders (#313), as shares of the cards it recorded it for:
 * "QR code 41 (93%) · printed number 2 (5%, 1 changed) · typed 1 (2%)".
 */
export function riderFoundText(r: ScanStats['riderFound']): string {
  const whole = r.qr + r.printedNumber + r.typed;
  const parts = [
    ...(r.qr > 0
      ? [i18next.t('scan.stats.riderQr', { count: r.qr, share: percent(r.qr, whole) })]
      : []),
    ...(r.printedNumber > 0
      ? [
          i18next.t(
            r.printedChanged > 0 ? 'scan.stats.riderPrintedChanged' : 'scan.stats.riderPrinted',
            {
              count: r.printedNumber,
              share: percent(r.printedNumber, whole),
              changed: r.printedChanged,
            },
          ),
        ]
      : []),
    ...(r.typed > 0
      ? [i18next.t('scan.stats.riderTyped', { count: r.typed, share: percent(r.typed, whole) })]
      : []),
    ...(r.notRecorded > 0
      ? [i18next.t('scan.stats.riderNotRecorded', { count: r.notRecorded })]
      : []),
  ];
  return parts.length > 0 ? parts.join(' · ') : '0';
}

/**
 * How the scan desk is doing for this event (#230): counts only, no riders. Read again whenever
 * the desk's cards change (a card saved), never per frame.
 */
export function DeskStats({ desk }: { desk: CardDesk }) {
  const { t } = useTranslation();
  const [stats, setStats] = useState<ScanStats | null>(null);
  useEffect(() => {
    let stop = false;
    void window.tscore.scanStats().then((r) => {
      if (!stop && r.ok) setStats(r.value);
    });
    return () => {
      stop = true;
    };
  }, [desk]);
  if (!stats) return null;
  const reviewed = Object.values(stats.reasons).reduce((a, b) => a + b, 0);
  const other = reviewed - REASONS.reduce((a, r) => a + (stats.reasons[r] ?? 0), 0);
  const rows: [string, string][] = [
    [t('scan.stats.scanned'), String(stats.scanned)],
    [t('scan.stats.unaided'), `${stats.unaided} (${percent(stats.unaided, stats.scanned)})`],
    [
      t('scan.stats.share'),
      t('scan.stats.shareValue', {
        scan: percent(stats.scanned, stats.cards),
        manual: percent(stats.manual, stats.cards),
      }),
    ],
    [
      t('scan.stats.reasons'),
      reviewed === 0
        ? '0'
        : [
            ...REASONS.filter((r) => stats.reasons[r]).map(
              (r) => `${t(`scan.stats.reason.${r}`)} ${stats.reasons[r]}`,
            ),
            ...(other > 0 ? [`${t('scan.stats.reason.other')} ${other}`] : []),
          ].join(' · '),
    ],
    [
      t('scan.stats.changed'),
      t('scan.stats.changedValue', { changed: stats.sectionsChanged, read: stats.sectionsRead }),
    ],
    [
      t('scan.stats.probable'),
      t('scan.stats.probableValue', {
        count: stats.probable,
        changed: stats.probableChanged,
      }),
    ],
    [t('scan.stats.notRead'), String(stats.notRead)],
    [t('scan.stats.shadowed'), String(stats.shadowed)],
    [t('scan.stats.riderFound'), riderFoundText(stats.riderFound)],
  ];
  return (
    <Paper withBorder radius="md" p="sm" component="section" aria-label={t('scan.stats.title')}>
      <Text fw={700} mb={4}>
        {t('scan.stats.title')}
      </Text>
      <Table withRowBorders={false} verticalSpacing={2} horizontalSpacing="xs">
        <Table.Tbody>
          {rows.map(([name, value]) => (
            <Table.Tr key={name}>
              <Table.Th fw={400} scope="row">
                {name}
              </Table.Th>
              <Table.Td fw={700}>{value}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Paper>
  );
}
