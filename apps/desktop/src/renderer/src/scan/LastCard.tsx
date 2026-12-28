import { Button, Group, Kbd, Paper, Text } from '@mantine/core';
import { Trans, useTranslation } from 'react-i18next';
import i18next from '../i18n';
import type { Words } from '../words';
import { missedSectionScore } from '@tscore/core';
import type { CardKey, OpenEvent } from '../../../shared/ipc';
import { PROBABLE } from '../cards/CardPreview';
import { AMBER_BORDER, WarningIcon } from './AlreadySaved';
import type { DeskAction, UndoEntry, UndoOffer } from './deskUndo';
import type { ReviewAction } from './reviewUndo';
import { ReviewCountBadge, useReviewCount } from './ReviewCount';

/** Whose card it was: number, name, the day (only on a multi-day event) and the lap. */
export interface LastWho {
  readonly number: number;
  readonly name: string;
  /** Null on a one-day event. */
  readonly day: number | null;
  /** The lap, or "1–2" for a card holding two laps (#513). */
  readonly lap: number | string;
}

/** What happened to the last card dealt with at the Scan desk (#236). */
export type Last =
  | (LastWho & {
      readonly kind: 'saved';
      /** Its scores, spaced. */
      readonly scores: string;
      /** The card type it was read as, when the event accepts more than one. */
      readonly readAs: string | null;
      /** A shadow was seen on the card (#271). */
      readonly shadow?: boolean;
      /** Empty sections the desk scored as missed, 5 (#291). */
      readonly missed?: readonly number[];
      /** Sections saved from a probable reading a person confirmed (#315). */
      readonly probable?: readonly number[];
    })
  | (LastWho & {
      readonly kind: 'review';
      /** Sections a person has to check. */
      readonly count: number;
      readonly readAs: string | null;
      readonly shadow?: boolean;
    })
  /** A saved card's scores replaced from the Scan desk (#235). */
  | (LastWho & { readonly kind: 'replaced'; readonly scores: string })
  /** A card not read, sent to the Review queue with its photo to enter by hand (#207). */
  | (LastWho & { readonly kind: 'unread' })
  /** Anything else worth saying there, such as a card type now trusted. */
  | { readonly kind: 'note'; readonly words: Words };

/**
 * The line under the reading (#236): "Last card saved: **31 · Alex Marsh · Lap 1**", its scores
 * smaller underneath, and the Review queue's count. A mid-grey box with a firm border, so it
 * stands apart from the reading box and from an amber "already saved" box.
 */
export function LastCard({
  last,
  event,
  undo = null,
  oneDay = true,
  onUndo,
}: {
  /** Null when there's only Undo to show (back on the desk after another screen). */
  last: Last | null;
  event: OpenEvent;
  /** What Undo offers (#292). */
  undo?: UndoOffer;
  /** A one-day event: Undo's label doesn't name the day. */
  oneDay?: boolean;
  onUndo?: () => void;
}) {
  const { t } = useTranslation();
  // A 5 (0 in a gate trial) added for a missed section (#291): a thin amber edge until the next card.
  const missed = last?.kind === 'saved' && last.missed && last.missed.length > 0;
  return (
    <Paper
      role="log"
      aria-label={t('scan.lastCard')}
      radius="md"
      p="md"
      bg="light-dark(var(--mantine-color-gray-2), var(--mantine-color-dark-5))"
      style={{
        border: '1px solid light-dark(var(--mantine-color-gray-6), var(--mantine-color-dark-2))',
        ...(missed && { borderLeft: `6px solid ${AMBER_BORDER}` }),
      }}
    >
      {last === null ? null : last.kind === 'note' ? (
        <Text fz="lg">{last.words(t)}</Text>
      ) : (
        <>
          <Text fz="lg">
            <Trans
              i18nKey={
                last.kind === 'saved'
                  ? 'scan.lastSaved'
                  : last.kind === 'replaced'
                    ? 'scan.lastReplaced'
                    : 'scan.lastReview'
              }
              values={{ who: who(last) }}
              components={{ b: <b /> }}
            />
          </Text>
          <Text>{detail(last)}</Text>
          {last.kind === 'saved' && last.missed && last.missed.length > 0 && (
            <Group gap="xs" wrap="nowrap">
              <WarningIcon />
              <Text fw={700} c="var(--ts-missed-fg)">
                {t('scan.missedSaved', {
                  sections: last.missed.map((n) => t('scan.sectionShort', { n })).join(', '),
                  score: missedSectionScore(event.setup.scoring?.section_rule),
                })}
              </Text>
            </Group>
          )}
          {last.kind === 'saved' && last.probable && last.probable.length > 0 && (
            <Group gap="xs" wrap="nowrap">
              <WarningIcon />
              <Text fw={700} c={PROBABLE.text}>
                {t('scan.probableSaved', {
                  sections: last.probable.map((n) => t('scan.sectionShort', { n })).join(', '),
                })}
              </Text>
            </Group>
          )}
          {'shadow' in last && last.shadow && (
            <Text fw={700} c="var(--ts-missed-fg)">
              {t('scan.shadow')}
            </Text>
          )}
        </>
      )}
      {undo?.kind === 'undo' && onUndo && (
        <Button
          mt="xs"
          variant="default"
          onClick={onUndo}
          aria-keyshortcuts="Control+Z"
          rightSection={<Kbd>{t('keys.undo')}</Kbd>}
          h="auto"
          py={6}
          maw="100%"
          styles={{ label: { whiteSpace: 'normal', textAlign: 'left' } }}
        >
          {undoLabel(undo.entry, oneDay)}
        </Button>
      )}
      {undo?.kind === 'changed' && (
        <Text mt="xs">{t('scan.undoChanged', { who: undoWho(undo.entry, oneDay) })}</Text>
      )}
      <ReviewWaiting event={event} />
    </Paper>
  );
}

