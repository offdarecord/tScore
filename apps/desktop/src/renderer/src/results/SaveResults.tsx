import { Alert, Box, Button, Checkbox, Group, Kbd, List, Modal, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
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
import { formatPercent } from '../format';
import { ProgressButton } from '../ProgressButton';

/** The last part of a folder's path, for the preview's top line. */
const lastPart = (folder: string) => folder.split(/[\\/]/).filter(Boolean).pop() ?? folder;

/**
 * Save results… (#551): every way of sharing the results, saved into one folder in one go.
 * Enter saves all; "Choose what to save" ticks fewer, and the choice is kept for the event.
 * Save all turns into a bar showing how far it has got, then into Open folder; Cancel is Stop
 * meanwhile, which keeps what's written.
 */
export function SaveResults(props: {
  /** Junior surnames as an initial, as the desk chose for saved results. */
  readonly juniorInitials: boolean;
  readonly onClose: () => void;
  /** Closed after saving (all, or part-way): Results keeps the line with Open folder. */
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
  // What the last save did, until something is changed for another.
  const [done, setDone] = useState<SaveResultsDone | null>(null);
  // Kept when a choice changes after a save, for the line on Results.
  const [last, setLast] = useState<SaveResultsDone | null>(null);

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
    else if (r.value) {
      setFolder(r.value);
      setDone(null);
    }
  }

  async function save() {
    if (!folder || items.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setProgress(null);
    setDone(null);
    const r = await window.tscore.saveResults({
      folder,
      items,
      juniorInitials: props.juniorInitials,
    });
    setSaving(false);
    if (!r.ok) return setError(r.error);
    setDone(r.value);
    setLast(r.value);
  }

  async function openFolder() {
    setError(null);
    const r = await window.tscore.openResultsFolder();
    if (!r.ok) setError(r.error);
  }

  function close() {
    // Closing mid-save would leave the save running unseen: Stop first.
    if (saving) return;
    if (last) props.onSaved(last);
    props.onClose();
  }

  function choose(next: readonly SaveResultsItem[]) {
    setItems([...next]);
    setDone(null);
  }

  // Kept in tScore's own order, so the files are written in the order the preview shows.
  const tick = (item: SaveResultsItem, on: boolean) =>
    choose(SAVE_RESULTS_ITEMS.filter((i) => (i === item ? on : chosen.has(i))));

  const files = (item: SaveResultsItem) => plan?.files[item] ?? 0;
  const toSave = items.reduce((n, i) => n + files(i), 0);
  const percent = progress && progress.of > 0 ? (progress.done / progress.of) * 100 : 0;
  const saved = done !== null && !done.stopped;
  const line = (item: SaveResultsItem) =>
    t(`saveResults.item.${item}`, { count: files(item) }) as string;

  return (
    <Modal
      opened
      onClose={close}
      title={t('saveResults.title')}
      size="lg"
      closeButtonProps={{ 'aria-label': t('saveResults.close'), disabled: saving }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void (saved ? openFolder() : save());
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
                      onClick={() => choose(SAVE_RESULTS_ITEMS)}
                    >
                      {t('saveResults.tickAll')}
                    </Button>
                  )}
                </Stack>
              )}
            </div>
          )}

          {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}

          {plan && (
            <SaveLine
              saving={saving}
              progress={progress}
              done={done}
              toSave={toSave}
              provisional={plan.provisional}
            />
          )}

          <Group gap="md" wrap="nowrap">
            {saving ? (
              <Button variant="default" onClick={() => void window.tscore.stopSavingResults()}>
                {t('saveResults.stop')}
              </Button>
            ) : (
              <Button variant="default" onClick={close} rightSection={<Kbd>{t('keys.esc')}</Kbd>}>
                {done ? t('saveResults.close') : t('saveResults.cancel')}
              </Button>
            )}
            <ProgressButton
              progress={saving ? percent : null}
              progressLabel={t('saveResults.progressLabel')}
              disabled={!plan || !folder || items.length === 0}
            >
              {saved
                ? t('saveResults.openFolder')
                : all
                  ? t('saveResults.saveAll')
                  : t('saveResults.saveChosen')}
            </ProgressButton>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** Two lines tall whatever it says, so the buttons under it stay put. */
const LINE_HEIGHT = 56;

/**
 * Above the buttons, in one spot: before saving, that results are provisional, or how many files;
 * then how far the save has got; then what it did. The provisional note keeps its room, so the
 * buttons never move.
 */
function SaveLine(props: {
  readonly saving: boolean;
  readonly progress: SaveResultsProgress | null;
  readonly done: SaveResultsDone | null;
  readonly toSave: number;
  readonly provisional: boolean;
}) {
  const { t } = useTranslation();
  const { provisional, ...line } = props;
  const before = !props.saving && !props.done;
  if (!provisional) return <SaveProgressLine {...line} />;
  return (
    <Box display="grid">
      <Alert
        color="orange"
        role="status"
        style={{ gridArea: '1 / 1', visibility: before ? 'visible' : 'hidden' }}
      >
        {t('saveResults.provisional')}
      </Alert>
      {!before && (
        <Box style={{ gridArea: '1 / 1', alignSelf: 'end' }}>
          <SaveProgressLine {...line} />
        </Box>
      )}
    </Box>
  );
}

function SaveProgressLine(props: {
  readonly saving: boolean;
  readonly progress: SaveResultsProgress | null;
  readonly done: SaveResultsDone | null;
  readonly toSave: number;
}) {
  const { t } = useTranslation();
  const { saving, progress, done } = props;
  if (done) {
    return (
      <Box
        role="status"
        mih={LINE_HEIGHT}
        px="sm"
        py={4}
        className="ts-appear"
        bg={done.stopped ? 'var(--ts-quiet-bg)' : 'var(--ts-ok-bg)'}
        c={done.stopped ? 'var(--ts-quiet-fg)' : 'var(--ts-ok-fg)'}
        bdrs="md"
        style={{ overflowWrap: 'anywhere' }}
      >
        <Text size="sm">
          {t(done.stopped ? 'saveResults.stopped' : 'saveResults.saved', savedWords(done))}
        </Text>
      </Box>
    );
  }
  if (!saving) {
    return (
      <Group mih={LINE_HEIGHT} align="flex-end">
        <Text size="sm">{t('saveResults.toSave', { count: props.toSave })}</Text>
      </Group>
    );
  }
  const left = progress?.secondsLeft ?? null;
  return (
    <Group
      mih={LINE_HEIGHT}
      justify="space-between"
      align="flex-end"
      wrap="nowrap"
      role="status"
      aria-live="polite"
    >
      <div>
        <Text size="sm">
          {progress
            ? t('saveResults.progress', {
                item: t(`saveResults.short.${progress.item}`),
                done: progress.itemDone + 1,
                of: progress.itemOf,
              })
            : t('saveResults.starting')}
        </Text>
        {left !== null && (
          <Text size="sm" c="dimmed">
            {left >= 90
              ? t('saveResults.minutesLeft', { count: Math.round(left / 60) })
              : t('saveResults.secondsLeft', { count: left })}
          </Text>
        )}
      </div>
      {progress && (
        <Text size="sm" aria-hidden>
          {formatPercent(progress.of > 0 ? progress.done / progress.of : 0)}
        </Text>
      )}
    </Group>
  );
}

/** The number of files and the folder, for "Saved 48 files to …". */
export const savedWords = (done: SaveResultsDone) => ({
  count: Object.values(done.written).reduce((a, n) => a + n, 0),
  folder: done.folder,
});
