import {
  Button,
  Group,
  Kbd,
  Paper,
  Progress,
  SegmentedControl,
  Stack,
  Text,
  useMantineTheme,
  VisuallyHidden,
} from '@mantine/core';
import type { CardReading, PaperLevel } from '@tscore/vision';
import { missedSectionScore } from '@tscore/core';
import { useTranslation } from 'react-i18next';
import { CardPreview, PROBABLE } from '../cards/CardPreview';
import { KeyLabel } from '../KeyLabel';
import type { CardDesk, CardPhotoView, SaveScan } from '../../../shared/ipc';
import { AlreadySaved, WarningIcon } from './AlreadySaved';
import { savedCard } from './savedAgain';
import { eitherOf } from '../format';
import type { DeskReader } from './deskCardTypes';
import {
  lapChoices,
  lapChoiceText,
  lapIsGuess,
  missedSections,
  canSendProbable,
  rowsInLapOrder,
  sectionList,
  type Identity,
  type LapOnCard,
  type Verdict,
} from './scanLogic';

/** A section the desk may score as missed (#291): amber, "you decide", not red "can't tell". */
const MISSED_RING = 'var(--ts-missed-ring)';
const MISSED_TEXT = 'var(--ts-missed-fg)';

/** A card read at the Scan desk, shown for a person to look at. */
export interface Shown {
  readonly id: Identity;
  readonly card: CardReading;
  /** The card type it was read as (#150). */
  readonly type: DeskReader;
  /** The event's other card types it could be (#658): their names. */
  readonly couldAlsoBe?: readonly string[];
  readonly verdict: Verdict;
  readonly image: Blob | null;
  /** Where the card lies in its photo, for the Review queue (#227). */
  readonly view?: CardPhotoView | null;
  /** The second look the QR code needed, for the log. */
  readonly labelLook?: SaveScan['labelLook'];
  /** How light its paper was in the picture (#595), for the log. */
  readonly paper?: PaperLevel;
  /** The rows its frames differed on, for the log. */
  readonly framesDiffer?: SaveScan['framesDiffer'];
  /** A shadow on the card's paper (#271). */
  readonly shadow?: boolean;
  /** The laps on the card and their rows (#513), when it may hold two. */
  readonly onCard?: readonly LapOnCard[];
}

/** How the reading box shows a reading (#234): the row of boxes, the card drawn, or both. */
export type ReadingView = 'row' | 'card' | 'both';

const VIEW_KEY = 'tscore.scan.readingView';

/** The view chosen on this laptop; by default both on a wide screen, the row on a narrow one. */
export function savedView(): ReadingView {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    if (v === 'row' || v === 'card' || v === 'both') return v;
  } catch {
    // Storage unavailable: the default.
  }
  return typeof window !== 'undefined' && window.innerWidth >= 1280 ? 'both' : 'row';
}

export function keepView(v: ReadingView) {
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {
    // Not remembered: fine.
  }
}

/** The rider (or pair) riding a number, as names. */
export function riderName(desk: CardDesk | null, number: number): string {
  const r = desk?.riders.find((x) => x.number === number);
  return r ? r.riders.map((p) => `${p.givenName} ${p.familyName}`).join(' & ') : '';
}

/** Whether the desk still has to choose this reading's lap: until then nothing saves it. */
export function lapToChoose(shown: Shown, desk: CardDesk | null): boolean {
  const rider = desk?.riders.find((r) => r.number === shown.id.number);
  return lapIsGuess(shown.id, rider, desk?.lapsOnCard);
}

/**
 * The lap of a card whose lap didn't come from its QR code (#408), for the desk to choose: one
 * button per lap the rider rides that day, none chosen while the lap is only a guess. Its number
 * chooses it; L steps to the next. Nothing for a QR's lap, or a rider with one lap.
 */
