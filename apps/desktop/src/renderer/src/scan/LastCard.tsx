import { Alert, Group, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { OpenEvent } from '../../../shared/ipc';
import { ReviewCountBadge, useReviewCount } from './ReviewCount';

/** The line under the reading: what happened to the last card, and the Review queue's count. */
export function LastCard({ last, event }: { last: string; event: OpenEvent }) {
  const { t } = useTranslation();
  return (
    <Alert color="gray" role="log" aria-label={t('scan.lastCard')}>
      <Text fz="lg" fw={700}>
        {last}
      </Text>
      <ReviewWaiting event={event} />
    </Alert>
  );
}

/** How many cards wait in the Review queue, beside the last card's message (#201). */
function ReviewWaiting({ event }: { event: OpenEvent }) {
  const { t } = useTranslation();
  const count = useReviewCount(event);
  if (count <= 0) return null;
  return (
    <Group gap="xs" mt="xs">
      <ReviewCountBadge count={count} />
      <Text>{t('scan.reviewWaiting', { count })}</Text>
    </Group>
  );
}
