import { Alert, Button, Checkbox, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { CLASS_NOTE_MAX, type ClassNote } from '@tscore/core';
import { useState } from 'react';
import type { AppError, ClassNoteUpdate, Outcome, ResultsView } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import i18next from '../i18n';

/** Whether the class has anything to change, beyond a note nobody has written. */
const started = (note: ClassNote) => note.text !== '' || note.shortened;

/** "Add a note…", or "Change the note…" once there is one. */
export function NoteButton(props: {
  readonly note: ClassNote | undefined;
  readonly onClick: () => void;
}) {
  if (!props.note) return null;
  return (
    <Button size="xs" variant="default" onClick={props.onClick}>
      {i18next.t(started(props.note) ? 'results.noteChange' : 'results.noteAdd')}
    </Button>
  );
}

/** The class's note under its results, as it's printed, and whether it needs another look. */
export function ClassNoteShown(props: {
  readonly note: ClassNote | undefined;
  readonly locked: boolean;
}) {
  const { note, locked } = props;
  if (!note || !started(note)) return null;
  return (
    <Stack gap={6} mt="sm">
      {note.text && (
        <Text style={{ whiteSpace: 'pre-line' }}>
          <Text span fw={600}>
            {i18next.t('results.noteShown')}
          </Text>{' '}
          {note.text}
        </Text>
      )}
      {!locked && <NoteNeedsLook note={note} />}
    </Stack>
  );
}

function NoteNeedsLook({ note }: { note: ClassNote }) {
  return (
    <>
      {note.changed && (
        <Alert color="yellow" p="xs" role="status">
          {i18next.t('results.noteChanged')}
        </Alert>
      )}
      {note.shortened && !note.calledEarly && (
        <Text size="sm" c="dimmed">
          {i18next.t('results.setupMistakeHelp')}
        </Text>
      )}
    </>
  );
}

/**
 * Change a class's note on the results (#165). tScore fills it in for a class called early
 * (#164); the desk can edit it, clear it, get tScore's wording back, untick the heading marker,
 * or say the shortening was a setup mistake after all.
 */
export function ClassNoteDialog(props: {
  readonly note: ClassNote;
  readonly onChange: (view: ResultsView) => void;
  readonly onClose: () => void;
}) {
  const { note } = props;
  const [draft, setDraft] = useState(note.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  async function run(fn: () => Promise<Outcome<ResultsView>>) {
    setBusy(true);
    setError(null);
    const r = await fn();
    setBusy(false);
    if (r.ok) props.onChange(r.value);
    else setError(r.error);
    return r.ok;
  }
  const save = (change: ClassNoteUpdate) =>
    run(() => window.tscore.setClassNote(note.className, change));

  const text = draft.trim();
  // Typing tScore's own wording back is the same as "Use suggested text": it keeps itself up
  // to date again.
  const saveDraft = async () => {
    const ok = await save(
      note.suggested && text === note.suggested ? { text: null } : { text, basis: note.suggested },
    );
    if (ok) props.onClose();
  };
  const from = note.days[0]?.fromLaps;

  return (
    <Modal
      opened
      onClose={props.onClose}
      size="lg"
      title={i18next.t('results.noteTitle', { class: note.className })}
      closeButtonProps={{ 'aria-label': i18next.t('results.close') }}
    >
      <Stack gap="md">
        <Textarea
          data-autofocus
          label={i18next.t('results.noteLabel')}
          description={i18next.t('results.noteHelp')}
          autosize
          minRows={2}
          maxRows={6}
          maxLength={CLASS_NOTE_MAX}
          value={draft}
          onChange={(e) => setDraft(e.currentTarget.value)}
        />
        <NoteNeedsLook note={note} />
        {note.calledEarly && from !== undefined && (
          <Checkbox
            label={i18next.t('results.noteMarker', { from })}
            checked={note.marker}
            disabled={busy}
            onChange={(e) => void save({ marker: e.currentTarget.checked })}
          />
        )}
        {error && <ErrorAlert error={error} withHelp={false} />}
        <Group gap="sm">
          <Button loading={busy} disabled={text === note.text} onClick={() => void saveDraft()}>
            {i18next.t('results.noteSave')}
          </Button>
          {note.suggested && (note.edited || draft !== note.text) && (
            <Button
              variant="default"
              disabled={busy}
              onClick={() => void save({ text: null }).then(() => setDraft(note.suggested ?? ''))}
            >
              {i18next.t('results.noteUseSuggested')}
            </Button>
          )}
          {note.shortened && (
            <Button
              variant="subtle"
              disabled={busy}
              onClick={() =>
                void run(() => window.tscore.setCalledEarly(note.className, !note.calledEarly))
              }
            >
              {note.calledEarly
                ? i18next.t('results.notShortened')
                : i18next.t('results.markCalledEarly')}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
