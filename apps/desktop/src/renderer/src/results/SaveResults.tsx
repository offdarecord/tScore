import {
  Alert,
  Box,
  Button,
  Checkbox,
  Group,
  Kbd,
  List,
  Modal,
  Progress,
  Stack,
  Text,
} from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  SAVE_RESULTS_GROUPS,
  SAVE_RESULTS_ITEMS,
  type AppError,
  type SaveResultsDone,
  type SaveResultsItem,
  type SaveResultsPlan,
  type SaveResultsProgress,
} from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';

/** The last part of a folder's path, for the preview's top line. */
const lastPart = (folder: string) => folder.split(/[\\/]/).filter(Boolean).pop() ?? folder;

/**
 * Save results… (#551): every way of sharing the results, saved into one folder in one go.
 * Enter saves all; "Choose what to save" ticks fewer, and the choice is kept for the event.
 * While it saves, a bar shows how far it has got and Stop keeps what's written.
 */
export function SaveResults(props: {
  /** Junior surnames as an initial, as the desk chose for saved results. */
  readonly juniorInitials: boolean;
  readonly onClose: () => void;
  /** Saved (or stopped part-way): the Results screen shows the line with Open folder. */
  readonly onSaved: (done: SaveResultsDone) => void;
}) {
  const { t } = useTranslation();
  const [plan, setPlan] = useState<SaveResultsPlan | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [items, setItems] = useState<SaveResultsItem[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [progress, setProgress] = useState<SaveResultsProgress | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  // Enter saves all: the button takes focus once there's a plan (it's disabled until then).
  const saveButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (plan) saveButton.current?.focus();
  }, [plan]);

  useEffect(() => {
    let current = true;
    void window.tscore.saveResultsPlan(props.juniorInitials).then((r) => {
      if (!current) return;
      if (!r.ok) return setError(r.error);
      setPlan(r.value);
      setFolder(r.value.folder);
      setItems([...r.value.items]);
      // A narrower choice kept from last time opens with its ticks showing.
      setChoosing(r.value.items.length < SAVE_RESULTS_ITEMS.length);
    });
    return () => {
      current = false;
    };
  }, [props.juniorInitials]);

  useEffect(() => window.tscore.onSaveResultsProgress(setProgress), []);

  const all = items.length === SAVE_RESULTS_ITEMS.length;
  const chosen = new Set(items);

  async function change() {
    const r = await window.tscore.chooseResultsFolder();
    if (!r.ok) setError(r.error);
    else if (r.value) setFolder(r.value);
  }

  async function save() {
    if (!folder || items.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setProgress(null);
    const r = await window.tscore.saveResults({
      folder,
      items,
      juniorInitials: props.juniorInitials,
    });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    props.onSaved(r.value);
    props.onClose();
  }

  function tick(item: SaveResultsItem, on: boolean) {
    // Kept in tScore's own order, so the files are written in the order the preview shows.
    setItems(SAVE_RESULTS_ITEMS.filter((i) => (i === item ? on : chosen.has(i))));
  }

  const files = (item: SaveResultsItem) => plan?.files[item] ?? 0;
  const line = (item: SaveResultsItem) =>
    t(`saveResults.item.${item}`, { count: files(item) }) as string;

  return (
    <Modal
      opened
      // Closing mid-save would leave the save running unseen: Stop first.
      onClose={() => !saving && props.onClose()}
      title={t('saveResults.title')}
      size="lg"
      closeButtonProps={{ 'aria-label': t('saveResults.close'), disabled: saving }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Stack gap="md">
          <Text>{t('saveResults.intro')}</Text>
          {folder && (
            <Group justify="space-between" wrap="nowrap" align="flex-start" gap="sm">
              <Box miw={0}>
                <Text fw={600}>{t('saveResults.folder')}</Text>
                <Text c="dimmed" style={{ overflowWrap: 'anywhere' }}>
                  {folder}
                </Text>
              </Box>
              <Button variant="default" flex="none" onClick={() => void change()} disabled={saving}>
                {t('saveResults.change')}
              </Button>
            </Group>
          )}

          {plan && (
            <Box component="section" aria-label={t('saveResults.preview')}>
              <Text fw={600}>{folder ? lastPart(folder) : ''}</Text>
              <List listStyleType="none" withPadding spacing={2}>
                {SAVE_RESULTS_GROUPS.flatMap((g) => g.items)
                  .filter((i) => chosen.has(i))
                  .map((i) => (
                    <List.Item key={i}>{line(i)}</List.Item>
                  ))}
              </List>
              {items.length === 0 && (
                <Text c="dimmed" pl="lg">
                  {t('saveResults.noneChosen')}
                </Text>
              )}
            </Box>
          )}

          {plan && (
            <div>
              <Button
                variant="subtle"
                size="sm"
                onClick={() => setChoosing((c) => !c)}
                aria-expanded={choosing}
                rightSection={choosing ? '▴' : '▾'}
              >
                {choosing ? t('saveResults.chooseHide') : t('saveResults.choose')}
              </Button>
              {choosing && (
                <Stack gap="xs" mt="xs" role="group" aria-label={t('saveResults.choose')}>
                  {SAVE_RESULTS_GROUPS.map((g) => (
                    <Stack key={g.id} gap="xs">
                      <Text fw={600} size="sm">
                        {t(`saveResults.group.${g.id}`)}
                      </Text>
                      {g.items.map((i) => (
                        <Checkbox
                          key={i}
                          label={line(i)}
                          checked={chosen.has(i)}
                          disabled={saving}
                          onChange={(e) => tick(i, e.currentTarget.checked)}
                        />
                      ))}
                    </Stack>
                  ))}
                  {!all && (
                    <Button
                      variant="subtle"
                      size="xs"
                      w="fit-content"
                      onClick={() => setItems([...SAVE_RESULTS_ITEMS])}
                    >
                      {t('saveResults.tickAll')}
                    </Button>
                  )}
                </Stack>
              )}
            </div>
          )}

          {plan?.provisional && (
            <Alert color="orange" role="status">
              {t('saveResults.provisional')}
            </Alert>
          )}

          {saving && (
            <Stack gap={4} role="status" aria-live="polite">
              <Progress
                value={progress && progress.of > 0 ? (progress.done / progress.of) * 100 : 0}
                aria-label={t('saveResults.progressLabel')}
                animated
              />
              <Group justify="space-between" gap="sm">
                <Text size="sm">
                  {progress
                    ? t('saveResults.progress', {
                        item: t(`saveResults.short.${progress.item}`),
                        done: progress.itemDone + 1,
                        of: progress.itemOf,
                      })
                    : t('saveResults.starting')}
                </Text>
                {progress?.secondsLeft != null && (
                  <Text size="sm" c="dimmed">
                    {progress.secondsLeft >= 90
                      ? t('saveResults.minutesLeft', {
                          count: Math.round(progress.secondsLeft / 60),
                        })
                      : t('saveResults.secondsLeft', { count: progress.secondsLeft })}
                  </Text>
                )}
              </Group>
            </Stack>
          )}

          {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}

          <Group justify="flex-end" gap="sm">
            {saving ? (
              <Button
                variant="default"
                color="red"
                onClick={() => void window.tscore.stopSavingResults()}
              >
                {t('saveResults.stop')}
              </Button>
            ) : (
              <Button variant="default" onClick={props.onClose} rightSection={<Kbd>Esc</Kbd>}>
                {t('saveResults.cancel')}
              </Button>
            )}
            <Button
              type="submit"
              ref={saveButton}
              loading={saving}
              disabled={!plan || !folder || items.length === 0}
              rightSection={<Kbd>Enter</Kbd>}
              data-autofocus
            >
              {all ? t('saveResults.saveAll') : t('saveResults.saveChosen')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
