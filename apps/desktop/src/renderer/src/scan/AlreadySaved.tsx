import { Button, Group, Kbd, Modal, Paper, Stack, Text } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardDesk, CardRow } from '../../../shared/ipc';
import { changedSections, clearScores, readingScores } from './savedAgain';
import type { Shown } from './ReadingBox';

/** Amber: attention, not an error. Dark text on the light tint, light text on the dark one. */
export const AMBER_BORDER =
  'light-dark(var(--mantine-color-yellow-8), var(--mantine-color-yellow-5))';
export const AMBER_TINT = 'light-dark(var(--mantine-color-yellow-0), rgba(250, 176, 5, 0.12))';
const CHANGED = 'var(--ts-error-fg)';

/** A warning triangle, drawn so it needs no icon set. */
export function WarningIcon({ size = 28 }: { readonly size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M12 2 1 21h22L12 2z" fill="var(--mantine-color-yellow-5)" stroke="#5c3c00" />
      <path d="M12 9v5" stroke="#000" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="17.5" r="1.3" fill="#000" />
    </svg>
  );
}

/** One row of score boxes; the sections in `changed` drawn heavier and red. */
function Scores({
  label,
  scores,
  changed,
}: {
  label: string;
  scores: readonly (number | null)[];
  changed: ReadonlySet<number>;
}) {
  return (
    <Group gap={6} wrap="wrap" aria-label={label} role="group">
      <Text w={110} fw={600}>
        {label}
      </Text>
      {scores.map((s, i) => {
        const diff = changed.has(i + 1);
        return (
          <Text
            key={i}
            span
            fz={24}
            fw={diff ? 800 : 600}
            px={7}
            style={{
              borderRadius: 6,
              border: diff
                ? `3px solid ${CHANGED}`
                : '2px solid var(--mantine-color-default-border)',
              color: diff ? CHANGED : undefined,
            }}
          >
            {s ?? '?'}
          </Text>
        );
      })}
    </Group>
  );
}

/**
 * The reading box for a card that's already saved (#235): amber, with a warning icon and an
 * "Already saved" heading, and whether this reading matches. When it doesn't, both are shown
 * with the differing sections marked, and the saved scores can be replaced, after a
 * confirmation, as an amendment. Enter never replaces: only the button does.
 */
export function AlreadySaved({
  shown,
  saved,
  name,
  desk,
  onReplace,
  onReadAgain,
  onManualEntry,
  lapChoice,
  lapToChoose = false,
}: {
  shown: Shown;
  saved: CardRow;
  /** The rider's name. */
  name: string;
  desk: CardDesk;
  onReplace: (scores: number[]) => void;
  onReadAgain: () => void;
  onManualEntry?: () => void;
  /** The lap, for the desk to change when it didn't come from the QR code (#408). */
  lapChoice?: ReactNode;
  /** The lap is still a guess: nothing is replaced until the desk chooses it. */
  lapToChoose?: boolean;
}) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const { id } = shown;
  const sections =
    desk.riders.find((r) => r.number === id.number)?.rides[id.day]?.sections ?? saved.scores.length;
  const reading = readingScores(shown.card, sections);
  const changed = changedSections(saved.scores, reading);
  const replaceWith = clearScores(reading);
  const multiDay = desk.days.length > 1;
  const heading = multiDay
    ? t('scan.alreadySavedDay', { number: id.number, day: id.day, lap: id.lap })
    : t('scan.alreadySaved', { number: id.number, lap: id.lap });
  const changedList = changed.join(', ');
  return (
    <Paper
      radius="md"
      p="md"
      component="section"
      aria-label={heading}
      bg={AMBER_TINT}
      style={{ border: `3px solid ${AMBER_BORDER}` }}
    >
      <Group gap="sm" wrap="nowrap" align="center">
        <WarningIcon />
        <Text fz="xl" fw={800} lh={1.2}>
          {heading}
        </Text>
      </Group>
      <Text fz="lg" mt={4}>
        {name}
      </Text>
      {lapChoice}
      {changed.length === 0 ? (
        <Text fz="lg" fw={600} mt="sm">
          {t('scan.alreadyMatches')}
        </Text>
      ) : (
        <Stack gap="xs" mt="sm">
          <Scores label={t('scan.savedScores')} scores={saved.scores} changed={new Set(changed)} />
          <Scores label={t('scan.thisReading')} scores={reading} changed={new Set(changed)} />
          <Text>{t('scan.sectionsDiffer', { count: changed.length, sections: changedList })}</Text>
          {!replaceWith && <Text>{t('scan.cantReplaceUnclear')}</Text>}
        </Stack>
      )}
      <Group mt="md" gap="sm">
        {changed.length > 0 && replaceWith && !lapToChoose && (
          <Button variant="default" onClick={() => setAsking(true)}>
            {t('scan.replace')}
          </Button>
        )}
        <Button variant="default" onClick={onReadAgain} rightSection={<Kbd>{t('keys.esc')}</Kbd>}>
          {t('scan.readAgain')}
        </Button>
        {onManualEntry && (
          <Button variant="subtle" onClick={onManualEntry}>
            {t('scan.openManual')}
          </Button>
        )}
      </Group>
      <Modal
        opened={asking}
        onClose={() => setAsking(false)}
        title={t('scan.replaceTitle')}
        closeButtonProps={{ 'aria-label': t('errorAlert.close') }}
      >
        <Stack gap="md">
          <Text>
            {multiDay
              ? t('scan.replaceBodyDay', {
                  number: id.number,
                  day: id.day,
                  lap: id.lap,
                  count: changed.length,
                  sections: changedList,
                })
              : t('scan.replaceBody', {
                  number: id.number,
                  lap: id.lap,
                  count: changed.length,
                  sections: changedList,
                })}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAsking(false)}>
              {t('scan.keepSaved')}
            </Button>
            <Button
              onClick={() => {
                setAsking(false);
                if (replaceWith) onReplace(replaceWith);
              }}
            >
              {t('scan.replaceConfirm')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  );
}
