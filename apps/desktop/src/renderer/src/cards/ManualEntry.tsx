import {
  Alert,
  Badge,
  Button,
  Group,
  Kbd,
  NativeSelect,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  VisuallyHidden,
} from '@mantine/core';
import {
  describeTypedScoreProblem,
  readTypedScores,
  singleDigitScores,
  typeGateScores,
} from '@tscore/core';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type {
  AppError,
  CardDesk,
  CardRow,
  DeskRider,
  OpenEvent,
  PenaltyReason,
  PenaltyRow,
} from '../../../shared/ipc';
import { pickedText, RiderPicker } from '../riders/RiderPicker';
import { riderName } from '../riders/Riders';
import { CardPreview } from './CardPreview';
import { riderFoundWords } from '../scan/riderFound';
import { stepLap, stepLapBack } from '../scan/scanLogic';
import { typingIn, useUndoKey } from '../scan/undoKey';
import { RemoveCardDialog, RemovedCards } from './RemoveCard';
import { ErrorAlert } from '../ErrorAlert';
import { coreT } from '../i18n';
import { KeyLabel } from '../KeyLabel';
import { useWords, type Words } from '../words';

export const PENALTY_LABEL = {
  time: 'penalty.time',
  dissent: 'penalty.dissent',
  outside_assistance: 'penalty.outsideAssistance',
  course_cutting: 'penalty.courseCutting',
  other: 'penalty.other',
} as const satisfies Record<PenaltyReason, string>;

/** The reason as it reads in a list (no explanation in brackets). */
export const PENALTY_SHORT = { ...PENALTY_LABEL, time: 'penalty.timeShort' } as const;

const HOW: Record<
  string,
  { label: 'manual.scanned' | 'manual.typed' | 'manual.edited'; bg: string; fg: string }
