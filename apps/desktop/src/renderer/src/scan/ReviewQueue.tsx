import {
  Button,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { acceptedCardTypes } from '@tscore/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { riderFoundWords } from './riderFound';
import type {
  AppError,
  CardPhotoView,
  DecideScores,
  OpenEvent,
  ReviewItem,
} from '../../../shared/ipc';
import type { CardToEnter } from '../cards/ManualEntry';
import { ErrorAlert } from '../ErrorAlert';
import { MISSED_SCORE } from '../../../shared/ipc';
import { WarningIcon } from './AlreadySaved';
import { straightenPhoto } from './reviewPhoto';
import { sectionList } from './scanLogic';
import './reviewPhoto.css';

const REASONS: Record<
  string,
  'review.noPunch' | 'review.multiPunch' | 'review.lowConf' | 'review.edgeDamaged'
> = {
  NO_PUNCH: 'review.noPunch',
  MULTI_PUNCH: 'review.multiPunch',
  LOW_CONF: 'review.lowConf',
  EDGE_DAMAGED: 'review.edgeDamaged',
};

/**
 * Review queue: scanned cards with sections the reader couldn't decide. Look at the photo (or
 * the card itself), pick each score, and save. Results stay provisional until the queue is empty.
 * Each card offers the scores its card type can hold (#150).
 */
export function ReviewQueue({
  event,
  scoreValues,
  onManualEntry,
}: {
  event: OpenEvent;
  scoreValues?: readonly number[];
  /**
   * Go to Manual entry, for a card that's easier typed in than decided here: with the card, for
   * one the scan desk couldn't read (#207).
   */
  onManualEntry?: (card?: CardToEnter) => void;
}) {
  const { t } = useTranslation();
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    void window.tscore.reviewQueue().then((r) => (r.ok ? setItems(r.value) : setError(r.error)));
  }, [event]);

  if (!items) return error ? <ErrorAlert error={error} /> : null;

  return (
    <Stack gap="lg" maw={1300}>
      <div>
        <Title order={2}>{t('review.title')}</Title>
        <Text c="dimmed">{t('review.intro')}</Text>
      </div>
      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
      {saved && (
        <Text role="status" fw={700}>
          {saved}
        </Text>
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
              onDiscarded={(next, words) => {
                setItems(next);
                setSaved(words);
              }}
              onError={setError}
            />
          ) : (
            <ReviewCard
              key={`${item.number}-${item.day}-${item.lap}`}
              item={item}
              values={scoreValues ?? item.scoreValues}
              showType={acceptedCardTypes(event.setup.event).length > 1}
              onSaved={(next, words) => {
                setItems(next);
                setSaved(words);
              }}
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
    </Stack>
  );
}

/**
 * The card's photo (#227): the card itself, straightened out of the frame, with the rows in
 * question ringed. Click it to see it large. A card scanned before 0.9.0 (or not read at all)
 * shows the whole photo.
 */
function Photo({ item }: { item: ReviewItem }) {
  const { t } = useTranslation();
  const [photo, setPhoto] = useState<string | null>(null);
  const [straight, setStraight] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [whole, setWhole] = useState(false);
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
  if (!photo) {
    return (
      <Text c="dimmed" w={300}>
        {t('review.noPhoto')}
      </Text>
    );
  }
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
        {t(straight && marked.length ? 'review.photoHintRinged' : 'review.photoHint')}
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
    <div style={{ position: 'relative', display: 'inline-block', paddingLeft: 30 }}>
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
              left: 30 - 4,
              right: -4,
              top: `calc(${(row.top / H) * 100}% - 3px)`,
              height: `calc(${((row.bottom - row.top) / H) * 100}% + 6px)`,
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * A card the scan desk couldn't read (#207): its photo, and Enter by hand, which opens it on
 * Manual entry. Saving its scores there clears it from the queue.
 */
/** How the desk found the card's rider (#313); nothing for a card scanned before 0.9.4. */
function RiderFoundLine({ item }: { item: ReviewItem }) {
  const words = riderFoundWords(item.rider);
  return words ? (
    <Text size="sm" c="dimmed" mt={-8}>
      {words}
    </Text>
  ) : null;
}

function UnreadCard(props: {
  item: ReviewItem;
  onEnter?: (card: CardToEnter) => void;
  onDiscarded: (items: ReviewItem[], words: string) => void;
  onError: (e: AppError) => void;
}) {
  const { t } = useTranslation();
  const { item } = props;
  const label = t('review.label', {
    number: item.number,
    name: item.name ? t('review.labelName', { name: item.name }) : '',
    class: item.className,
    day: item.day,
    lap: item.lap,
  });
  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-label={label}>
      <Group align="flex-start" gap="lg" wrap="nowrap">
        <Photo item={item} />
        <Stack gap="sm" style={{ flex: 1 }}>
          <Title order={3} size="h4">
            {label}
          </Title>
          <RiderFoundLine item={item} />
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
        </Stack>
      </Group>
    </Paper>
  );
}

function ReviewCard(props: {
  item: ReviewItem;
  values: readonly number[];
  /** Say which card type it was read as (the event accepts more than one). */
  showType: boolean;
  onSaved: (items: ReviewItem[], words: string) => void;
  onError: (e: AppError) => void;
}) {
  const { t } = useTranslation();
  const { item } = props;
  const [picked, setPicked] = useState<Record<number, string>>({});

  const ready = item.sections.every((s) => picked[s.section] !== undefined);
  // Every undecided section has no punch at all: the desk may score them as missed (#291).
  const missed = item.sections.every((s) => s.reason === 'NO_PUNCH')
    ? item.sections.map((s) => s.section)
    : [];
  const decide = (scores: DecideScores['scores']) =>
    void window.tscore
      .decideScores({ number: item.number, day: item.day, lap: item.lap, scores })
      .then((r) =>
        r.ok
          ? props.onSaved(r.value, t('review.saved', { number: item.number, lap: item.lap }))
          : props.onError(r.error),
      );
  const label = t('review.label', {
    number: item.number,
    name: item.name ? t('review.labelName', { name: item.name }) : '',
    class: item.className,
    day: item.day,
    lap: item.lap,
  });

  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-label={label}>
      <Group align="flex-start" gap="lg" wrap="nowrap">
        <Photo item={item} />
        <Stack gap="sm" style={{ flex: 1 }}>
          <Title order={3} size="h4">
            {label}
          </Title>
          <RiderFoundLine item={item} />
          {props.showType && item.cardType && (
            <Text>{t('scan.readAs', { name: item.cardType.name })}</Text>
          )}
          <Text>
            {t('review.readSoFar')}{' '}
            {item.scores.map((s, i) => (
              <Text key={i} span fw={700} mr={6}>
                {s ?? '?'}
              </Text>
            ))}
          </Text>
          {item.sections.map((s) => (
            <div key={s.section}>
              <Text fw={600}>
                {t('review.section', {
                  section: s.section,
                  reason: t(REASONS[s.reason ?? ''] ?? 'review.notDecided'),
                })}
              </Text>
              <SegmentedControl
                aria-label={t('review.scoreFor', { section: s.section })}
                value={picked[s.section] ?? ''}
                onChange={(v) => setPicked((p) => ({ ...p, [s.section]: v }))}
                data={props.values.map((v) => ({ value: String(v), label: String(v) }))}
              />
            </div>
          ))}
          <Group>
            <Button
              disabled={!ready}
              onClick={() =>
                decide(
                  item.sections.map((s) => ({
                    section: s.section,
                    value: Number(picked[s.section]),
                  })),
                )
              }
            >
              {t('review.save')}
            </Button>
            {missed.length > 0 && (
              <Button
                color="yellow.5"
                c="black"
                leftSection={<WarningIcon />}
                onClick={() =>
                  decide(
                    missed.map((section) => ({
                      section,
                      value: MISSED_SCORE,
                      missed: true as const,
                    })),
                  )
                }
              >
                {t('review.scoreMissed', { count: missed.length, sections: sectionList(missed) })}
              </Button>
            )}
            <DiscardButton item={item} onDiscarded={props.onSaved} onError={props.onError} />
          </Group>
        </Stack>
      </Group>
    </Paper>
  );
}

/**
 * Discard and re-scan (#228): after a confirmation, the card's scores are set aside (kept as
 * history, with an audit record) and it leaves the queue. Its photo stays. The scan desk then
 * takes that rider, day and lap as a new card.
 */
function DiscardButton(props: {
  item: ReviewItem;
  onDiscarded: (items: ReviewItem[], words: string) => void;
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
    if (r.ok) props.onDiscarded(r.value, t('review.discarded', where));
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
