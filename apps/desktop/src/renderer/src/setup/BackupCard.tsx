import {
  Alert,
  Button,
  Checkbox,
  Group,
  List,
  Paper,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { AppError, BackupFolder, BackupStatus, OpenEvent, Outcome } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { serviceName } from '../manage/MoveEvents';
import { dateLocaleNow } from '../i18n';

/** The backups folder inside the event folder, shown in the tooltip (same separator as the path). */
const join = (folder: string, name: string) =>
  `${folder}${folder.startsWith('/') ? '/' : '\\'}${name}`;

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocaleNow(), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/**
 * "Open folder" beside a place on the card (#167). The main process only opens tScore's own
 * event folder and the event's backup places, and says if the folder has gone.
 */
function OpenFolder({
  path,
  what,
  open,
}: {
  path: string;
  what: string;
  open: () => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const [gone, setGone] = useState(false);
  return (
    <>
      <Tooltip label={path} openDelay={400}>
        <Button
          size="compact-sm"
          variant="default"
          aria-label={t('backup.openFolderOf', { what })}
          onClick={() => void open().then((ok) => setGone(!ok))}
        >
          {t('backup.openFolder')}
        </Button>
      </Tooltip>
      {gone && (
        <Text size="sm" c="red" role="alert" w="100%">
          {t('backup.folderGone', { path })}
        </Text>
      )}
    </>
  );
}

/**
 * Event setup's "Saving and backup": where the event is saved, its automatic backups, and an
 * optional second place for a copy of every backup (a USB stick or another drive).
 */
export function BackupCard({ event }: { event: OpenEvent }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [moved, setMoved] = useState<string | null>(null);

  useEffect(() => {
    void window.tscore.backupStatus().then((r) => {
      if (r.ok) setStatus(r.value);
      else setError(r.error);
    });
  }, [event]);

  async function saveForMove() {
    setError(null);
    setNote(null);
    setMoved(null);
    const r = await window.tscore.saveForMove();
    if (!r.ok) setError(r.error);
    else if (r.value) {
      const mb = (r.value.bytes / 1_000_000).toFixed(1);
      setMoved(t('backup.moved', { file: r.value.file, mb }));
    }
  }

  const openBackups = (which: BackupFolder) => window.tscore.openBackupFolder(which);

  async function run(call: Promise<Outcome<BackupStatus | null>>, done: string) {
    setError(null);
    setNote(null);
    setMoved(null);
    const r = await call;
    if (!r.ok) setError(r.error);
    else if (r.value) {
      setStatus(r.value);
      setNote(done || null);
    }
  }

  if (!status) return error ? <ErrorAlert error={error} /> : null;
  const missing = status.secondPlace !== undefined && status.secondPlaceAvailable === false;

  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="backup-heading">
      <Stack gap="md">
        <Title order={2} size="h3" id="backup-heading">
          {t('backup.title')}
        </Title>
        <div>
          <Text fw={600}>{t('backup.savedIn')}</Text>
          <Group gap="xs" wrap="wrap">
            <Text style={{ wordBreak: 'break-all', userSelect: 'text' }}>{status.folder}</Text>
            <OpenFolder
              path={status.folder}
              what={t('backup.whatEvent')}
              open={() => window.tscore.showEventFolder(status.folder)}
            />
          </Group>
          <Text size="sm" c="dimmed">
            {t('backup.savedAsYouGo')}
          </Text>
        </div>
        <div>
          <Text fw={600}>{t('backup.auto')}</Text>
          <Text>
            {t('backup.autoHelp', {
              count: status.backups,
              last: status.lastAt ? t('backup.lastMade', { time: clock(status.lastAt) }) : '',
            })}
          </Text>
          {status.backups > 0 && (
            <Group gap="xs" mt={4}>
              <OpenFolder
                path={join(status.folder, 'backups')}
                what={t('backup.auto')}
                open={() => openBackups('backups')}
              />
            </Group>
          )}
        </div>
        <div>
          <Text fw={600}>{t('backup.second')}</Text>
          <Text>
            {status.secondPlace
              ? t('backup.secondTo', { place: status.secondPlace })
              : t('backup.secondNone')}
          </Text>
          {status.secondPlace && !missing && (
            <Group gap="xs" mt={4}>
              <OpenFolder
                path={status.secondPlace}
                what={t('backup.second')}
                open={() => openBackups('second')}
              />
            </Group>
          )}
        </div>
        {status.documentsCopy && (
          <div>
            <Text fw={600}>
              {t('backup.documents', {
                service: status.documentsCopySyncedBy
                  ? serviceName(status.documentsCopySyncedBy)
                  : '',
              })}
            </Text>
            <Text style={{ wordBreak: 'break-word' }}>
              {t('backup.documentsTo', {
                place: status.documentsCopy,
                service: status.documentsCopySyncedBy
                  ? serviceName(status.documentsCopySyncedBy)
                  : '',
              })}
            </Text>
            <Checkbox
              mt="xs"
              label={t('backup.photos')}
              description={t('backup.photosHelp')}
              checked={status.documentsCopyPhotos === true}
              onChange={(e) => void run(window.tscore.setBackupPhotos(e.currentTarget.checked), '')}
            />
            <Group gap="xs" mt={4}>
              <OpenFolder
                path={status.documentsCopy}
                what={t('backup.documentsFolder')}
                open={() => openBackups('documents')}
              />
            </Group>
          </div>
        )}
        {missing && (
          <Alert color="red" role="alert">
            {t('backup.secondMissing', { place: status.secondPlace })}
          </Alert>
        )}
        {status.problem && !missing && (
          <Alert color="red" role="alert">
            {status.problem}
          </Alert>
        )}
        {error && <ErrorAlert error={error} />}
        {note && (
          <Text size="sm" role="status">
            {note}
          </Text>
        )}
        <Group gap="sm">
          <Button
            variant="default"
            onClick={() => void run(window.tscore.backupNow(), t('backup.made'))}
          >
            {t('backup.backUpNow')}
          </Button>
          <Button
            variant="default"
            onClick={() => void run(window.tscore.chooseBackupPlace(), t('backup.secondSet'))}
          >
            {status.secondPlace ? t('backup.changeSecond') : t('backup.chooseSecond')}
          </Button>
          {status.secondPlace && (
            <Button
              variant="subtle"
              color="gray"
              onClick={() => void run(window.tscore.clearBackupPlace(), t('backup.noSecondDone'))}
            >
              {t('backup.noSecond')}
            </Button>
          )}
        </Group>
        <div>
          <Title order={3} size="h5" id="share-heading">
            {t('backup.move')}
          </Title>
          <Text>{t('backup.moveHelp')}</Text>
          <List size="sm" mt={4} spacing={2}>
            <List.Item>
              <Trans i18nKey="backup.moveHelpMove" components={{ strong: <strong /> }} />
            </List.Item>
            <List.Item>
              <Trans i18nKey="backup.moveHelpShare" components={{ strong: <strong /> }} />
            </List.Item>
          </List>
          <Text size="sm" c="dimmed" mt={4}>
            {t('backup.moveHelpPrivate')}
          </Text>
        </div>
        {moved && (
          <Text size="sm" role="status" style={{ wordBreak: 'break-all' }}>
            {moved}
          </Text>
        )}
        <Group gap="sm">
          <Button variant="default" onClick={() => void saveForMove()}>
            {t('backup.saveForMove')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
