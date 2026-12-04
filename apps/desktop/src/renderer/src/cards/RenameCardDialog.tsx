import { Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { CARD_TYPE_NAME_MAX, cardTypeNameProblem } from '@tscore/core';
import { useState } from 'react';
import type { AppError, CardProfileInfo } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import i18next from '../i18n';

/**
 * Rename a card type taught or imported on this laptop (#153). Only its name changes: its id,
 * how it's read and every event that uses it stay as they are.
 */
export function RenameCardDialog(props: {
  card: CardProfileInfo;
  /** Every card type on this laptop: a new name must differ from all the others. */
  known: readonly CardProfileInfo[];
  onClose: () => void;
  onRenamed: (name: string) => void;
}) {
  const { profile } = props.card;
  const [name, setName] = useState(profile.name);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const problem = cardTypeNameProblem(name, props.known, profile.id);

  async function save() {
    setTried(true);
    if (problem) return;
    if (name.trim() === profile.name) return props.onClose();
    setSaving(true);
    setError(null);
    const r = await window.tscore.renameCardType(profile.id, name.trim());
    setSaving(false);
    if (!r.ok) return setError(r.error);
    props.onRenamed(r.value.name);
  }

  return (
    <Modal
      opened
      onClose={props.onClose}
      closeButtonProps={{ 'aria-label': i18next.t('renameCard.cancel') }}
      title={i18next.t('renameCard.title', { name: profile.name })}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Stack gap="md">
          <Text size="sm">{i18next.t('renameCard.intro')}</Text>
          <TextInput
            label={i18next.t('renameCard.name')}
            value={name}
            maxLength={CARD_TYPE_NAME_MAX}
            data-autofocus
            onChange={(e) => setName(e.currentTarget.value)}
            error={tried && problem ? i18next.t(`renameCard.problem.${problem}`) : undefined}
          />
          {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
          <Group justify="flex-end">
            <Button variant="default" onClick={props.onClose}>
              {i18next.t('renameCard.cancel')}
            </Button>
            <Button type="submit" loading={saving}>
              {i18next.t('renameCard.save')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
