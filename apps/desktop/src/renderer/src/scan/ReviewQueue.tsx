import {
  Box,
  Button,
  Group,
  Kbd,
  Modal,
  Paper,
  Stack,
  Switch,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { acceptedCardTypes, missedSectionScore, sectionScores } from '@tscore/core';
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useWords, type Words } from '../words';
import { riderFoundWords } from './riderFound';
import type {
  AppError,
  CardPhotoView,
  DecideScores,
  OpenEvent,
  ReviewedItem,
  ReviewItem,
} from '../../../shared/ipc';
import type { CardToEnter } from '../cards/ManualEntry';
import { ErrorAlert } from '../ErrorAlert';
import { clock } from '../course/shared';
import { WarningIcon } from './AlreadySaved';
import { undoWords } from './LastCard';
import { Reviewed } from './Reviewed';
import {
  dropNewestReview,
  noteReviewAction,
  reviewUndoOffer,
  undoRequest,
  type ReviewAction,
} from './reviewUndo';
import { closeUpOf, keysScore, rowAfter, scoreForKey, type Picked } from './reviewRows';
import { typingIn, useUndoKey } from './undoKey';
import { straightenPhoto } from './reviewPhoto';
import { sectionList } from './scanLogic';
import './reviewPhoto.css';

/** What a card did in the queue, for Undo: the sections it decided (none for a discard). */
interface Done {
  readonly action: ReviewAction;
  readonly sections: readonly number[];
}

/** A card's Paper in the queue, found again to scroll to it after an undo. */
const cardId = (c: { number: number; day: number; lap: number }) =>
  `review-${c.number}-${c.day}-${c.lap}`;

const REASONS: Record<
  string,
  | 'review.noPunch'
  | 'review.multiPunch'
  | 'review.lowConf'
  | 'review.edgeDamaged'
  | 'review.lap2OnLap1'
  | 'review.typedIn'
> = {
  NO_PUNCH: 'review.noPunch',
  MULTI_PUNCH: 'review.multiPunch',
  LOW_CONF: 'review.lowConf',
  EDGE_DAMAGED: 'review.edgeDamaged',
  // Two laps on one card (#513): lap 2's punch is probably on lap 1's row.
  LAP2_ON_LAP1: 'review.lap2OnLap1',
  // Not read at all, so typed in by hand (#207): only seen looking over it again (#634).
  UNREAD: 'review.typedIn',
};

/**
 * Review queue: scanned cards with sections the reader couldn't decide. Look at the photo (or
 * the card itself), pick each score, and save. Results stay provisional until the queue is empty.
 * Each card offers the scores its card type can hold (#150). Undo (Ctrl+Z) takes back the queue's
 * last save, missed score or discard, then the one before, and the card is back to decide again.
 * Doubtful rows come up one at a time, large, each scored with its number key or a click; Enter
 * saves once every row has a score. The keys go to one card: the first, or the one last clicked.
 * Cards already reviewed fold away at the bottom, to look over again (#634).
 */
