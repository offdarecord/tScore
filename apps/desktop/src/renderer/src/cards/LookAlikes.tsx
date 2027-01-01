import { Alert, Button, Group, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { listOf } from '../format';

/** A card type among look-alikes, by name. */
export interface LookAlike {
  readonly id: string;
  readonly name: string;
}

/**
 * Card types ticked for the event that the camera could take for each other (#658): why their
 * cards never save by themselves, and the fix. On Event setup, one press keeps the type the
 * observers use and unticks the others; on the Scan desk, a button goes to Event setup.
 */
export function LookAlikes(
  props: { types: readonly LookAlike[] } & (
    { onKeepOnly: (id: string) => void } | { onEventSetup: (() => void) | undefined }
  ),
) {
  const { t } = useTranslation();
  const names = listOf(props.types.map((x) => x.name));
  return (
    <Alert color="orange" title={t('lookAlikes.title', { names })}>
      <Text size="sm">{t('lookAlikes.why')}</Text>
      <Text size="sm" mt={4}>
        {t('onKeepOnly' in props ? 'lookAlikes.fixHere' : 'lookAlikes.fixInSetup')}
      </Text>
      <Group gap="sm" mt="sm">
        {'onKeepOnly' in props
          ? props.types.map((x) => (
              <Button key={x.id} size="xs" variant="default" onClick={() => props.onKeepOnly(x.id)}>
                {t('lookAlikes.keepOnly', { name: x.name })}
              </Button>
            ))
          : props.onEventSetup && (
              <Button size="xs" variant="default" onClick={props.onEventSetup}>
                {t('lookAlikes.goToSetup')}
              </Button>
            )}
      </Group>
    </Alert>
  );
}
