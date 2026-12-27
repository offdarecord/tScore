import { Paper, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { CardDesk } from '../../../shared/ipc';
import type { TypedReading } from './deskCardTypes';

/**
 * A card whose punches read but whose label didn't: its scores, so the desk sees the card itself
 * is fine and only the rider is missing. The rider box is straight below it.
 */
export function WhoseCard({ reading, desk }: { reading: TypedReading; desk: CardDesk | null }) {
  const { t } = useTranslation();
  // The rider, so their class's sections, aren't known yet: the most any rider rides.
  const sections = Math.max(
    0,
    ...(desk?.riders ?? []).flatMap((r) => Object.values(r.rides).map((ride) => ride.sections)),
  );
  const scores = reading.card.rows
    .slice(0, sections || undefined)
    .map((r) => (r.flag || r.value === null ? '?' : r.value))
    .join(' ');
  return (
    <Paper withBorder radius="md" p="md" component="section" aria-label={t('scan.whoseCard')}>
      <Text fz="xl" fw={800}>
        {t('scan.whoseCard')}
      </Text>
      <Text fz={28} fw={800} data-testid="whose-card-scores">
        {scores}
      </Text>
    </Paper>
  );
}
