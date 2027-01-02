import { Alert, Anchor, Button, Group, Progress, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UpdateState, UpdateStatus } from '../../shared/ipc';
import { dateLocaleNow } from './i18n';

const LATEST_RELEASE = 'https://github.com/offdarecord/tScore/releases/latest';

/** The website's sign-up box: tScore only links to it, and never asks for an address itself. */
const SIGN_UP = 'https://offdarecord.github.io/tScore/#updates';

/** About's link to emails about bigger releases, opened in the person's own web browser. */
export function UpdatesByEmail() {
  const { t } = useTranslation();
  return (
    <Stack gap={2}>
      <Anchor size="sm" href={SIGN_UP} target="_blank">
        {t('updates.byEmail')}
      </Anchor>
      <Text size="xs" c="dimmed">
        {t('updates.byEmailHelp')}
      </Text>
    </Stack>
  );
}

/** The update status, kept current as the main process reports changes. */
function useUpdateStatus() {
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  useEffect(() => {
    void window.tscore.updateStatus().then(setStatus);
    return window.tscore.onUpdateStatus(setStatus);
  }, []);
  return [status, setStatus] as const;
}

/**
 * Restart and update (#250): closes tScore, installs the ready version and opens tScore again.
 * Only shown when no event is open; tScore never restarts without it being pressed.
 */
function RestartButton({
  size,
  short = false,
}: {
  readonly size: 'sm' | 'xs';
  /** About's narrow column says just "Restart"; Home has room for "Restart and update". */
  readonly short?: boolean;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size={size}
      style={{ flexShrink: 0 }}
      loading={busy}
      onClick={() => {
        setBusy(true);
        void window.tscore.restartToUpdate().then((ok) => {
          if (!ok) setBusy(false);
        });
      }}
    >
      {t(short ? 'updates.restartShort' : 'updates.restart')}
    </Button>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(dateLocaleNow(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** "tScore is now version…" was closed: it stays closed until the next start. */
let installedClosed = false;

/**
 * Home's quiet note while an update downloads, once it's ready, and on the first start after
 * one installed. Home only shows with no event open, so this never shows during an event.
 */
export function UpdateNotice({ version }: { readonly version: string | undefined }) {
  const { t } = useTranslation();
  const [status] = useUpdateStatus();
  const [closed, setClosed] = useState(installedClosed);
  const state = status?.state;
  if (state?.kind === 'downloading') {
    return (
      <Alert
        color="gray"
        role="status"
        title={t('updates.downloading', { version: state.version })}
      >
        <Progress
          value={state.percent}
          aria-label={t('updates.progress', { percent: state.percent })}
        />
      </Alert>
    );
  }
  if (state?.kind === 'ready') {
    return (
      <Alert color="gray" role="status">
        <Group justify="space-between" gap="sm">
          <Text size="sm">{t('updates.ready', { version: state.version })}</Text>
          {status?.canRestart && <RestartButton size="sm" />}
        </Group>
      </Alert>
    );
  }
  if (status?.updatedFrom && version && !closed) {
    return (
      <Alert
        color="gray"
        role="status"
        py="xs"
        withCloseButton
        closeButtonLabel={t('errorAlert.close')}
        onClose={() => {
          installedClosed = true;
          setClosed(true);
        }}
      >
        {t('updates.installed', { version })}{' '}
        <Anchor size="sm" href={SIGN_UP} target="_blank">
          {t('updates.byEmail')}
        </Anchor>
      </Alert>
    );
  }
  return null;
}

const ANSWERS = {
  checking: 'updates.checking',
  latest: 'updates.latest',
  offline: 'updates.offline',
  eventOpen: 'updates.eventOpen',
} as const satisfies Partial<Record<UpdateState['kind'], string>>;

/** About's part: when tScore last checked, Check for updates, and how that went. */
export function UpdateAbout() {
  const { t } = useTranslation();
  const [status, setStatus] = useUpdateStatus();
  if (!status) return null;
  const { state } = status;

  if (state.kind === 'off') return <Text size="sm">{t('updates.off')}</Text>;
  if (state.kind === 'byHand') {
    return (
      <Text size="sm">
        {t('updates.byHand')}{' '}
        <Anchor href={LATEST_RELEASE} target="_blank">
          {t('updates.latestRelease')}
        </Anchor>
      </Text>
    );
  }

  const answer =
    state.kind === 'downloading'
      ? t('updates.downloadingPercent', { version: state.version, percent: state.percent })
      : state.kind === 'ready'
        ? t('updates.readyShort', { version: state.version })
        : state.kind === 'idle'
          ? null
          : t(ANSWERS[state.kind]);

  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
      <Stack gap={2}>
        <Text size="sm" role="status">
          {answer}
        </Text>
        {state.kind === 'ready' && !status.canRestart && (
          <Text size="xs" c="dimmed">
            {t('updates.closeEventToRestart')}
          </Text>
        )}
        <Text size="xs" c="dimmed">
          {status.lastChecked
            ? t('updates.lastChecked', { when: when(status.lastChecked) })
            : t('updates.neverChecked')}
        </Text>
      </Stack>
      {state.kind === 'ready' && status.canRestart ? (
        <RestartButton size="sm" short />
      ) : (
        <Button
          variant="default"
          size="sm"
          style={{ flexShrink: 0 }}
          loading={state.kind === 'checking'}
          onClick={() => void window.tscore.checkForUpdates().then(setStatus)}
        >
          {t('updates.check')}
        </Button>
      )}
    </Group>
  );
}