export function ReviewQueue({
  event,
  scoreValues,
  showReviewed = false,
  onManualEntry,
}: {
  event: OpenEvent;
  scoreValues?: readonly number[];
  /** Start with the cards already reviewed unfolded. */
  showReviewed?: boolean;
  /**
   * Go to Manual entry, for a card that's easier typed in than decided here: with the card, for
   * one the scan desk couldn't read (#207).
   */
  onManualEntry?: (card?: CardToEnter) => void;
}) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [reviewed, setReviewed] = useState<readonly ReviewedItem[]>([]);
  const [unfolded, setUnfolded] = useState(showReviewed);
  /** The reviewed card being looked over again, on its own or going through them all. */
  const [again, setAgain] = useState<{ id: string; all: boolean } | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [saved, setSaved] = useWords();
  /** The card last clicked or tabbed into: the keys score that one. */
  const [chosen, setChosen] = useState<string | null>(null);
  // The queue's recent actions change outside React (reviewUndo): count them to show Undo afresh.
  const [, setActions] = useState(0);
  const undoing = useRef(false);
  /** The card an undo just brought back, to scroll to. */
  const back = useRef<string | null>(null);

  useEffect(() => {
    void window.tscore.reviewQueue().then((r) => (r.ok ? setItems(r.value) : setError(r.error)));
  }, [event]);

  // Asked for again whenever the queue changes: each change here moves a card in or out of it.
  useEffect(() => {
    if (!items) return;
    let live = true;
    void window.tscore.reviewedCards().then((r) => {
      if (!live) return;
      if (r.ok) setReviewed(r.value);
      else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [items]);

  useEffect(() => {
    if (!back.current) return;
    document
      .getElementById(back.current)
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    back.current = null;
  }, [items]);

  /** A card saved, scored as missed or discarded: the queue as it is now, noted for Undo. */
  function done(
    item: { number: number; day: number; lap: number },
    next: ReviewItem[],
    words: Words,
    what: Done,
  ) {
    setItems(next);
    setSaved(words);
    noteReviewAction(event.folder, {
      number: item.number,
      day: item.day,
      lap: item.lap,
      ...what,
    });
    setActions((n) => n + 1);
  }

  /** Look over a reviewed card again; the keys go to it. */
  function lookAt(item: ReviewedItem | undefined, all: boolean) {
    setAgain(item ? { id: cardId(item), all } : null);
    if (item) setChosen(cardId(item));
  }

  /** What Undo offers now: the queue's newest action. */
  const undo = reviewUndoOffer(event.folder);

  /** Undo the queue's newest action: the card is back in the queue, to decide again. */
  async function undoLast() {
    const offer = reviewUndoOffer(event.folder);
    if (!offer || undoing.current) return;
    undoing.current = true;
    let r: Awaited<ReturnType<typeof window.tscore.undoReview>>;
    try {
      r = await window.tscore.undoReview(undoRequest(offer));
    } finally {
      undoing.current = false;
    }
    // Undone, or changed elsewhere since and so can't be: either way, not offered again.
    dropNewestReview(event.folder);
    setActions((n) => n + 1);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setItems(r.value);
    const { number, lap, action } = offer;
    setSaved((t) =>
      t(action === 'changed' ? 'review.undoneChange' : 'review.undone', { number, lap }),
    );
    if (action !== 'changed') back.current = cardId(offer);
  }

  // Ctrl+Z undoes the queue's newest action, unless typing in a box (its own undo).
  useUndoKey(() => void undoLast());

  if (!items) return error ? <ErrorAlert error={error} /> : null;

  const lookingAt = again ? reviewed.findIndex((i) => cardId(i) === again.id) : -1;
  const looking = reviewed[lookingAt];
  const next = again?.all ? reviewed[lookingAt + 1] : undefined;
  const toScore = [
    ...items.filter((i) => !i.unread).map(cardId),
    ...(looking ? [cardId(looking)] : []),
  ];
  const active = toScore.find((id) => id === chosen) ?? toScore[0];

  return (
    <Stack gap="lg" maw={1300}>
      <div>
        <Title order={2}>{t('review.title')}</Title>
        <Text c="dimmed">{t('review.intro')}</Text>
      </div>
      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
      {(saved || undo) && (
        <Group gap="md">
          <Text role="status" fw={700}>
            {saved}
          </Text>
          {undo && (
            <Button
              variant="default"
              onClick={() => void undoLast()}
              aria-keyshortcuts="Control+Z"
              rightSection={<Kbd>{t('keys.undo')}</Kbd>}
            >
              {undoWords(`review.undo_${undo.action}`, undo, event.setup.days.length <= 1)}
            </Button>
          )}
        </Group>
      )}
      {items.length === 0 ? (
        <Text fz="lg">{t('review.nothing')}</Text>
      ) : (
        items.map((item) =>
          item.unread ? (
            <UnreadCard
              key={`${item.number}-${item.day}-${item.lap}`}
              item={item}
              {...(onManualEntry && { onEnter: onManualEntry })}
              onDiscarded={(next, words) =>
                done(item, next, words, { action: 'discarded', sections: [] })
              }
              onError={setError}
            />
          ) : (
            <ReviewCard
              key={`${item.number}-${item.day}-${item.lap}`}
              item={item}
              // A gate section is any sum of its gates, 0 to 11 (ADR 0018).
              values={sectionScores(scoreValues ?? item.scoreValues, item.sectionRule)}
              active={cardId(item) === active}
              onActivate={() => setChosen(cardId(item))}
              showType={acceptedCardTypes(event.setup.event).length > 1}
              onSaved={(next, words, what) => done(item, next, words, what)}
              onError={setError}
            />
          ),
        )
      )}
      {onManualEntry && (
        <Group gap="sm">
          <Text c="dimmed">{t('review.cantRead')}</Text>
          <Button variant="default" onClick={() => onManualEntry()}>
            {t('review.goManual')}
          </Button>
        </Group>
      )}
      <Reviewed
        items={reviewed}
        open={unfolded}
        onToggle={() => {
          setUnfolded(!unfolded);
          setAgain(null);
        }}
        looking={looking ? { item: looking, n: lookingAt + 1 } : null}
        onLook={lookAt}
        name={(item) => cardName(t, item)}
        why={(reason) => t(reasonKey(reason))}
        card={
          looking && (
            <ReviewCard
              // Afresh for each card, and if its scores change (an undo).
              key={`${cardId(looking)}:${looking.scores.join()}`}
              item={looking}
              values={sectionScores(scoreValues ?? looking.scoreValues, looking.sectionRule)}
              active={cardId(looking) === active}
              onActivate={() => setChosen(cardId(looking))}
              showType={acceptedCardTypes(event.setup.event).length > 1}
              again={{
                decidedAt: looking.decidedAt,
                hasNext: next !== undefined,
                onKept: () => {
                  lookAt(next, true);
                  setSaved(
                    again?.all && !next
                      ? (t) => t('review.lookedOver', { count: reviewed.length })
                      : null,
                  );
                },
                onBack: () => setAgain(null),
              }}
              onSaved={(queue, words, what) => {
                done(looking, queue, words, what);
                lookAt(next, true);
              }}
              onError={setError}
            />
          )
        }
      />
    </Stack>
  );
}

/** Why a section was left to a person, as a message key. */
const reasonKey = (reason: string | null) => REASONS[reason ?? ''] ?? 'review.notDecided';

/** What a card is called: its rider, class, day and lap. */
const cardName = (t: TFunction, item: ReviewItem) =>
  t('review.label', {
    number: item.number,
    name: item.name ? t('review.labelName', { name: item.name }) : '',
    class: item.className,
    day: item.day,
    lap: item.lap,
  });

/** A card's photo, and the card straightened out of it when tScore knows where it lies. */
interface LoadedPhoto {
  readonly whole: string;
  readonly straight: string | null;
}

/** Load a card's photo; null until it's in, or when there isn't one. */
function useCardPhoto(item: ReviewItem): LoadedPhoto | null {
  const [photo, setPhoto] = useState<string | null>(null);
  const [straight, setStraight] = useState<string | null>(null);
  const { view } = item;
  useEffect(() => {
    if (!item.imagePath) return;
    let live = true;
    void window.tscore.cardImage(item.imagePath).then((r) => {
      if (!live || !r.ok) return;
      setPhoto(r.value);
      if (!view) return;
      const img = new Image();
      img.onload = () => {
        if (!live) return;
        const c = straightenPhoto(img, view);
        if (c) setStraight(c.toDataURL('image/jpeg', 0.92));
      };
      img.src = r.value;
    });
    return () => {
      live = false;
    };
  }, [item.imagePath, view]);
  return photo === null ? null : { whole: photo, straight };
}

/**
 * The card's photo (#227): the card itself, straightened out of the frame, with the rows in
 * question ringed. Click it to see it large. A card scanned before 0.9.0 (or not read at all)
 * shows the whole photo.
 */
function Photo({
  item,
  photo: loaded,
  settled = false,
}: {
  item: ReviewItem;
  photo: LoadedPhoto | null;
  /** Looked over again: nothing left to decide. */
  settled?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [whole, setWhole] = useState(false);
  const { view } = item;
  if (!loaded) {
    return (
      <Text c="dimmed" w={300}>
        {t('review.noPhoto')}
      </Text>
    );
  }
  const { whole: photo, straight } = loaded;
  const marked = item.unread ? [] : item.sections.map((s) => s.section);
  const alt = t('review.photoAlt', { number: item.number });
  return (
    <Stack gap={4} align="center" style={{ flexShrink: 0 }}>
      <UnstyledButton
        onClick={() => setOpen(true)}
        aria-label={t('review.openLarge', { number: item.number })}
        style={{ borderRadius: 8, lineHeight: 0 }}
      >
        <CardPicture
          src={straight ?? photo}
          alt={alt}
          view={straight ? view : null}
          marked={marked}
          height="min(62vh, 560px)"
        />
      </UnstyledButton>
      <Text size="sm" c="dimmed" maw={260} ta="center">
        {t(straight && marked.length && !settled ? 'review.photoHintRinged' : 'review.photoHint')}
      </Text>
      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        fullScreen
        title={t('review.photoTitle', { number: item.number, day: item.day, lap: item.lap })}
        closeButtonProps={{ 'aria-label': t('review.closePhoto') }}
      >
        <Stack gap="sm" align="center">
          {straight && (
            <Switch
              label={t('review.wholePhoto')}
              checked={whole}
              onChange={(e) => setWhole(e.currentTarget.checked)}
            />
          )}
          <CardPicture
            src={straight && !whole ? straight : photo}
            alt={alt}
            view={straight && !whole ? view : null}
            marked={marked}
            height="calc(100vh - 150px)"
            large
          />
        </Stack>
      </Modal>
    </Stack>
  );
}

/** Room left of the card photo for the numbers on the rings (px). */
const GUTTER = 30;

/**
 * A card picture at a given height: the straightened card with its rows in question ringed and
 * numbered (`view` set), or the whole photo.
 */
function CardPicture(props: {
  src: string;
  alt: string;
  view: CardPhotoView | null;
  marked: readonly number[];
  height: string;
  large?: boolean;
}) {
  const { view } = props;
  if (!view) {
    return (
      <img
        src={props.src}
        alt={props.alt}
        style={{
          width: props.large ? 'auto' : 380,
          maxWidth: '100%',
          height: props.large ? props.height : 'auto',
          maxHeight: props.height,
          objectFit: 'contain',
          // eslint-disable-next-line no-restricted-syntax -- the camera's black background
          background: '#000',
          borderRadius: 8,
        }}
      />
    );
  }
  const H = view.card.height_mm;
  return (
    <Box pl={GUTTER} style={{ position: 'relative', display: 'inline-block' }}>
      <img
        src={props.src}
        alt={props.alt}
        style={{ height: props.height, width: 'auto', display: 'block', borderRadius: 4 }}
      />
      {props.marked.map((section) => {
        const row = view.rows[section - 1];
        if (!row) return null;
        return (
          <div
            key={section}
            className="tscore-ring"
            data-section={section}
            style={{
              left: GUTTER - 4,
              right: -4,
              top: `calc(${(row.top / H) * 100}% - 3px)`,
              height: `calc(${((row.bottom - row.top) / H) * 100}% + 6px)`,
            }}
          />
        );
      })}
    </Box>
  );
}

/**
 * One card in the queue: its photo beside a heading naming the rider, lap and class, and how
 * the desk found the rider. The card's own text and buttons go underneath.
 */
function CardFrame(props: {
  item: ReviewItem;
  photo: LoadedPhoto | null;
  /** Clicked or tabbed into. */
  onActivate?: () => void;
  /** A card looked over again (#634), inside the list's box: no border of its own. */
  plain?: boolean;
  children: ReactNode;
}) {
  const { item } = props;
  const { t } = useTranslation();
  const label = cardName(t, item);
  return (
    <Paper
      withBorder={!props.plain}
      radius="md"
      p={props.plain ? 0 : 'lg'}
      component="section"
      aria-label={label}
      id={cardId(item)}
      onFocusCapture={props.onActivate}
      onPointerDown={props.onActivate}
    >
      <Group align="flex-start" gap="lg" wrap="nowrap">
        <Photo item={item} photo={props.photo} settled={props.plain ?? false} />
        <Stack gap="sm" style={{ flex: 1 }}>
          <Title order={3} size="h4">
            {label}
          </Title>
          <RiderFoundLine item={item} />
          {props.children}
        </Stack>
      </Group>
    </Paper>
  );
}

/** How the desk found the card's rider (#313); nothing for a card scanned before 0.9.4. */
function RiderFoundLine({ item }: { item: ReviewItem }) {
  const words = riderFoundWords(item.rider);
  return words ? (
    <Text size="sm" c="dimmed" mt={-8}>
      {words}
    </Text>
  ) : null;
}

/**
 * A card the scan desk couldn't read (#207): its photo, and Enter by hand, which opens it on
 * Manual entry. Saving its scores there clears it from the queue.
 */
function UnreadCard(props: {
  item: ReviewItem;
  onEnter?: (card: CardToEnter) => void;
  onDiscarded: (items: ReviewItem[], words: Words) => void;
  onError: (e: AppError) => void;
}) {
  const { t } = useTranslation();
  const { item } = props;
  const photo = useCardPhoto(item);
  return (
    <CardFrame item={item} photo={photo}>
      <Text fw={700} c="var(--ts-error-fg)">
        {t('review.unread')}
      </Text>
      <Text>{t('review.unreadHelp')}</Text>
      <Group>
        {props.onEnter && (
          <Button
            onClick={() =>
              props.onEnter?.({
                number: item.number,
                day: item.day,
                lap: item.lap,
                imagePath: item.imagePath,
              })
            }
          >
            {t('review.enterByHand')}
          </Button>
        )}
        <DiscardButton item={item} onDiscarded={props.onDiscarded} onError={props.onError} />
      </Group>
    </CardFrame>
  );
}

function ReviewCard(props: {
  item: ReviewItem;
  values: readonly number[];
  /** Say which card type it was read as (the event accepts more than one). */
  showType: boolean;
  /** The keys score this card: the queue's first, or the one last clicked. */
  active: boolean;
  onActivate: () => void;
  /** Settled already, and being looked over again (#634): starts from the scores it has. */
  again?: {
    readonly decidedAt: string;
    /** Going through them all, with another card after this one. */
    readonly hasNext: boolean;
    /** Kept as it is: nothing to save. */
    readonly onKept: () => void;
    readonly onBack: () => void;
  };
  onSaved: (items: ReviewItem[], words: Words, what: Done) => void;
  onError: (e: AppError) => void;
}) {
  const { t } = useTranslation();
  const { item, values, active, again } = props;
  const photo = useCardPhoto(item);
  const [picked, setPicked] = useState<Picked>(() => (again ? scoresOf(item) : {}));
  /** The row being decided: doubtful rows come up one at a time. */
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  /** The row's words and close-up: what the desk judges the score from. */
  const lookRef = useRef<HTMLDivElement>(null);

  const sections = item.sections.map((s) => s.section);
  const many = sections.length > 1;
  const few = values.length <= 6;
  const row = item.sections[at];
  const ready = sections.every((s) => picked[s] !== undefined);
  // Looking over a card again: the sections given another score than they have.
  const changed = again ? sections.filter((s) => picked[s] !== item.scores[s - 1]) : [];
  // Every undecided section has no punch at all: the desk may score them as missed (#291).
  const missed = !again && item.sections.every((s) => s.reason === 'NO_PUNCH') ? sections : [];

  async function decide(scores: DecideScores['scores']) {
    if (busy) return;
    setBusy(true);
    let r: Awaited<ReturnType<typeof window.tscore.decideScores>>;
    try {
      r = await window.tscore.decideScores({
        number: item.number,
        day: item.day,
        lap: item.lap,
        scores,
      });
    } finally {
      setBusy(false);
    }
    if (!r.ok) return props.onError(r.error);
    const { number, lap } = item;
    props.onSaved(r.value, (t) => t(again ? 'review.changed' : 'review.saved', { number, lap }), {
      action: again ? 'changed' : scores.some((s) => s.missed) ? 'missed' : 'decided',
      sections: scores.map((s) => s.section),
    });
  }
  function save() {
    if (again && changed.length === 0) return again.onKept();
    void decide(
      (again ? changed : sections).map((section) => ({ section, value: picked[section] ?? 0 })),
    );
  }

  // A card looked over again opens at the bottom of the screen: bring its buttons into view, once
  // it's drawn and again when its photo, then the close-up, make it taller. The focus goes to it.
  const looking = again !== undefined;
  const whole = photo?.whole;
  const straight = photo?.straight;
  useLayoutEffect(() => {
    if (looking) rowRef.current?.focus({ preventScroll: true });
  }, [looking]);
  useLayoutEffect(() => {
    if (looking) buttonsRef.current?.scrollIntoView({ block: 'nearest' });
  }, [looking, whole, straight]);

  /** Show a row, with the focus on it rather than on a button from the row before. */
  function show(i: number) {
    setAt(i);
    rowRef.current?.focus({ preventScroll: true });
  }
  function pick(value: number) {
    if (!row) return;
    const next = { ...picked, [row.section]: value };
    setPicked(next);
    show(rowAfter(sections, next, at));
  }

  // The keys: a score, Backspace for the row before, Enter to save. Never for a row whose
  // close-up isn't in view: the first press brings it there instead. The buttons and hints below
  // it may be cut off, as on a small window: the key still scores.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || busy || typingIn(e.target)) return;
    const on = e.target instanceof Element ? e.target : null;
    if (on?.closest('[role="dialog"], [role="menu"]')) return;
    const score = scoreForKey(e.key, values);
    const back = e.key === 'Backspace' && at > 0;
    // On a button, Enter presses that button.
    const enter = e.key === 'Enter' && ready && !on?.closest('button, a, input');
    const leave = again !== undefined && e.key === 'Escape';
    if (score === null && !back && !enter && !leave) return;
    e.preventDefault();
    if (leave) return again.onBack();
    const box = lookRef.current?.getBoundingClientRect();
    if (!box || box.top < 0 || box.bottom > window.innerHeight) {
      rowRef.current?.scrollIntoView({ block: 'center' });
      return;
    }
    if (score !== null) pick(score);
    else if (back) show(at - 1);
    else save();
  });
  useEffect(() => {
    if (!active) return;
    const keys = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [active]);

  const hint = { visibility: active ? 'visible' : 'hidden' } as const;
  return (
    <CardFrame item={item} photo={photo} onActivate={props.onActivate} plain={looking}>
      {props.showType && item.cardType && (
        <Text>{t('scan.readAs', { name: item.cardType.name })}</Text>
      )}
      <Text>
        {t(again ? 'review.scoresSaved' : 'review.readSoFar')}{' '}
        {item.scores.map((s, i) => (
          <Text key={i} span fw={700} mr={6}>
            {picked[i + 1] ?? s ?? '?'}
          </Text>
        ))}
      </Text>
      {many && (
        <Group gap="xs" role="group" aria-label={t('review.toDecide')}>
          {sections.map((section, i) => (
            <Button
              key={section}
              size="compact-md"
              variant={i === at ? 'light' : 'default'}
              aria-current={i === at}
              onClick={() => show(i)}
            >
              {t('review.sectionScore', { section, score: picked[section] ?? '?' })}
            </Button>
          ))}
        </Group>
      )}
      {row && (
        <Stack
          gap="xs"
          align="flex-start"
          ref={rowRef}
          tabIndex={-1}
          role="group"
          className="tscore-row-scores"
          aria-label={t('review.scoreFor', { section: row.section })}
        >
          <Stack gap="xs" w="100%" ref={lookRef}>
            <Text fw={600} aria-live="polite">
              {many && `${t('review.rowOf', { n: at + 1, count: sections.length })} `}
              {again
                ? t('review.sectionScored', {
                    section: row.section,
                    reason: t(reasonKey(row.reason)),
                    score: item.scores[row.section - 1] ?? '?',
                    time: clock(again.decidedAt),
                  })
                : t('review.section', {
                    section: row.section,
                    reason: t(reasonKey(row.reason)),
                  })}
            </Text>
            {photo?.straight && item.view && (
              <CloseUp src={photo.straight} view={item.view} section={row.section} />
            )}
          </Stack>
          <Group gap="xs" w="100%" maw={few ? 470 : undefined} wrap={few ? 'nowrap' : 'wrap'}>
            {values.map((v) => (
              <Button
                key={v}
                size="xl"
                fz="h2"
                // One line on the smallest window. A gate trial has twelve, on two or more.
                miw={few ? 0 : 60}
                flex={few ? 1 : undefined}
                px="sm"
                variant={picked[row.section] === v ? 'filled' : 'default'}
                aria-pressed={picked[row.section] === v}
                onClick={() => pick(v)}
              >
                {v}
              </Button>
            ))}
          </Group>
          {/* The keys go to one card. Its hints keep their room on the others: clicking a card
              must not move the button being clicked. */}
          <Text size="sm" c="dimmed" style={hint}>
            {again
              ? t(many ? 'review.keysAgainMany' : 'review.keysAgain')
              : ready
                ? t(many ? 'review.keysAllScored' : 'review.keysScored')
                : keysScore(values)
                  ? t(at > 0 ? 'review.keysBack' : 'review.keys')
                  : t('review.clickScore')}
          </Text>
        </Stack>
      )}
      <Group ref={buttonsRef}>
        <Button
          disabled={!ready}
          loading={busy}
          onClick={save}
          rightSection={<Kbd style={hint}>{t('keys.enter')}</Kbd>}
        >
          {again
            ? againWords(t, changed.length, sections, picked, again.hasNext)
            : t('review.save')}
        </Button>
        {again && (
          <Button
            variant="default"
            disabled={busy}
            onClick={again.onBack}
            rightSection={<Kbd style={hint}>{t('keys.esc')}</Kbd>}
          >
            {t('review.backToList')}
          </Button>
        )}
        {missed.length > 0 && (
          <Button
            color="yellow.5"
            c="black"
            leftSection={<WarningIcon />}
            disabled={busy}
            onClick={() =>
              void decide(
                missed.map((section) => ({
                  section,
                  value: missedSectionScore(item.sectionRule),
                  missed: true as const,
                })),
              )
            }
          >
            {t('review.scoreMissed', {
              count: missed.length,
              sections: sectionList(missed),
              score: missedSectionScore(item.sectionRule),
            })}
          </Button>
        )}
        {!again && (
          <DiscardButton
            item={item}
            onDiscarded={(next, words) =>
              props.onSaved(next, words, { action: 'discarded', sections: [] })
            }
            onError={props.onError}
          />
        )}
      </Group>
    </CardFrame>
  );
}

/** The scores the sections in doubt have now. */
function scoresOf(item: ReviewItem): Picked {
  return Object.fromEntries(
    item.sections.flatMap(({ section }) => {
      const v = item.scores[section - 1];
      return v === null || v === undefined ? [] : [[section, v]];
    }),
  );
}

/** What Enter does on a card looked over again: keep or change its score, and what's next. */
function againWords(
  t: TFunction,
  changed: number,
  sections: readonly number[],
  picked: Picked,
  hasNext: boolean,
): string {
  const [only] = sections;
  const one = sections.length === 1 && only !== undefined;
  const what = one
    ? t(changed ? 'review.changeOne' : 'review.keepOne', { score: picked[only] })
    : t(changed ? 'review.changeMany' : 'review.keepMany');
  return hasNext ? t('review.thenNext', { what }) : what;
}

/** One row of the straightened card, large, with the rows above and below it to compare. */
function CloseUp(props: { src: string; view: CardPhotoView; section: number }) {
  const { t } = useTranslation();
  const strip = closeUpOf(props.view, props.section);
  if (!strip) return null;
  const { width_mm: W, height_mm: H } = props.view.card;
  const pc = (mm: number) => `${(mm / strip.height) * 100}%`;
  return (
    <Box
      w={`min(100%, 470px, calc(214px * ${W / strip.height}))`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        aspectRatio: `${W} / ${strip.height}`,
        borderRadius: 8,
      }}
    >
      <img
        src={props.src}
        alt={t('review.closeUp', { section: props.section })}
        style={{ position: 'absolute', left: 0, width: '100%', height: pc(H), top: pc(-strip.top) }}
      />
      <div
        className="tscore-close-up-ring"
        style={{ left: 1, right: 1, top: pc(strip.row.top), height: pc(strip.row.height) }}
      />
    </Box>
  );
}

/**
 * Discard and re-scan (#228): after a confirmation, the card's scores are set aside (kept as
 * history, with an audit record) and it leaves the queue. Its photo stays. The scan desk then
 * takes that rider, day and lap as a new card.
 */
function DiscardButton(props: {
  item: ReviewItem;
  onDiscarded: (items: ReviewItem[], words: Words) => void;
  onError: (e: AppError) => void;
}) {
  const { t } = useTranslation();
  const { item } = props;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const where = { number: item.number, day: item.day, lap: item.lap };
  async function discard() {
    setBusy(true);
    const r = await window.tscore.discardCard(where);
    setBusy(false);
    setAsking(false);
    if (r.ok) props.onDiscarded(r.value, (t) => t('review.discarded', where));
    else props.onError(r.error);
  }
  return (
    <>
      <Button variant="default" onClick={() => setAsking(true)}>
        {t('review.discard')}
      </Button>
      <Modal
        opened={asking}
        onClose={() => setAsking(false)}
        title={t('review.discardTitle', where)}
        closeButtonProps={{ 'aria-label': t('review.discardClose') }}
      >
        <Stack gap="md">
          <Text>{t('review.discardWarning', where)}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAsking(false)}>
              {t('review.discardCancel')}
            </Button>
            <Button color="red" loading={busy} onClick={() => void discard()}>
              {t('review.discardConfirm')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