export function LapChoice({
  id,
  desk,
  onLap,
}: {
  id: Identity;
  desk: CardDesk | null;
  onLap?: ((lap: number) => void) | undefined;
}) {
  const { t } = useTranslation();
  const rider = desk?.riders.find((r) => r.number === id.number);
  const perCard = desk?.lapsOnCard ?? 1;
  const laps = lapChoices(rider, id.day, perCard);
  const classLaps = rider?.rides[id.day]?.laps ?? 0;
  const guess = lapIsGuess(id, rider, perCard);
  if (!onLap || id.from === 'label' || laps.length < 2) return null;
  return (
    <Group
      gap="xs"
      mt="xs"
      align="center"
      w="fit-content"
      data-testid="lap-choice"
      {...(guess && { className: 'desk-ask', p: 'xs' })}
    >
      {guess && (
        <Text fw={700} c={MISSED_TEXT} w="100%">
          {t('scan.lapNotRead')}
        </Text>
      )}
      <Text fw={600} id="scan-lap-label">
        <KeyLabel words={t('manual.lap')} keyName="L" />
      </Text>
      <SegmentedControl
        aria-labelledby="scan-lap-label"
        aria-keyshortcuts="L"
        value={guess ? '' : String(id.lap)}
        onChange={(v) => onLap(Number(v))}
        data={laps.map((l) => ({
          value: String(l),
          label: lapChoiceText(l, classLaps, perCard),
        }))}
      />
    </Group>
  );
}

/**
 * The sections of a reading this rider rides on its day, and how each is to be shown: missed
 * (the desk may score it 5, #291), probable (#315), or as read.
 */
function readingRows(shown: Shown, desk: CardDesk | null, canScoreMissed: boolean) {
  const rider = desk?.riders.find((r) => r.number === shown.id.number);
  // A card holding two laps (#513): its rows in lap order, as many laps as the reading is for.
  const laps = shown.verdict.kind === 'problem' ? 1 : (shown.verdict.laps ?? 1);
  const card = laps > 1 && shown.onCard ? rowsInLapOrder(shown.card, shown.onCard) : shown.card;
  // Only the sections this rider rides on this day (#234).
  const perLap = rider?.rides[shown.id.day]?.sections ?? 0;
  const rows = card.rows.slice(0, perLap * laps);
  // Every unread row is empty: the desk may score them as missed (#291).
  const missed = canScoreMissed ? missedSections(shown.verdict) : [];
  const isMissed = (section: number) => missed.includes(section);
  // Read as probable (#315): the likely score, in amber, for a person to check against the card.
  const probable = shown.verdict.kind === 'review' ? shown.verdict.probable : [];
  const isProbable = (section: number) => probable.includes(section);
  const scoreValues =
    desk?.cardTypes.find((c) => c.id === shown.type.profile.id)?.scoreValues ??
    desk?.scoreValues ??
    [];
  // A gate trial (ADR 0018): a missed section may be scored 0, and each row is its gates' sum.
  const gates = desk?.sectionRule === 'sum_of_gates';
  const missedScore = missedSectionScore(desk?.sectionRule);
  return {
    rider,
    rows,
    laps,
    perLap,
    missed,
    isMissed,
    probable,
    isProbable,
    scoreValues,
    gates,
    missedScore,
  };
}

/** The laps a reading is for, as words: "1", "1–2" for a card holding two (#513), "?" if a guess. */
function lapsText(shown: Shown, laps: number, guess: boolean): string {
  if (guess) return '?';
  return laps > 1 ? `${shown.id.lap}–${shown.id.lap + laps - 1}` : String(shown.id.lap);
}

/**
 * The reading drawn as the card, to hold against the card or its picture. `fitHeight` makes it
 * exactly that tall, every section in view, to stand beside the camera's picture.
 */
export function ReadingCard({
  shown,
  desk,
  canScoreMissed,
  fitHeight,
}: {
  shown: Shown;
  desk: CardDesk | null;
  canScoreMissed: boolean;
  fitHeight?: string;
}) {
  const { t } = useTranslation();
  const {
    rider,
    rows,
    laps,
    missed,
    isMissed,
    probable,
    isProbable,
    scoreValues,
    gates,
    missedScore,
  } = readingRows(shown, desk, canScoreMissed);
  return (
    <CardPreview
      rows={rows.length}
      sections={rows.length}
      tokens={rows.map((r) =>
        isMissed(r.section)
          ? `${missedScore}?`
          : isProbable(r.section)
            ? String(r.value)
            : r.flag || r.value === null
              ? '?'
              : String(r.value),
      )}
      scores={rows.map((r) => (isProbable(r.section) ? r.value : r.flag ? null : r.value))}
      {...(missed.length > 0 && { undecided: rows.map((r) => isMissed(r.section)) })}
      {...(probable.length > 0 && { probable: rows.map((r) => isProbable(r.section)) })}
      scoreValues={scoreValues}
      {...(gates && { gateHoles: rows.map((r) => r.punched) })}
      active={false}
      total={
        rows.every((r) => (!r.flag || isProbable(r.section)) && r.value !== null)
          ? rows.reduce((sum, r) => sum + (r.value ?? 0), 0)
          : null
      }
      label={{
        number: String(shown.id.number),
        name: riderName(desk, shown.id.number),
        detail: rider
          ? t('manual.previewDetail', {
              class: rider.classes[0] ?? '',
              lap: lapsText(shown, laps, lapToChoose(shown, desk)),
              laps: rider.rides[shown.id.day]?.laps ?? 0,
            })
          : '',
      }}
      {...(fitHeight !== undefined && { fitHeight })}
    />
  );
}

