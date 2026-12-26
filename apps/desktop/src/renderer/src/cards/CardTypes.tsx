import {
  Alert,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
  VisuallyHidden,
} from '@mantine/core';
import { isRetiredCardType } from '@tscore/core';
import { useEffect, useState } from 'react';
import type { AppError, CardProfileInfo } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import i18next from '../i18n';
import { useWords } from '../words';
import { notReadByCamera, NotSelfFinding } from './NotSelfFinding';
import { RenameCardDialog } from './RenameCardDialog';
import { ShareCardDialog } from './ShareCardDialog';
import { taughtFromPhotos } from './teachLogic';
import { BackButton } from '../BackButton';

/**
 * Card types (issue #108): the scorecards this laptop can read. Built-in ones come with tScore;
 * a club's own card type is set up here (from a photo, or taught), or imported from a
 * `.tscore-card` file, and shared with the maintainers so a later release builds it in. Setting
 * one up comes before importing (#154): a club is far more likely to set up its own card.
 */
export function CardTypes({
  onBack,
  onPhoto,
}: {
  onBack: () => void;
  /** Add a card type from one photo of a blank card (#186). */
  onPhoto: () => void;
}) {
  const [list, setList] = useState<CardProfileInfo[] | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [done, setDone] = useWords();
  const [sharing, setSharing] = useState<CardProfileInfo | null>(null);
  const [renaming, setRenaming] = useState<CardProfileInfo | null>(null);

  async function refresh() {
    const r = await window.tscore.cardProfiles();
    if (r.ok) setList(r.value);
    else setError(r.error);
  }

  useEffect(() => {
    void window.tscore.cardProfiles().then((r) => (r.ok ? setList(r.value) : setError(r.error)));
  }, []);

  async function importFile() {
    setError(null);
    setDone(null);
    const r = await window.tscore.importCardProfile();
    if (!r.ok) return setError(r.error);
    if (!r.value) return;
    const key = r.value.replaced ? 'cardTypes.updated' : 'cardTypes.importedName';
    const { name } = r.value.profile;
    setDone((t) => t(key, { name }));
    await refresh();
  }

  const builtIn = list?.filter((c) => c.builtIn && !isRetiredCardType(c.profile.id)) ?? [];
  const imported = list?.filter((c) => !c.builtIn) ?? [];

  return (
    <Stack gap="lg" maw={900}>
      <div>
        <BackButton onBack={onBack} />
        <Title order={2}>{i18next.t('cardTypes.title')}</Title>
        <Text c="dimmed">{i18next.t('cardTypes.intro')}</Text>
      </div>
      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
      {done && (
        <Alert
          color="green"
          role="status"
          withCloseButton
          closeButtonLabel={i18next.t('errorAlert.close')}
          onClose={() => setDone(null)}
        >
          {done}
        </Alert>
      )}

      <section aria-labelledby="card-types-built-in">
        <Title order={3} size="h4" id="card-types-built-in" mb="sm">
          {i18next.t('cardTypes.builtIn')}
        </Title>
        <CardTable cards={builtIn} onSetUp={onPhoto} />
        <Text size="sm" c="dimmed" mt="xs" id="card-types-reading-help">
          {i18next.t('cardTypes.readingHelp')}
        </Text>
      </section>

      <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="card-types-photo">
        <Group justify="space-between" mb="sm">
          <Title order={3} size="h4" id="card-types-photo">
            {i18next.t('cardTypes.photoTitle')}
          </Title>
          <Button onClick={onPhoto}>{i18next.t('cardTypes.photo')}</Button>
        </Group>
        <Text size="sm" c="dimmed">
          {i18next.t('cardTypes.photoIntro')}
        </Text>
      </Paper>

      <Paper
        withBorder
        radius="md"
        p="lg"
        component="section"
        aria-labelledby="card-types-imported"
      >
        <Group justify="space-between" mb="sm">
          <Title order={3} size="h4" id="card-types-imported">
            {i18next.t('cardTypes.imported')}
          </Title>
          <Button onClick={() => void importFile()}>{i18next.t('cardTypes.import')}</Button>
        </Group>
        <Text size="sm" c="dimmed" mb="sm">
          {i18next.t('cardTypes.importedIntro')}
        </Text>
        {list && imported.length === 0 ? (
          <Text>{i18next.t('cardTypes.noneImported')}</Text>
        ) : (
          <CardTable
            cards={imported}
            onShare={setSharing}
            onRename={setRenaming}
            onSetUp={onPhoto}
          />
        )}
      </Paper>

      {sharing && <ShareCardDialog card={sharing} opened onClose={() => setSharing(null)} />}
      {renaming && list && (
        <RenameCardDialog
          card={renaming}
          known={list}
          onClose={() => setRenaming(null)}
          onRenamed={(name) => {
            setRenaming(null);
            setError(null);
            setDone((t) => t('cardTypes.renamed', { name }));
            void refresh();
          }}
        />
      )}
    </Stack>
  );
}

function CardTable(props: {
  cards: readonly CardProfileInfo[];
  onShare?: (card: CardProfileInfo) => void;
  /** Rename a card type added on this laptop (#153). */
  onRename?: (card: CardProfileInfo) => void;
  /** Set a card type up again from one photo, when the camera can't find it by itself (#204). */
  onSetUp: () => void;
}) {
  if (props.cards.length === 0) return null;
  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{i18next.t('cardTypes.name')}</Table.Th>
          <Table.Th>{i18next.t('cardTypes.sections')}</Table.Th>
          <Table.Th>{i18next.t('cardTypes.from')}</Table.Th>
          {props.onShare && (
            <Table.Th>
              <VisuallyHidden>{i18next.t('cardTypes.actions')}</VisuallyHidden>
            </Table.Th>
          )}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {props.cards.map(({ profile, builtIn }) => (
          <Table.Tr key={profile.id}>
            <Table.Td>
              {profile.name}
              {notReadByCamera(profile) && (
                <NotSelfFinding profile={profile} onSetUp={props.onSetUp} />
              )}
              {taughtFromPhotos(profile) && (
                <Text size="sm" c="dimmed">
                  {i18next.t('cardTypes.fromPhotos')}
                </Text>
              )}
            </Table.Td>
            <Table.Td>{profile.rows}</Table.Td>
            <Table.Td>
              {[profile.credit?.club, profile.credit?.state].filter(Boolean).join(', ') || '–'}
            </Table.Td>
            {props.onShare && (
              <Table.Td>
                <Group gap="xs" wrap="nowrap">
                  {props.onRename && (
                    <Button
                      size="xs"
                      variant="default"
                      aria-label={i18next.t('cardTypes.renameNamed', { name: profile.name })}
                      onClick={() => props.onRename?.({ profile, builtIn })}
                    >
                      {i18next.t('cardTypes.rename')}
                    </Button>
                  )}
                  <Button
                    size="xs"
                    variant="default"
                    aria-label={i18next.t('cardTypes.shareNamed', { name: profile.name })}
                    onClick={() => props.onShare?.({ profile, builtIn })}
                  >
                    {i18next.t('cardTypes.share')}
                  </Button>
                </Group>
              </Table.Td>
            )}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
