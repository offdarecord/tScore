import { Paper, Table, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardDesk, ScanStats } from '../../../shared/ipc';

/** A whole-number percentage, or a dash when there is nothing to count yet. */
function percent(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((100 * part) / whole)}%` : '–';
}

/** The reader's reasons, in the order they're listed (#230). */
const REASONS = ['LOW_CONF', 'MULTI_PUNCH', 'NO_PUNCH', 'EDGE_DAMAGED'] as const;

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
