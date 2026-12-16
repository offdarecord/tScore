import { Alert, Button, Group, Text } from '@mantine/core';
import type { CardProfile } from '@tscore/core';
import { useTranslation } from 'react-i18next';

/**
 * A card type the camera can't find on its own: the desk looks for cards by their black column,
 * or their outline and print (#130), so a type set up another way (e.g. its corners marked when
 * it was taught) is never tried, and its cards are read as another type (#204).
 */
export function cantFindItself(profile: Pick<CardProfile, 'locator'>): boolean {
  return profile.locator !== 'black-column' && profile.locator !== 'card-edges';
}

/** Says so beside the card type, and offers the one-photo setup (#186) to make it again. */
export function NotSelfFinding({ name, onSetUp }: { name: string; onSetUp?: () => void }) {
  const { t } = useTranslation();
  return (
    <Alert color="orange" p="xs" mt={4}>
      <Group gap="sm" justify="space-between" wrap="wrap">
        <Text size="sm">{t('cardTypes.cantFindItself')}</Text>
        {onSetUp && (
          <Button
            size="xs"
            variant="default"
            aria-label={t('cardTypes.setUpAgainNamed', { name })}
            onClick={onSetUp}
          >
            {t('cardTypes.setUpAgain')}
          </Button>
        )}
      </Group>
    </Alert>
  );
}
