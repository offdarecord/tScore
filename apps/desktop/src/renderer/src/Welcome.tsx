import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { Trans, useTranslation } from 'react-i18next';
import { useHelp } from './help/Help';
import { HELP_TOPICS } from './help/topics';

/**
 * The first-run welcome (#156): tScore is new, so rehearse at home with the Test trial kit before
 * a real event. Shown once per laptop; closing it any way (Skip, Esc, ×) is for good.
 */
export function Welcome({ opened, onClosed }: { opened: boolean; onClosed: () => void }) {
  const { t } = useTranslation();
  const help = useHelp();
  const close = () => {
    void window.tscore.closeWelcome();
    onClosed();
  };
  return (
    <Modal
      opened={opened}
      onClose={close}
      title={t('welcome.title')}
      closeButtonProps={{ 'aria-label': t('app.close') }}
      size="lg"
    >
      <Stack gap="md">
        <Text>
          <Trans i18nKey="welcome.body" components={{ strong: <strong /> }} />
        </Text>
        <Group gap="sm">
          <Button
            data-autofocus
            onClick={() => {
              close();
              help.show(HELP_TOPICS.testTrial);
            }}
          >
            {t('welcome.start')}
          </Button>
          <Button variant="default" onClick={close}>
            {t('welcome.skip')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/**
 * On Event setup of a real event, until a test trial passed on this laptop (#156). Never blocks:
 * one click opens the Test trial guide, one turns the reminder off for good.
 */
export function TestTrialReminder({ onStop }: { onStop: () => void }) {
  const { t } = useTranslation();
  const help = useHelp();
  return (
    <Alert color="blue" mb="lg" role="note">
      <Group gap="sm" justify="space-between" wrap="wrap">
        <Text size="sm">{t('welcome.reminder')}</Text>
        <Group gap="xs">
          <Button size="xs" variant="default" onClick={() => help.show(HELP_TOPICS.testTrial)}>
            {t('welcome.openTestTrial')}
          </Button>
          <Button
            size="xs"
            variant="subtle"
            onClick={() => {
              void window.tscore.stopTestTrialReminder();
              onStop();
            }}
          >
            {t('welcome.noReminder')}
          </Button>
        </Group>
      </Group>
    </Alert>
  );
}
