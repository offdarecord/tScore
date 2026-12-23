import { Button, Group, Kbd, Paper, Stack, Text, TextInput, Title } from '@mantine/core';
import { LIVE_MESSAGE_MAX, liveMessageText } from '@tscore/core';
import { useEffect, useState, type SyntheticEvent } from 'react';
import type { AppError } from '../../../shared/ipc';
import i18next from '../i18n';
import type { LiveWindow } from './useLiveWindow';

/**
 * The desk's side of the big screen, on Results while it's open: a one-line message for the foot
 * of every page (#567), how to switch full screen, and the button that closes it. Clearing the
 * message leaves its words in the box, so Show message puts it straight back.
 */
export function LiveBox(props: {
  readonly live: LiveWindow;
  readonly onError: (error: AppError | null) => void;
}) {
  const { live, onError } = props;
  const [draft, setDraft] = useState('');
  const [showing, setShowing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void window.tscore.liveMessage().then((r) => {
      if (!r.ok) return onError(r.error);
      setShowing(r.value);
      // Never over something the desk has already started typing.
      setDraft((typed) => typed || (r.value ?? ''));
    });
  }, [onError]);

  async function change(message: string | null) {
    setBusy(true);
    const r = await window.tscore.setLiveMessage(message);
    setBusy(false);
    onError(r.ok ? null : r.error);
    if (r.ok) setShowing(r.value);
  }

  const text = liveMessageText(draft);
  const canShow = text !== null && text !== showing && !busy;
  const show = (e: SyntheticEvent) => {
    e.preventDefault();
    if (canShow) void change(text);
  };

  return (
    <Paper withBorder radius="md" p="md" component="section" aria-label={i18next.t('live.title')}>
      <form onSubmit={show}>
        <Stack gap="sm">
          <Title order={3} size="h4">
            {i18next.t('live.title')}
          </Title>
          <TextInput
            label={i18next.t('live.message')}
            description={i18next.t('live.messageHelp', { max: LIVE_MESSAGE_MAX })}
            maxLength={LIVE_MESSAGE_MAX}
            value={draft}
            onChange={(e) => setDraft(e.currentTarget.value)}
          />
          <Group justify="space-between" gap="sm">
            <Group gap="sm">
              <Button type="submit" disabled={!canShow} rightSection={<Kbd>Enter</Kbd>}>
                {i18next.t('live.showMessage')}
              </Button>
              <Button
                variant="default"
                disabled={showing === null || busy}
                onClick={() => void change(null)}
              >
                {i18next.t('live.clearMessage')}
              </Button>
            </Group>
            <Button variant="default" autoFocus={live.byDesk} onClick={live.toggle}>
              {i18next.t('live.close')}
            </Button>
          </Group>
          <div role="status">
            {showing !== null && (
              <Text
                bg="var(--ts-warn-bg)"
                c="var(--ts-warn-fg)"
                p="xs"
                style={{ overflowWrap: 'anywhere' }}
              >
                {i18next.t('live.showingNow', { message: showing })}
              </Text>
            )}
          </div>
          <Text size="sm" c="dimmed">
            {i18next.t(live.state?.secondScreen ? 'live.secondScreen' : 'live.noSecond')}
          </Text>
        </Stack>
      </form>
    </Paper>
  );
}