/** "rider 12, lap 1", with the day on an event of more than one day. No name (#292). */
function undoWho(e: CardKey & { readonly laps?: number }, oneDay: boolean): string {
  // A card holding two laps (#513): "lap 1–2".
  const lap = (e.laps ?? 1) > 1 ? `${e.lap}–${e.lap + (e.laps ?? 1) - 1}` : e.lap;
  return oneDay
    ? i18next.t('scan.undoWho', { number: e.number, lap })
    : i18next.t('scan.undoWhoDay', { number: e.number, day: e.day, lap });
}

/** "Undo: rider 12, lap 1 saved 14:32": exactly what Undo will take back. */
export function undoLabel(e: UndoEntry, oneDay: boolean): string {
  return undoWords(`scan.undo_${e.action}`, e, oneDay);
}

/**
 * An Undo button's words (the scan desk's or the Review queue's): who, and when, 24-hour as
 * Manual entry's time in.
 */
export function undoWords(
  key: `scan.undo_${DeskAction}` | `review.undo_${ReviewAction}`,
  e: CardKey & { readonly at: number },
  oneDay: boolean,
): string {
  const at = new Date(e.at);
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  return i18next.t(key, { who: undoWho(e, oneDay), time });
}

/** "31 · Alex Marsh · Lap 1", with the day on a multi-day event. */
function who(w: LastWho): string {
  const values = { number: w.number, name: w.name, lap: w.lap, day: w.day ?? 1 };
  if (!w.name) {
    return w.day === null
      ? i18next.t('scan.whoNoName', values)
      : i18next.t('scan.whoNoNameDay', values);
  }
  return w.day === null ? i18next.t('scan.who', values) : i18next.t('scan.whoDay', values);
}

/** The second line: the scores saved, or why it went to the Review queue. */
function detail(last: Exclude<Last, { kind: 'note' }>): string {
  const readAs =
    'readAs' in last && last.readAs ? ` ${i18next.t('scan.readAs', { name: last.readAs })}` : '';
  if (last.kind === 'replaced') return last.scores;
  if (last.kind === 'saved') return `${last.scores}${readAs}`;
  if (last.kind === 'review') return `${i18next.t('scan.toCheck', { count: last.count })}${readAs}`;
  return i18next.t('scan.unreadSent');
}

/** How many cards wait in the Review queue, beside the last card's message (#201). */
function ReviewWaiting({ event }: { event: OpenEvent }) {
  const { t } = useTranslation();
  const count = useReviewCount(event);
  if (count <= 0) return null;
  return (
    <Group gap="xs" mt="xs">
      <ReviewCountBadge count={count} />
      <Text>{t('scan.reviewWaiting', { count })}</Text>
    </Group>
  );
}
