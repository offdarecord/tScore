import { Alert, Button, Checkbox, Group, Modal, Stack, Text } from '@mantine/core';
import { publicErrorCode } from '@tscore/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError } from '../../shared/ipc';
import { ErrorAlert } from './ErrorAlert';

/**
 * About → Report a problem (ADR 0012): saves one file for the maintainers, made offline, with
 * the log and versions. The card setup photos (#193) and the scan desk's unread frames (#203) go
 * in only when ticked: a photo can show a rider's name. The unread frames are the open event's, so
 * with no event open the box says to open it first. tScore never sends it; the person does.
 */
export function ReportProblem(props: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [photos, setPhotos] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);
  const [noEvent, setNoEvent] = useState(false);

  const { opened } = props;
  useEffect(() => {
    if (opened) void window.tscore.currentEvent().then((event) => setNoEvent(event === null));
  }, [opened]);

  async function save() {
    setBusy(true);
    setSaved(null);
    setError(null);
    try {
      const r = await window.tscore.saveProblemReport(photos);
      if (!r.ok) setError(r.error);
      else if (r.value) setSaved(r.value);
    } catch {
      setError({
        code: publicErrorCode('APP_UNEXPECTED'),
        message: t('errors.APP_UNEXPECTED', { what: 'save a problem report' }),
      });
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setSaved(null);
    setError(null);
    setPhotos(false);
    props.onClose();
  }

  return (
    <Modal
      opened={opened}
      onClose={close}
      title={t('report.title')}
      closeButtonProps={{ 'aria-label': t('report.close') }}
    >
      <Stack gap="md">
        <Text size="sm">{t('report.intro')}</Text>
        <Checkbox
          label={t('report.photos')}
          description={t('report.photosHelp')}
          checked={photos}
          onChange={(e) => setPhotos(e.currentTarget.checked)}
        />
        {noEvent && (
          <Alert color="blue" role="note" title={t('report.noEventTitle')}>
            {t('report.noEvent')}
          </Alert>
        )}
        <Group>
          <Button onClick={() => void save()} loading={busy}>
            {t('report.save')}
          </Button>
        </Group>
        <Text size="sm" role="status" style={{ wordBreak: 'break-all' }}>
          {saved ? t('report.saved', { file: saved }) : ''}
        </Text>
        {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}
      </Stack>
    </Modal>
  );
}
