import { Alert, Button, Group, Text } from '@mantine/core';
import { readByCamera, type CardProfile } from '@tscore/core';
import { useTranslation } from 'react-i18next';

/**
 * A card type the camera can't find on its own: the desk looks for cards by their black column,
 * or their outline and print (#130), so a type set up another way (e.g. its corners marked when
 * it was taught) is never tried, and its cards are read as another type (#204).
 */
export function cantFindItself(profile: Pick<CardProfile, 'locator'>): boolean {
  return profile.locator !== 'black-column' && profile.locator !== 'card-edges';
}

/**
 * A card type the scan desk never reads with the camera: one marked with a pen (ADR 0019), kept
 * from an earlier version for its events, or one it can't find by itself.
 */
export function notReadByCamera(profile: Pick<CardProfile, 'locator' | 'marking_style'>): boolean {
  return !readByCamera(profile) || cantFindItself(profile);
}

/**
 * Says so beside the card type. One the camera can't find is offered the one-photo setup (#186)
 * to make it again; one marked with a pen can't be made again, as tScore reads punched cards only.
 */
export function NotSelfFinding({
  profile,
  onSetUp,
}: {
  profile: Pick<CardProfile, 'name' | 'locator' | 'marking_style'>;
  onSetUp?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const pen = !readByCamera(profile);
  const name = profile.name;
  return (
    <Alert color="orange" p="xs" mt={4}>
      <Group gap="sm" justify="space-between" wrap="wrap">
        <Text size="sm">{t(pen ? 'cardTypes.penMarked' : 'cardTypes.cantFindItself')}</Text>
        {onSetUp && !pen && (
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
