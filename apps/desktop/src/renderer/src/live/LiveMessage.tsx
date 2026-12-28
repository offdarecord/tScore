import { Button, Group, Kbd, Popover, Stack, Text, TextInput } from '@mantine/core';
import { LIVE_MESSAGE_MAX, liveMessageText } from '@tscore/core';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type { AppError } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import i18next from '../i18n';

/**
 * "Big screen message" (#567), beside Close live scores: drops down a box for a one-line message
 * at the foot of every page. Rarely needed, so it takes no room on Results until it's opened.
 * Clearing the message leaves its words in the box, so Show message puts it straight back.
 */
export function LiveMessage() {
  const [draft, setDraft] = useState('');
  const [showing, setShowing] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void window.tscore.liveMessage().then((r) => {
      if (!r.ok) return setError(r.error);
      setShowing(r.value);
      // Never over something the desk has already started typing.
      setDraft((typed) => typed || (r.value ?? ''));
    });
  }, []);

  async function change(message: string | null) {
    setBusy(true);
    const r = await window.tscore.setLiveMessage(message);
    setBusy(false);
    setError(r.ok ? null : r.error);
    if (r.ok) setShowing(r.value);
    // The button just used is now disabled, which drops the focus, and with it Esc to close.
    box.current?.focus();
  }

  const text = liveMessageText(draft);
  const canShow = text !== null && text !== showing && !busy;
  const show = (e: SyntheticEvent) => {
    e.preventDefault();
    if (canShow) void change(text);
  };

  return (
    <Popover position="bottom-start" width={560} trapFocus returnFocus shadow="md">
      <Popover.Target>
        <Button variant="default" rightSection={<span aria-hidden="true">▾</span>}>
          {i18next.t('live.messageButton')}
        </Button>
      </Popover.Target>
      <Popover.Dropdown maw="95vw">
        <form onSubmit={show}>
          <Stack gap="sm">
            <TextInput
              ref={box}
              data-autofocus
              label={i18next.t('live.message')}
              description={i18next.t('live.messageHelp', { max: LIVE_MESSAGE_MAX })}
              maxLength={LIVE_MESSAGE_MAX}
              value={draft}
              onChange={(e) => setDraft(e.currentTarget.value)}
            />
            <Group gap="sm">
              <Button
                type="submit"
                disabled={!canShow}
                rightSection={<Kbd>{i18next.t('keys.enter')}</Kbd>}
              >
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
            {error && <ErrorAlert error={error} withHelp={false} />}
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
          </Stack>
        </form>
      </Popover.Dropdown>
    </Popover>
  );
}