> = {
  scan: {
    label: 'manual.scanned',
    bg: 'var(--ts-quiet-bg)',
    fg: 'var(--ts-quiet-fg)',
  },
  manual: {
    label: 'manual.typed',
    bg: 'var(--ts-info-bg)',
    fg: 'var(--ts-info-fg)',
  },
  edited: {
    label: 'manual.edited',
    bg: 'var(--ts-warn-bg)',
    fg: 'var(--ts-warn-fg)',
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
const nowHHMM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/**
 * The time the desk typed, on the event day's date (today if the day has no date), in the
 * laptop's time zone. Not today's date: cards are often typed in after midnight or the next
 * morning, and they must still count on the day they were ridden.
 */
function dayAt(date: string | undefined, hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  const [y, mo, dd] = (date ?? '').split('-').map(Number);
  if (y && mo && dd) d.setFullYear(y, mo - 1, dd);
  d.setHours(h ?? d.getHours(), m ?? d.getMinutes(), 0, 0);
  return d.toISOString();
}
const timeOf = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

interface Where {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
}

/** A card to open on Manual entry: one the scan desk couldn't read, with its photo (#207). */
export interface CardToEnter extends Where {
  /** The card's photo, relative to the event folder. */
  readonly imagePath: string | null;
}

/**
 * Manual entry: type a card in by hand when it won't scan, there's no camera, or the desk would
 * rather type. Keyboard first: number, Enter, scores, Enter. Also where earlier cards are edited
 * and where the rare penalties are added (agreed with the scorer, 24 Nov).
 */
export function ManualEntry({
  event,
  open,
}: {
  readonly event: OpenEvent;
  /** Open this card for typing in, with its photo (#207). */
  readonly open?: CardToEnter;
}) {
  const { t } = useTranslation();
  const [desk, setDesk] = useState<CardDesk | null>(null);
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<number | null>(null);
  const [day, setDay] = useState(1);
  const [lap, setLap] = useState(1);
  const [inAt, setInAt] = useState(nowHHMM);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Where | null>(null);
  const [flash, setFlash] = useWords();
  // What the camera read on a card opened with sections still waiting for a person (?), shown
  // under the empty scores box while the whole card is typed in.
  const [readAs, setReadAs] = useState('');
  const [error, setError] = useState<AppError | null>(null);
  const [penaltyOpen, setPenaltyOpen] = useState(false);
  // The emergency remove (wrong rider, lap or day, or typed twice): its dialog, then its Undo.
  const [removing, setRemoving] = useState(false);
  const [removedNow, setRemovedNow] = useState<Where | null>(null);
  // The card just typed in, which Undo (Ctrl+Z) takes back out until the next rider is chosen.
  const [savedNow, setSavedNow] = useState<Where | null>(null);
  const undoRemoveRef = useRef<HTMLButtonElement>(null);
  const undoing = useRef(false);
  // The card type in hand, when the event accepts more than one (#150); null = the default.
  const [cardTypeId, setCardTypeId] = useState<string | null>(null);
  const riderRef = useRef<HTMLInputElement>(null);
  const scoresRef = useRef<HTMLInputElement>(null);
  const lapRef = useRef<HTMLSelectElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  // Said to a screen reader when L changes the lap.
  const [lapSaid, setLapSaid] = useWords();
  // The photo of the card opened from the Review queue (#207), while it's being typed in.
  const [photo, setPhoto] = useState<{ where: Where; url: string } | null>(null);

  const rider = desk?.riders.find((r) => r.number === sel) ?? null;
  /**
   * The cursor is to go to the scores box, or, when that lap is already in and the box is shut, to
   * "Edit that card instead" (#491). Never left in the rider box, where L, + and − are typed.
   * Moved as the change is drawn (#158), before the next key or click, and never on a timer: one
   * that ran late on a slow laptop put scores in the rider box, or took the cursor back from it
   * (#627).
   */
  const scoresNext = useRef(false);
  useLayoutEffect(() => {
    if (!rider || !scoresNext.current) return;
    scoresNext.current = false;
    const box = scoresRef.current;
    if (box && !box.disabled) box.focus();
    else editRef.current?.focus();
  });
  // The rider box is to have the cursor once a card is saved or cleared. While an earlier card
  // is being edited the box is shut, so it waits until the edit has closed and the box is open.
  const riderNext = useRef(false);
  useEffect(() => {
    if (!riderNext.current || editing) return;
    riderNext.current = false;
    riderRef.current?.focus();
  });
  const rides = rider?.rides[day];
  const sections = rides?.sections ?? 0;
  const cardType = desk?.cardTypes.find((c) => c.id === cardTypeId) ?? desk?.cardTypes[0];
  // The card type's rows and scores: what its cards can hold.
  const scoreValues = cardType?.scoreValues ?? desk?.scoreValues ?? [0, 1, 2, 3, 5];
  const cardRows = Math.max(cardType?.rows ?? desk?.cardRows ?? 16, sections);
  // A gate trial (ADR 0018): each section is the sum of its gates, 0 to 11, typed with a `.`
  // between sections that tScore puts in as the desk types.
  const rule = desk?.sectionRule ?? 'one_value';
  const gates = rule === 'sum_of_gates';
  const typed = readTypedScores(text, sections, scoreValues, rule);
  /** How a card's scores are shown as typed: digits, spaced, or a gate trial's `6.0.11.3`. */
  const joined = (scores: readonly (number | string | null)[], values = scoreValues) =>
    scores.map((s) => s ?? '?').join(gates ? '.' : singleDigitScores(values) ? '' : ' ');
  const cardsFor = (w: Pick<Where, 'number'>) =>
    desk?.cards.filter((c) => c.number === w.number) ?? [];
  const existing =
    rider && !editing
      ? desk?.cards.find((c) => c.number === rider.number && c.day === day && c.lap === lap)
      : undefined;
  const multiDay = (desk?.days.length ?? 1) > 1;
  const editingCard = editing
    ? desk?.cards.find(
        (c) => c.number === editing.number && c.day === editing.day && c.lap === editing.lap,
      )
    : undefined;
  const laps = rides?.laps ?? 1;

  // L steps the lap, as on the Scan desk (#408), for cards handed in out of order; + and − do the
  // same from a number pad (#60), forwards and back. They work from the scores box too, since a
  // letter or sign is never a score, but not while typing a rider's name. The number pad's own
  // + and − also work from the rider box once a rider is picked (#491): a name can hold an L or a
  // hyphen, but never a key from the number pad.
  useEffect(() => {
    if (!rider || editing || laps < 2) return;
    const keys = (e: globalThis.KeyboardEvent) => {
      const back = e.key === '-';
      if (!['l', 'L', '+'].includes(e.key) && !back) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const pad = e.code === 'NumpadAdd' || e.code === 'NumpadSubtract';
      const own =
        e.target === scoresRef.current ||
        e.target === lapRef.current ||
        (pad && e.target === riderRef.current);
      if (!own && typingIn(e.target)) return;
      e.preventDefault();
      const next = back ? stepLapBack(lap, laps) : stepLap(lap, laps);
      setLap(next);
      setLapSaid((t) => t('manual.lapNow', { lap: next, laps }));
      // Back to the scores, unless that lap is already in (then to edit that card).
      scoresNext.current = true;
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [rider, editing, lap, laps, setLapSaid]);
  // The lap chosen is already in: the preview shows that card as saved, read-only (#238).
  const savedType = existing && desk?.cardTypes.find((c) => c.id === existing.cardType);
  const saved = existing
    ? {
        values: savedType ? savedType.scoreValues : scoreValues,
        rows: Math.max(savedType?.rows ?? cardRows, sections),
        tokens: existing.scores.slice(0, sections).map((v) => (v === null ? '?' : String(v))),
        undecided: existing.scores.map((v) => v === null),
        total: existing.unread ? null : existing.scores.reduce<number>((n, v) => n + (v ?? 0), 0),
        how: t(
          existing.source === 'scan'
            ? 'manual.savedScanned'
            : existing.source === 'import'
              ? 'manual.savedImported'
              : 'manual.savedTyped',
          { time: timeOf(existing.receivedAt) },
        ),
      }
    : null;

  function clear(message: Words | null = null) {
    setRemovedNow(null);
    setSavedNow(null);
    setQuery('');
    setSel(null);
    setText('');
    setEditing(null);
    setReadAs('');
    setPenaltyOpen(false);
    setError(null);
    setLapSaid(null);
    setFlash(message);
    setInAt(nowHHMM());
    riderNext.current = true;
  }

  function pick(r: DeskRider) {
    // Stay on the day being typed, unless this rider's class doesn't ride it.
    const d = r.rides[day] ? day : Number(Object.keys(r.rides)[0] ?? 1);
    const laps = r.rides[d]?.laps ?? 1;
    const done = new Set(
      cardsFor(r)
        .filter((c) => c.day === d)
        .map((c) => c.lap),
    );
    let next = 1;
    while (next < laps && done.has(next)) next++;
    setSel(r.number);
    setQuery(pickedText(r));
    setDay(d);
    setLap(next);
    setText('');
    setLapSaid(null);
    setFlash(null);
    setSavedNow(null);
    setError(null);
    // Every lap in: it lands on the last, already in, so the cursor goes to edit it (#491).
    scoresNext.current = true;
  }

  function edit(c: CardRow, d = desk) {
    const r = d?.riders.find((x) => x.number === c.number);
    if (!r) return;
    setEditing({ number: c.number, day: c.day, lap: c.lap });
    setSel(c.number);
    setQuery(`${c.number} ${riderName(r)}`);
    setDay(c.day);
    setLap(c.lap);
    // A scanned card is edited as the card type it was read as.
    const type = d?.cardTypes.find((x) => x.id === c.cardType);
    if (type) setCardTypeId(type.id);
    const values = type?.scoreValues ?? scoreValues;
    // A card the desk couldn't read has no scores yet: typed from scratch (#207). One with
    // sections still waiting for a person (?) is typed in whole too, from an empty box, with what
    // the camera read shown under it: no ? to delete first.
    const waiting = !c.unread && c.scores.some((v) => v === null);
    setText(c.unread || waiting ? '' : joined(c.scores, values));
    setReadAs(waiting ? c.scores.map((v) => v ?? '?').join(gates ? '.' : ' ') : '');
    setFlash(null);
    setSavedNow(null);
    setError(null);
    scoresNext.current = true;
  }

  // The cards; then the card asked for, opened for typing in with its photo (#207).
  useEffect(() => {
    void window.tscore.cardDesk().then((r) => {
      if (!r.ok) return setError(r.error);
      setDesk(r.value);
      if (!open) return;
      const c = r.value.cards.find(
        (x) => x.number === open.number && x.day === open.day && x.lap === open.lap,
      );
      if (c) edit(c, r.value);
      else {
        // Not in yet (from the scan desk, #158): ready to type in for that rider and lap.
        const who = r.value.riders.find((x) => x.number === open.number);
        if (who?.rides[open.day]) {
          setSel(who.number);
          setQuery(pickedText(who));
          setDay(open.day);
          setLap(open.lap);
          scoresNext.current = true;
        }
      }
      if (open.imagePath) {
        void window.tscore.cardImage(open.imagePath).then((p) => {
          if (p.ok) setPhoto({ where: open, url: p.value });
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `edit` changes every render
  }, [event, open]);

  async function save() {
    if (!rider || !typed.complete) return;
    const scores = typed.scores.filter((s): s is number => s !== null);
    const r = await window.tscore.saveCard({
      number: rider.number,
      day,
      lap,
      scores,
      receivedAt: dayAt(desk?.days.find((d) => d.day === day)?.date, inAt),
      editing: editing !== null,
    });
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setDesk(r.value);
    const changed = editing !== null;
    clear((t) =>
      changed
        ? t('manual.changed', { number: rider.number, lap, total: typed.total })
        : t('manual.saved', { number: rider.number, lap, total: typed.total }),
    );
    if (!changed) setSavedNow({ number: rider.number, day, lap });
  }

  /**
   * Undo what was just done: a card saved is taken back out, or a card removed is put back with
   * its penalties.
   */
  async function undoLast() {
    const card = savedNow ?? removedNow;
    if (!card || undoing.current) return;
    undoing.current = true;
    try {
      const r = savedNow
        ? await window.tscore.undoTyped(card)
        : await window.tscore.restoreCard(card);
      if (!r.ok) return setError(r.error);
      setDesk(r.value);
      const { number, lap } = card;
      clear((t) => t(savedNow ? 'manual.undone' : 'removeCard.putBackDone', { number, lap }));
    } finally {
      undoing.current = false;
    }
  }
  // After a save the cursor waits in the empty rider box, so Ctrl+Z works from there too. With
  // something typed in it, Ctrl+Z undoes the typing as usual.
  useUndoKey(
    () => void undoLast(),
    (box) => box === riderRef.current && query === '' && (savedNow ?? removedNow) !== null,
  );
  // The cursor goes to Undo once the card is out, so Ctrl+Z (or Enter) takes it straight back.
  useEffect(() => {
    if (removedNow) undoRemoveRef.current?.focus();
  }, [removedNow]);

  function onKey(e: KeyboardEvent<HTMLElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      clear();
    }
  }

  if (!desk) {
    return error ? <ErrorAlert error={error} /> : null;
  }

  const problem =
    rider && rides && text.trim() !== '' && typed.problem
      ? describeTypedScoreProblem(typed.problem, scoreValues, rider.classes[0], coreT, rule)
      : null;
  // Not finished yet isn't an error: it's shown plainly, not in red.
  const stillTyping = typed.problem?.kind === 'too_few';
  const shownCards = rider ? cardsFor(rider) : desk.cards.slice(0, 20);
  const riderPenalties = rider ? desk.penalties.filter((p) => p.number === rider.number) : [];

  return (
    <Stack gap="lg" maw={1200} onKeyDown={onKey}>
      <Group justify="space-between" wrap="wrap" align="flex-start">
        <div>
          <Title order={2}>{t('manual.title')}</Title>
          <Text c="dimmed">
            <Trans i18nKey="manual.intro" components={{ kbd: <Kbd /> }} />
          </Text>
        </div>
      </Group>

      {desk.riders.length === 0 && <Alert color="blue">{t('manual.noRiders')}</Alert>}

      <Group align="flex-start" gap="lg" wrap="wrap">
        <Paper
          withBorder
          radius="md"
          p="lg"
          component="section"
          aria-label={t('manual.card')}
          style={{
            flex: '999 1 440px',
            minWidth: 0,
            borderWidth: 2,
            borderColor: editing ? 'var(--ts-info-border)' : undefined,
          }}
        >
          <Stack gap="md">
            {editing && (
              <Alert color="blue" role="status">
                {t('manual.editing', { number: editing.number, lap: editing.lap })}
              </Alert>
            )}
            {editing && photo && sameCard(photo.where, editing) && (
              <img
                src={photo.url}
                alt={t('review.photoAlt', { number: editing.number })}
                style={{
                  maxWidth: 360,
                  maxHeight: 300,
                  objectFit: 'contain',
                  // eslint-disable-next-line no-restricted-syntax -- the camera's black background
                  background: '#000',
                  borderRadius: 8,
                }}
              />
            )}

            <Group align="flex-start" gap="md" wrap="wrap">
              <div style={{ flex: '1 1 260px' }}>
                <RiderPicker
                  ref={riderRef}
                  riders={desk?.riders}
                  label={t('manual.rider')}
                  required
                  placeholder={t('manual.riderPlaceholder')}
                  size="md"
                  query={query}
                  picked={sel !== null}
                  disabled={editing !== null}
                  data-autofocus
                  autoFocus
                  onQueryChange={(q) => {
                    setQuery(q);
                    setSel(null);
                    // "Saved…" and its Undo stay until the next rider is chosen.
                    if (!savedNow) setFlash(null);
                  }}
                  onPick={pick}
                />
              </div>
              {multiDay && (
                <NativeSelect
                  label={t('manual.day')}
                  size="md"
                  w={110}
                  value={String(day)}
                  disabled={!rider || editing !== null}
                  onChange={(e) => setDay(Number(e.currentTarget.value))}
                  data={desk.days
                    .filter((d) => !rider || rider.rides[d.day])
                    .map((d) => ({
                      value: String(d.day),
                      label: t('manual.dayN', { day: d.day }),
                    }))}
                />
              )}
              {desk.cardTypes.length > 1 && (
                <NativeSelect
                  label={t('manual.cardType')}
                  size="md"
                  w={260}
                  value={cardType?.id ?? ''}
                  disabled={editing !== null}
                  onChange={(e) => setCardTypeId(e.currentTarget.value)}
                  data={desk.cardTypes.map((c) => ({ value: c.id, label: c.name }))}
                />
              )}
              <NativeSelect
                ref={lapRef}
                label={<KeyLabel words={t('manual.lap')} keyName="L" />}
                aria-keyshortcuts="L"
                size="md"
                w={110}
                value={String(lap)}
                disabled={!rider || editing !== null}
                onChange={(e) => setLap(Number(e.currentTarget.value))}
                data={Array.from({ length: rides?.laps ?? 1 }, (_, i) => String(i + 1))}
              />
              <TextInput
                label={t('manual.inAt')}
                type="time"
                size="md"
                w={150}
                value={inAt}
                disabled={editing !== null}
                onChange={(e) => setInAt(e.currentTarget.value || nowHHMM())}
                description={t('manual.inAtHelp')}
              />
            </Group>

            {rider && (
              <Group gap="md" align="baseline" wrap="wrap">
                <Text fz={48} fw={800} lh={1}>
                  {rider.number}
                </Text>
                <Text fz={24} fw={700}>
                  {riderName(rider)}
                </Text>
                <Text fz={18}>
                  {t('manual.riderLine', {
                    class: rider.classes[0] ?? '',
                    sections,
                    lap,
                    laps: rides?.laps ?? 0,
                  })}
                  {multiDay ? t('manual.riderLineDay', { day }) : ''}
                </Text>
                {rider.status !== 'riding' && (
                  <Badge color="gray" variant="light">
                    {t('manual.marked', { status: rider.status.toUpperCase() })}
                  </Badge>
                )}
              </Group>
            )}
            {rider && !rides && (
              <Alert color="orange">
                {t('manual.notThatDay', { class: rider.classes[0] ?? '', day })}
              </Alert>
            )}

            {existing && (
              <Alert color="orange" role="alert">
                <Group justify="space-between" wrap="wrap" gap="sm">
                  <span>{t('manual.alreadyIn', { lap, number: existing.number })}</span>
                  <Button
                    ref={editRef}
                    variant="default"
                    onClick={() => edit(existing)}
                    rightSection={<Kbd>{t('keys.enter')}</Kbd>}
                  >
                    {t('manual.editInstead')}
                  </Button>
                </Group>
              </Alert>
            )}

            <TextInput
              ref={scoresRef}
              label={t('manual.scores')}
              required
              description={
                gates
                  ? t('manual.gateHelp')
                  : singleDigitScores(scoreValues)
                    ? t('manual.oneDigit', { values: scoreValues.join(' ') })
                    : t('manual.spaced', { values: scoreValues.join(' ') })
              }
              inputMode="numeric"
              autoComplete="off"
              placeholder={gates ? t('manual.gatePlaceholder') : t('manual.scoresPlaceholder')}
              size="lg"
              value={text}
              disabled={!rider || !rides || existing !== undefined}
              onChange={(e) => {
                const next = e.currentTarget.value;
                // Typing on at the end of a gate trial's scores: tScore puts in the `.`. Deleting
                // or changing what's there is left as the desk does it.
                setText(
                  gates && next.length > text.length && next.startsWith(text)
                    ? typeGateScores(next, sections)
                    : next,
                );
                setFlash(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void save();
                }
              }}
              {...(problem && !stillTyping && { error: problem })}
              styles={{
                input: { fontFamily: 'Consolas, monospace', letterSpacing: '0.2em', fontSize: 26 },
                // Mantine's default red is too light on white for WCAG AA at this size.
                error: { color: 'var(--ts-error-fg)', fontSize: 15, fontWeight: 600 },
              }}
            />
            {editing && readAs && (
              <Text mt={-8}>
                <Trans
                  i18nKey="manual.cameraRead"
                  values={{ scores: readAs }}
                  components={{ scores: <Text span ff="monospace" fw={700} /> }}
                />
              </Text>
            )}
            {problem && stillTyping && (
              <Text size="sm" mt={-8}>
                {problem}
              </Text>
            )}

            <Group gap="sm">
              <Button
                size="md"
                disabled={!rider || !typed.complete || existing !== undefined}
                onClick={() => void save()}
                rightSection={<Kbd>{t('keys.enter')}</Kbd>}
              >
                {editing ? t('manual.saveChange') : t('manual.saveCard')}
              </Button>
              <Button
                size="md"
                variant="default"
                onClick={() => clear()}
                rightSection={<Kbd>{t('keys.esc')}</Kbd>}
              >
                {editing ? t('manual.cancelEdit') : t('manual.clear')}
              </Button>
              <Button
                size="md"
                variant="default"
                ml="auto"
                disabled={!rider}
                onClick={() => setPenaltyOpen(true)}
              >
                {t('manual.addPenalty')}
              </Button>
            </Group>

            {editing && editingCard && (
              <Stack gap={4} align="flex-end">
                {/* Red words on the plain button: Mantine's light red is under 4.5:1 (axe). */}
                <Button variant="default" c="var(--ts-error-fg)" onClick={() => setRemoving(true)}>
                  {t('removeCard.open')}
                </Button>
                <Text size="sm" c="dimmed">
                  {t('removeCard.openHelp')}
                </Text>
              </Stack>
            )}
            {removing && editing && editingCard && rider && (
              <RemoveCardDialog
                card={editing}
                name={riderName(rider)}
                scores={joined(editingCard.scores)}
                total={editingCard.scores.reduce<number>((n, v) => n + (v ?? 0), 0)}
                how={t('removeCard.how', {
                  how: t(
                    HOW[editingCard.edited ? 'edited' : editingCard.source]?.label ??
                      'manual.typed',
                  ),
                  time: timeOf(editingCard.receivedAt),
                })}
                multiDay={multiDay}
                penalties={desk.penalties.filter(
                  (p) =>
                    p.number === editing.number &&
                    p.lap === editing.lap &&
                    (p.day ?? 1) === editing.day,
                )}
                onClose={() => setRemoving(false)}
                onRemoved={(next) => {
                  const gone = editing;
                  setRemoving(false);
                  setDesk(next);
                  clear();
                  setRemovedNow(gone);
                }}
              />
            )}
            {removedNow && (
              <Alert color="gray" role="status" fz="lg">
                <Group justify="space-between" wrap="wrap" gap="sm">
                  <span>
                    {t('removeCard.done', { number: removedNow.number, lap: removedNow.lap })}
                  </span>
                  <UndoButton ref={undoRemoveRef} onClick={() => void undoLast()} />
                </Group>
              </Alert>
            )}
            {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
            {flash && (
              <Alert color="green" role="status" fz="lg">
                <Group justify="space-between" wrap="wrap" gap="sm">
                  <span>✓ {flash}</span>
                  {savedNow && <UndoButton onClick={() => void undoLast()} />}
                </Group>
              </Alert>
            )}

            {rider && penaltyOpen && (
              <PenaltyForm
                rider={rider}
                laps={rides?.laps ?? 1}
                lap={lap}
                day={day}
                multiDay={multiDay}
                onCancel={() => setPenaltyOpen(false)}
                onSaved={(next, points) => {
                  setDesk(next);
                  setPenaltyOpen(false);
                  setFlash((t) => t('manual.penaltyAdded', { points, number: rider.number }));
                }}
              />
            )}
            {riderPenalties.length > 0 && (
              <PenaltyList
                gates={gates}
                rider={rider}
                penalties={riderPenalties}
                onRemoved={(next) => {
                  setDesk(next);
                  setFlash((t) => t('manual.penaltyRemoved', { number: rider?.number ?? '' }));
                }}
                onError={setError}
              />
            )}
          </Stack>
        </Paper>

        <Paper
          withBorder
          radius="md"
          p="md"
          component="section"
          aria-label={t('manual.preview')}
          style={{ flex: '0 1 auto' }}
        >
          <Stack gap="xs">
            <div>
              <Title order={3} size="h4">
                {t('manual.preview')}
              </Title>
              <Text c="dimmed" size="sm" maw={396}>
                {t('manual.previewHelp')}
              </Text>
            </div>
            {saved && (
              <Group
                gap="xs"
                px="sm"
                py={6}
                wrap="nowrap"
                style={{
                  borderRadius: 6,
                  background: 'var(--ts-warn-bg)',
                  color: 'var(--ts-warn-fg)',
                }}
              >
                <Text span fw={700}>
                  {saved.how}
                </Text>
                <Badge color="orange" variant="outline" style={{ color: 'inherit' }}>
                  {t('manual.viewOnly')}
                </Badge>
              </Group>
            )}
            <CardPreview
              rows={saved ? saved.rows : cardRows}
              sections={rider && rides ? sections : 0}
              tokens={saved ? saved.tokens : typed.tokens}
              scores={saved && existing ? existing.scores : typed.scores}
              scoreValues={saved ? saved.values : scoreValues}
              {...(gates && { gateHoles: [] })}
              active={rider !== null && !saved}
              total={saved ? saved.total : text.trim() ? typed.total : null}
              {...(saved && { undecided: saved.undecided })}
              label={{
                number: rider ? String(rider.number) : '—',
                name: rider ? riderName(rider) : t('manual.pickRider'),
                detail: rider
                  ? t('manual.previewDetail', {
                      class: rider.classes[0] ?? '',
                      lap,
                      laps: rides?.laps ?? 0,
                    })
                  : t('manual.previewEmpty'),
              }}
            />
            <VisuallyHidden role="status">
              {rider && text.trim() ? t('manual.lapTotal', { total: typed.total }) : ''}
            </VisuallyHidden>
            <VisuallyHidden role="status">{lapSaid}</VisuallyHidden>
          </Stack>
        </Paper>
      </Group>

      <Paper withBorder radius="md" p="md" component="section" aria-label={t('manual.earlier')}>
        <Group justify="space-between" mb="xs" wrap="wrap">
          <Title order={3} size="h4">
            {rider ? t('manual.riderCards', { number: rider.number }) : t('manual.earlier')}
          </Title>
          <Text c="dimmed" size="sm">
            {rider ? t('manual.allLaps') : t('manual.newest')}
          </Text>
        </Group>
        {shownCards.length === 0 ? (
          <Text c="dimmed">{t('manual.noCards')}</Text>
        ) : (
          <Table.ScrollContainer minWidth={560}>
            <Table verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('manual.number')}</Table.Th>
                  {multiDay && <Table.Th>{t('manual.day')}</Table.Th>}
                  <Table.Th>{t('manual.lap')}</Table.Th>
                  <Table.Th>{t('manual.scoresCol')}</Table.Th>
                  <Table.Th>{t('manual.total')}</Table.Th>
                  <Table.Th>{t('manual.inAtCol')}</Table.Th>
                  <Table.Th>{t('manual.how')}</Table.Th>
                  <Table.Th>
                    <VisuallyHidden>{t('manual.edit')}</VisuallyHidden>
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {shownCards.map((c) => {
                  const how = HOW[c.edited ? 'edited' : c.source] ?? HOW['scan'];
                  const isEditing =
                    editing?.number === c.number && editing.day === c.day && editing.lap === c.lap;
                  return (
                    <Table.Tr
                      key={`${c.number}-${c.day}-${c.lap}`}
                      {...(isEditing && { bg: 'var(--ts-info-bg)' })}
                      {...(c.notCounted && { c: 'dimmed' })}
                    >
                      <Table.Td fw={700}>{c.number}</Table.Td>
                      {multiDay && <Table.Td>{c.day}</Table.Td>}
                      <Table.Td>
                        {c.lap}
                        {c.notCounted && (
                          <Text span size="xs" c="dimmed" display="block">
                            {t('manual.notCounted')}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td ff="Consolas, monospace" style={{ letterSpacing: '0.08em' }}>
                        {joined(c.scores)}
                      </Table.Td>
                      <Table.Td fw={700}>
                        {c.scores.reduce<number>((a, s) => a + (s ?? 0), 0)}
                      </Table.Td>
                      <Table.Td>{timeOf(c.receivedAt)}</Table.Td>
                      <Table.Td>
                        {how && (
                          <Text
                            span
                            size="sm"
                            fw={600}
                            px={10}
                            py={2}
                            style={{ background: how.bg, color: how.fg, borderRadius: 999 }}
                          >
                            {t(how.label)}
                          </Text>
                        )}
                        {c.source === 'scan' && riderFoundWords(c.rider) && (
                          <Text span size="xs" c="dimmed" display="block" mt={2}>
                            {riderFoundWords(c.rider)}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td ta="right">
                        <Button
                          variant="default"
                          size="xs"
                          aria-label={t('manual.editLabel', { number: c.number, lap: c.lap })}
                          onClick={() => edit(c)}
                        >
                          {t('manual.edit')}
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        <Text c="dimmed" size="sm" mt="xs">
          {t('manual.editHelp')}
        </Text>
      </Paper>

      <RemovedCards
        removed={desk.removed}
        multiDay={multiDay}
        scoresText={(scores) => joined(scores)}
        timeOf={timeOf}
        onRestored={(next, c) => {
          setDesk(next);
          clear((t) => t('removeCard.putBackDone', { number: c.number, lap: c.lap }));
        }}
        onError={setError}
      />
    </Stack>
  );
}

function PenaltyForm(props: {
  rider: DeskRider;
  laps: number;
  lap: number;
  day: number;
  multiDay: boolean;
  onCancel: () => void;
  onSaved: (desk: CardDesk, points: number) => void;
}) {
  const { t } = useTranslation();
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState<PenaltyReason>('time');
  const [lap, setLap] = useState(String(props.lap));
  const [note, setNote] = useState('');
  const [error, setError] = useState<AppError | null>(null);
  const n = Number(points);
  const valid = Number.isInteger(n) && n >= 1 && (reason !== 'other' || note.trim() !== '');

  async function save() {
    if (!valid) return;
    const r = await window.tscore.addPenalty({
      number: props.rider.number,
      points: n,
      reason,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(lap !== '' && { lap: Number(lap), day: props.day }),
    });
    if (r.ok) props.onSaved(r.value, n);
    else setError(r.error);
  }

  return (
    <Paper
      withBorder
      p="md"
      radius="md"
      component="section"
      aria-label={t('manual.addPenaltyRegion')}
      style={{
        borderColor: 'var(--mantine-color-yellow-8)',
        borderWidth: 2,
        background: 'var(--ts-warn-pane)',
      }}
    >
      <Stack gap="sm">
        <Text fw={700} fz="lg">
          {t('manual.penaltyFor', { number: props.rider.number, name: riderName(props.rider) })}
        </Text>
        <Group align="flex-start" gap="md" wrap="wrap">
          <TextInput
            label={t('manual.points')}
            required
            type="number"
            min={1}
            w={110}
            value={points}
            data-autofocus
            autoFocus
            onChange={(e) => setPoints(e.currentTarget.value)}
          />
          <NativeSelect
            label={t('manual.reason')}
            style={{ flex: '1 1 260px' }}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value as PenaltyReason)}
            data={(Object.keys(PENALTY_LABEL) as PenaltyReason[]).map((k) => ({
              value: k,
              label: t(PENALTY_LABEL[k]),
            }))}
          />
          <NativeSelect
            label={t('manual.lap')}
            w={140}
            value={lap}
            onChange={(e) => setLap(e.currentTarget.value)}
            data={[
              { value: '', label: t('manual.notALap') },
              ...Array.from({ length: props.laps }, (_, i) => ({
                value: String(i + 1),
                label: props.multiDay
                  ? t('manual.lapNDay', { lap: i + 1, day: props.day })
                  : t('manual.lapN', { lap: i + 1 }),
              })),
            ]}
          />
        </Group>
        <TextInput
          label={reason === 'other' ? t('manual.whatFor') : t('manual.note')}
          required={reason === 'other'}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
        <Text size="sm" c="dimmed">
          {t('manual.timeLimit')}
        </Text>
        {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
        <Group gap="sm">
          <Button disabled={!valid} onClick={() => void save()}>
            {t('manual.savePenalty')}
          </Button>
          <Button variant="default" onClick={props.onCancel}>
            {t('manual.cancel')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

/** Undo beside what was just done: a card saved, or a card removed. */
function UndoButton({ ref, onClick }: { ref?: Ref<HTMLButtonElement>; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      ref={ref}
      variant="default"
      onClick={onClick}
      aria-keyshortcuts="Control+Z"
      rightSection={<Kbd>{t('keys.undo')}</Kbd>}
    >
      {t('removeCard.undo')}
    </Button>
  );
}

function PenaltyList(props: {
  penalties: readonly PenaltyRow[];
  /** The rider, for the laps they ride: a penalty on a lap since cut says so. */
  rider: DeskRider | null;
  /** A gate trial: penalties take points off the total (ADR 0018), so they show as −3, not +3. */
  gates: boolean;
  onRemoved: (desk: CardDesk) => void;
  onError: (e: AppError) => void;
}) {
  const { t } = useTranslation();
  async function remove(id: string) {
    const r = await window.tscore.removePenalty(id);
    if (r.ok) props.onRemoved(r.value);
    else props.onError(r.error);
  }
  return (
    <Stack gap={6} component="section" aria-label={t('manual.penalties')}>
      <Text fw={700}>{t('manual.penalties')}</Text>
      {props.penalties.map((p) => (
        <Group
          key={p.id}
          justify="space-between"
          wrap="wrap"
          gap="sm"
          px="sm"
          py={6}
          style={{
            background: 'var(--ts-warn-bg)',
            color: 'var(--ts-warn-fg)',
            borderRadius: 8,
          }}
        >
          <span>
            <strong>
              {props.gates ? '−' : '+'}
              {p.points}
            </strong>{' '}
            · {t(PENALTY_SHORT[p.reason])}
            {p.note ? ` (${p.note})` : ''} ·{' '}
            {p.lap ? t('manual.penaltyLap', { lap: p.lap }) : t('manual.penaltyNotLap')} ·{' '}
            {t('manual.penaltyAddedAt', { time: timeOf(p.createdAt) })}
            {props.rider &&
              p.lap !== undefined &&
              p.lap > (props.rider.rides[p.day ?? 1]?.laps ?? 0) && (
                <strong style={{ display: 'block' }}>{t('manual.penaltyLapCut')}</strong>
              )}
          </span>
          <Button
            variant="default"
            size="xs"
            aria-label={t('manual.removePenalty', { points: p.points })}
            onClick={() => void remove(p.id)}
          >
            {t('manual.remove')}
          </Button>
        </Group>
      ))}
      <Text size="sm" c="dimmed">
        {t(props.gates ? 'manual.penaltiesHelpGates' : 'manual.penaltiesHelp')}
      </Text>
    </Stack>
  );
}

const sameCard = (a: Where, b: Where) =>
  a.number === b.number && a.day === b.day && a.lap === b.lap;
