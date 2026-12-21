import { Alert, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardTypesBrought } from '../../../shared/ipc';

const names = (list: readonly string[]) => list.map((n) => `“${n}”`).join(', ');

/**
 * What became of the card types an event file carried (#550), shown once when the event opens
 * from a `.tscore` file: added here, kept as this laptop had them, or not added.
 */
export function CardTypesBroughtNote({ brought }: { brought: CardTypesBrought }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(true);
  const { imported, kept, failed } = brought;
  if (!shown || imported.length + kept.length + failed.length === 0) return null;
  const trouble = kept.length > 0 || failed.length > 0;
  return (
    <Alert
      color={trouble ? 'orange' : 'green'}
      mb="lg"
      role="status"
      title={t('cardTypesBrought.title')}
      withCloseButton
      closeButtonLabel={t('cardTypesBrought.dismiss')}
      onClose={() => setShown(false)}
    >
      <Stack gap="xs">
        {imported.length > 0 && (
          <Text size="sm">{t('cardTypesBrought.imported', { names: names(imported) })}</Text>
        )}
        {kept.length > 0 && (
          <Text size="sm">{t('cardTypesBrought.kept', { names: names(kept) })}</Text>
        )}
        {failed.length > 0 && (
          <Text size="sm">{t('cardTypesBrought.failed', { names: names(failed) })}</Text>
        )}
      </Stack>
    </Alert>
  );
}
