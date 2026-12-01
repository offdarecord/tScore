import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, MovedEventsInfo, MoveOffer, SyncService } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import i18next from '../i18n';

const SERVICE_WORDS = {
  onedrive: 'places.onedrive',
  dropbox: 'places.dropbox',
  googleDrive: 'places.googleDrive',
  icloud: 'places.icloud',
} as const satisfies Record<SyncService, string>;

/** "OneDrive", "iCloud Drive"…: a sync service's name. */
export const serviceName = (service: SyncService): string => i18next.t(SERVICE_WORDS[service]);

/** "3 events", or "3 events and the series". */
function whatMoves(offer: Pick<MoveOffer, 'events' | 'series'>): string {
  const events = i18next.t('moveEvents.what', { count: offer.events });
  return offer.series > 0 ? i18next.t('moveEvents.whatSeries', { events }) : events;
}

/**
 * Manage events' reminder (#168): events are still in a synced Documents folder, even after the
 * desk said "Not now" at start-up. Opens the same dialog.
 */
export function MoveEventsReminder({ offer, onMoved }: { offer: MoveOffer; onMoved: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const service = serviceName(offer.syncedBy);
  return (
    <Alert color="orange" title={t('moveEvents.manageTitle', { what: whatMoves(offer), service })}>
      <Stack gap="sm">
        <Text size="sm" style={{ wordBreak: 'break-word' }}>
          {t('moveEvents.manageBody', { service, to: offer.to })}
        </Text>
        <Group>
          <Button size="xs" onClick={() => setOpen(true)}>
            {t('moveEvents.move')}
          </Button>
        </Group>
      </Stack>
      {open && (
        <MoveEventsDialog
          offer={offer}
          asked={false}
          onClose={(moved) => {
            setOpen(false);
            if (moved) onMoved();
          }}
        />
      )}
    </Alert>
  );
}

/**
 * The one-time offer to move events out of a synced Documents folder (#168): asked at start-up
 * with no event open (`asked`), or from Manage events. "Not now" is remembered. Each event is
 * copied and checked before its old copy goes; if anything fails, nothing is moved.
 */
export function MoveEventsDialog(props: {
  offer: MoveOffer;
  /** Asked at start-up: closing it means "Not now". */
  asked: boolean;
  onClose: (moved: boolean) => void;
}) {
  const { offer, asked, onClose } = props;
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<MovedEventsInfo | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const service = serviceName(offer.syncedBy);

  const notNow = () => {
    if (asked) void window.tscore.moveNotNow();
    onClose(false);
  };

  async function move() {
    setBusy(true);
    setError(null);
    const r = await window.tscore.moveEvents();
    setBusy(false);
    if (r.ok) setDone(r.value);
    else setError(r.error);
  }

  const finished = done !== null || error !== null;
  return (
    <Modal
      opened
      onClose={() => (busy ? undefined : finished ? onClose(done !== null) : notNow())}
      title={t('moveEvents.title', { service })}
      size="lg"
      closeOnClickOutside={false}
      withCloseButton={!busy}
      closeButtonProps={{ 'aria-label': t('app.close') }}
    >
      <Stack gap="md">
        {!finished && (
          <>
            <Text style={{ wordBreak: 'break-word' }}>
              {t('moveEvents.body', { service, to: offer.to })}
            </Text>
            <Text size="sm" c="dimmed">
              {t('moveEvents.how', { what: whatMoves(offer) })}
            </Text>
            {busy && (
              <Text size="sm" role="status">
                {t('moveEvents.moving')}
              </Text>
            )}
            <Group justify="flex-end">
              <Button variant="default" onClick={notNow} disabled={busy}>
                {t('moveEvents.notNow')}
              </Button>
              <Button loading={busy} onClick={() => void move()}>
                {t('moveEvents.move')}
              </Button>
            </Group>
          </>
        )}
        {done && (
          <>
            <Alert color="green" role="status">
              <Text size="sm" style={{ wordBreak: 'break-word' }}>
                {t('moveEvents.done', { what: whatMoves(done), to: done.to })}
              </Text>
            </Alert>
            {done.leftBehind.length > 0 && (
              <Alert color="yellow">
                <Text size="sm" style={{ wordBreak: 'break-word' }}>
                  {t('moveEvents.leftBehind', { folders: done.leftBehind.join('; ') })}
                </Text>
              </Alert>
            )}
          </>
        )}
        {error && <ErrorAlert error={error} title={t('moveEvents.failed')} withHelp={false} />}
        {finished && (
          <Group justify="flex-end">
            <Button onClick={() => onClose(done !== null)}>{t('moveEvents.finish')}</Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
}