/**
 * The reading box: the card just read, who it's for, its score per section, and (when a person
 * needs to look) the buttons to save it or read it again.
 */
export function ReadingBox({
  shown,
  desk,
  manyTypes,
  onSave,
  onScoreMissed,
  onSendToReview,
  onReadAgain,
  onReplace,
  onManualEntry,
  onLap,
  countdown,
  view,
  onView,
  cardBeside,
}: {
  shown: Shown;
  desk: CardDesk | null;
  /** The event accepts more than one card type: say which this card was read as. */
  manyTypes: boolean;
  onSave: () => void;
  /** Save the card with these empty sections scored as missed, 5 (#291). */
  onScoreMissed?: (sections: number[]) => void;
  /** Send a probable reading to the Review queue undecided, to check there (R). */
  onSendToReview?: () => void;
  onReadAgain: () => void;
  /** Replace the saved card's scores with this reading's (#235). */
  onReplace: (scores: number[]) => void;
  /** Open the card on Manual entry. */
  onManualEntry?: () => void;
  /** Change the lap of a card whose lap didn't come from its QR code (#408). */
  onLap?: (lap: number) => void;
  /** A clear card saving by itself (#314): seconds left of `total`; Esc or Stop ends it. */
  countdown?: { left: number; total: number; onStop: () => void };
  /** How to show the reading (#234), remembered on this laptop. */
  view: ReadingView;
  onView: (view: ReadingView) => void;
  /** The card is drawn beside the camera's picture, not in this box. */
  cardBeside: boolean;
}) {
  const { t } = useTranslation();
  const theme = useMantineTheme();
  const big = theme.other['scanDeskFontSize'] as string;
  // A card that's already saved, scanned again: its own amber box (#235).
  const saved =
    shown.verdict.kind === 'problem' && desk ? savedCard(desk.cards, shown.id) : undefined;
  if (saved && desk) {
    return (
      <AlreadySaved
        shown={shown}
        saved={saved}
        name={riderName(desk, shown.id.number)}
        desk={desk}
        onReplace={onReplace}
        onReadAgain={onReadAgain}
        {...(onManualEntry && { onManualEntry })}
        lapChoice={<LapChoice id={shown.id} desk={desk} onLap={onLap} />}
        lapToChoose={lapToChoose(shown, desk)}
      />
    );
  }
  const {
    rows,
    laps,
    perLap,
    missed,
    isMissed,
    probable,
    isProbable,
    gates,
    missedScore,
    scoreValues,
  } = readingRows(shown, desk, onScoreMissed !== undefined);
  const noLap = lapToChoose(shown, desk);
  // A card holding two laps (#513): each lap's scores apart, under its lap.
  const lapRows = Array.from({ length: laps }, (_, k) =>
    laps > 1 ? rows.slice(k * perLap, (k + 1) * perLap) : rows,
  );
  const wrongRow = shown.verdict.kind === 'review' ? (shown.verdict.wrongRow ?? []) : [];
  const lap2Empty = shown.verdict.kind === 'review' && shown.verdict.lap2Empty === true;
  const secondLap = shown.verdict.kind === 'review' ? (shown.verdict.secondLap ?? 2) : 2;
  // A gate row's gates, for checking it against the card (ADR 0018): "1 + 3 + 5".
  const gatesOf = (r: (typeof rows)[number]) =>
    scoreValues.filter((v, i) => v > 0 && r.punched[i]).join(' + ');
  // Of those, read from a half-moon punched over the card's edge (#317).
  const fromEdge = rows.filter((r) => r.edge && isProbable(r.section)).map((r) => r.section);
  return (
    <Paper withBorder radius="md" p="md" component="section" aria-label={t('scan.cardRead')}>
      {/* The view on the number's line, beside the number: the buttons below keep their room,
          so the reading and the rider box stay in view on a laptop (#305). */}
      <Group justify="space-between" align="flex-start" gap="sm">
        <Text fz={big} fw={800} lh={1.1}>
          {shown.id.number}
        </Text>
        <SegmentedControl
          size="xs"
          aria-label={t('scan.viewLabel')}
          value={view}
          onChange={(v) => onView(v as ReadingView)}
          data={[
            { value: 'row', label: t('scan.viewRow') },
            { value: 'card', label: t('scan.viewCard') },
            { value: 'both', label: t('scan.viewBoth') },
          ]}
        />
      </Group>
      <Text fz="lg">
        {t('scan.lapLine', {
          name: riderName(desk, shown.id.number),
          lap: lapsText(shown, laps, noLap),
        })}
        {shown.id.from === 'typed' ? t('scan.typed') : ''}
      </Text>
      {manyTypes && <Text>{t('scan.readAs', { name: shown.type.profile.name })}</Text>}
      {shown.couldAlsoBe && shown.couldAlsoBe.length > 0 && (
        <Text fw={700} c={MISSED_TEXT}>
          {t('scan.couldAlsoBe', { names: eitherOf(shown.couldAlsoBe) })}
        </Text>
      )}
      {shown.verdict.kind !== 'save' && <LapChoice id={shown.id} desk={desk} onLap={onLap} />}
      {shown.shadow && (
        <Text mt="xs" fw={700} c={MISSED_TEXT}>
          {t('scan.shadow')}
        </Text>
      )}
      {/* The choices on one line where they fit, so the scores stay in view on a laptop (#305). */}
      <Group mt="md" gap="sm" align="center">
        {shown.verdict.kind === 'save' && countdown && (
          <>
            <Button onClick={onSave} rightSection={<Kbd>{t('keys.enter')}</Kbd>}>
              {t('scan.autoSaving.now')}
            </Button>
            <Button
              variant="default"
              onClick={countdown.onStop}
              rightSection={<Kbd>{t('keys.esc')}</Kbd>}
            >
              {t('scan.autoSaving.stop')}
            </Button>
          </>
        )}
        {shown.verdict.kind === 'review' && (
          <>
            <Button disabled={noLap} onClick={onSave} rightSection={<Kbd>{t('keys.enter')}</Kbd>}>
              {shown.verdict.confirm ? t('scan.saveReading') : t('scan.sendToReview')}
            </Button>
            {missed.length > 0 && (
              <Button
                disabled={noLap}
                color="yellow.5"
                c="black"
                leftSection={<WarningIcon />}
                aria-keyshortcuts={String(missedScore)}
                onClick={() => onScoreMissed?.(missed)}
              >
                {t('scan.scoreMissed', {
                  count: missed.length,
                  sections: sectionList(missed),
                  score: missedScore,
                })}
              </Button>
            )}
            {onSendToReview && canSendProbable(shown.verdict) && (
              <Button
                variant="default"
                disabled={noLap}
                aria-keyshortcuts="R"
                onClick={onSendToReview}
                rightSection={<Kbd>R</Kbd>}
              >
                {t('scan.sendProbable')}
              </Button>
            )}
            <Button
              variant="default"
              onClick={onReadAgain}
              rightSection={<Kbd>{t('keys.esc')}</Kbd>}
            >
              {t('scan.readAgain')}
            </Button>
          </>
        )}
      </Group>
      {shown.verdict.kind === 'save' && countdown && (
        <Stack gap={4} mt="sm" data-testid="auto-save-countdown">
          <Text fw={700}>
            {t('scan.autoSaving.saving', { seconds: Math.max(1, Math.ceil(countdown.left)) })}
          </Text>
          <Progress
            aria-label={t('scan.autoSaving.progress')}
            value={
              countdown.total > 0
                ? Math.min(100, ((countdown.total - countdown.left) / countdown.total) * 100)
                : 100
            }
            transitionDuration={100}
          />
        </Stack>
      )}
      {/* The scores narrow with the column (#373), so they never decide how wide it is: the
          buttons above do, and the camera gives way to them (#310). */}
      <Group gap="lg" mt="sm" align="flex-start" style={{ contain: 'inline-size' }}>
        {view !== 'card' &&
          lapRows.map((one, k) => (
            <Group key={k} gap={cardBeside ? 4 : 6}>
              {laps > 1 && (
                <Text fw={700} w="100%">
                  {t('scan.lapHeading', { lap: shown.id.lap + k })}
                </Text>
              )}
              {one.map((r) => (
                <Text
                  key={r.section}
                  span
                  // Smaller beside the drawn card, which has the scores too: fewer lines (#305).
                  fz={cardBeside ? 22 : 28}
                  fw={800}
                  px={cardBeside ? 6 : 8}
                  style={{
                    borderRadius: 6,
                    border: '2px solid',
                    borderColor: isMissed(r.section)
                      ? MISSED_RING
                      : isProbable(r.section)
                        ? PROBABLE.ring
                        : r.flag
                          ? 'var(--ts-error-ring)'
                          : 'var(--mantine-color-default-border)',
                    borderStyle: isProbable(r.section) ? 'dashed' : 'solid',
                    background: isProbable(r.section) ? PROBABLE.bg : undefined,
                    color: isMissed(r.section)
                      ? MISSED_TEXT
                      : isProbable(r.section)
                        ? PROBABLE.text
                        : r.flag
                          ? 'var(--ts-error-fg)'
                          : undefined,
                  }}
                  title={
                    isMissed(r.section)
                      ? t('scan.missedRow')
                      : isProbable(r.section)
                        ? t(r.edge ? 'scan.edgeNotchRow' : 'scan.probableRow')
                        : gates && !r.flag && r.value !== null
                          ? gatesOf(r)
                          : (r.flag ?? '')
                  }
                >
                  {isMissed(r.section)
                    ? `${missedScore}?`
                    : isProbable(r.section)
                      ? r.value
                      : (r.value ?? '?')}
                </Text>
              ))}
            </Group>
          ))}
        {view === 'card' && (
          <VisuallyHidden>
            {rows
              .map((r) =>
                isMissed(r.section)
                  ? `${missedScore}?`
                  : isProbable(r.section)
                    ? `${r.value}?`
                    : (r.value ?? '?'),
              )
              .join(' ')}
          </VisuallyHidden>
        )}
        {view !== 'row' && !cardBeside && (
          <ReadingCard shown={shown} desk={desk} canScoreMissed={onScoreMissed !== undefined} />
        )}
      </Group>
      {probable.length > 0 && (
        <Group
          mt="sm"
          gap="xs"
          wrap="nowrap"
          px="sm"
          py={6}
          bg={PROBABLE.bg}
          style={{ borderRadius: 6, borderLeft: `4px solid ${PROBABLE.ring}` }}
        >
          <WarningIcon size={22} />
          <Text fw={700} c={PROBABLE.text}>
            {t('scan.probableLine', { count: probable.length, sections: sectionList(probable) })}
          </Text>
        </Group>
      )}
      {fromEdge.length > 0 && (
        <Text c={PROBABLE.text}>
          {t('scan.edgeNotchLine', { count: fromEdge.length, sections: sectionList(fromEdge) })}
        </Text>
      )}
      {/* A card holding two laps (#513): lap 2's punch on lap 1's row, or lap 2 not punched. */}
      {wrongRow.length > 0 && (
        <Text mt="sm" fw={700} c="var(--ts-error-fg)">
          {t('scan.wrongRowLine', {
            count: wrongRow.length,
            sections: sectionList(wrongRow),
            row: (shown.onCard?.[1]?.rows[0] ?? perLap) + 1,
            lap: secondLap,
            first: secondLap - 1,
          })}
        </Text>
      )}
      {lap2Empty && (
        <Text mt="sm" fw={700} c={MISSED_TEXT}>
          {t('scan.lap2EmptyLine', { lap: secondLap, first: secondLap - 1 })}
        </Text>
      )}
      {shown.verdict.kind === 'review' && shown.verdict.extraRows.length > 0 && (
        <Text mt="sm" c="var(--ts-error-fg)">
          {t('scan.extraRows', { rows: shown.verdict.extraRows.join(', ') })}
        </Text>
      )}
    </Paper>
  );
}
