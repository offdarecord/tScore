import { Button, Group, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import i18next from '../i18n';
import type { LiveWindowState } from '../../../shared/ipc';
import { LiveMessage } from './LiveMessage';

/** Results' "Show live scores": opens or closes the big-screen window. */
export function LiveScreenButton() {
  const [state, setState] = useState<LiveWindowState | null>(null);

  useEffect(() => {
    void window.tscore.liveWindowState().then(setState);
    // The big screen can also be closed with its window's ✕; keep the button in step.
    const timer = setInterval(() => void window.tscore.liveWindowState().then(setState), 2_000);
    return () => clearInterval(timer);
  }, []);

  if (!state) return null;
  return (
    <div>
      <Group gap="sm">
        <Button
          variant="default"
          onClick={() =>
            void (
              state.open ? window.tscore.closeLiveScores() : window.tscore.showLiveScores()
            ).then(setState)
          }
        >
          {state.open ? i18next.t('live.close') : i18next.t('live.show')}
        </Button>
        {state.open && <LiveMessage />}
      </Group>
      {state.open && (
        <Text size="sm" c="dimmed" role="status" mt={4} maw={360}>
          {state.secondScreen ? i18next.t('live.secondScreen') : i18next.t('live.noSecond')}
        </Text>
      )}
    </div>
  );
}
