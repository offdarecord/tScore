import { Alert, Button, Group, Text } from '@mantine/core';
import { acceptedCardTypes } from '@tscore/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, OpenEvent } from '../../../shared/ipc';
import { useWords } from '../words';
import { ErrorAlert } from '../ErrorAlert';

/**
 * An event set up on another laptop may accept a card type taught or imported there (#150). Until
 * it's imported here, its cards can't be read with the camera: say so plainly, offer to import
 * it, and point to Manual entry, where its cards are typed in as usual.
 */
export function MissingCardTypes(props: {
  readonly event: OpenEvent;
  /** Go to Manual entry; left out when already there. */
  readonly onManualEntry?: () => void;
  /** A card type was imported: the screens below should load them again. */
  readonly onImported: () => void;
}) {
  const { t } = useTranslation();
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState<AppError | null>(null);
  const [note, setNote] = useWords();
  const [version, setVersion] = useState(0);
  const ids = acceptedCardTypes(props.event.setup.event).join(',');

  useEffect(() => {
    let stop = false;
    void window.tscore.cardProfiles().then((r) => {
      if (stop || !r.ok) return;
      const here = new Set(r.value.map((k) => k.profile.id));
      setMissing(ids.split(',').filter((id) => !here.has(id)));
    });
    return () => {
      stop = true;
    };
  }, [ids, version]);

  async function importType() {
    setError(null);
    setNote(null);
    const r = await window.tscore.importCardProfile();
    if (!r.ok) return setError(r.error);
    if (!r.value) return;
    const name = r.value.profile.name;
    const still = missing.filter((id) => id !== r.value?.profile.id);
    setNote((t) =>
      still.length
        ? t('missingCardType.stillMissing', { name, ids: still.join(', ') })
        : t('missingCardType.imported', { name }),
    );
    setVersion((v) => v + 1);
    props.onImported();
  }

  if (missing.length === 0) {
    return note ? (
      <Alert
        color="green"
        role="status"
        mb="md"
        withCloseButton
        closeButtonLabel={t('errorAlert.close')}
        onClose={() => setNote(null)}
      >
        {note}
      </Alert>
    ) : null;
  }
  return (
    <Alert
      color="orange"
      variant="light"
      title={t('missingCardType.title', { count: missing.length })}
      mb="md"
    >
      <Text size="sm">
        {t('missingCardType.body', { count: missing.length, ids: missing.join(', ') })}
      </Text>
      {note && (
        <Text size="sm" mt="xs" role="status">
          {note}
        </Text>
      )}
      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
      <Group mt="sm" gap="sm">
        <Button onClick={() => void importType()}>{t('missingCardType.import')}</Button>
        {props.onManualEntry && (
          <Button variant="default" onClick={props.onManualEntry}>
            {t('missingCardType.manual')}
          </Button>
        )}
      </Group>
    </Alert>
  );
}
