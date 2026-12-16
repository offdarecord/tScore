import {
  Alert,
  Button,
  Group,
  NativeSelect,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import type { CardProfile } from '@tscore/core';
import {
  blankReferenceFromStraight,
  cardByEdges,
  cardPrint,
  checkThresholds,
  cornersFit,
  cornersFromPose,
  findCardByPrint,
  guidesLookOff,
  practiceCard,
  outlined,
  proposeThresholds,
  readerProfile,
  readTeachCard,
  rowCentresMm,
  straightenCard,
  TEACH_MAX_CARDS,
  TEACH_MIN_CARDS,
  type CardCorners,
  type CardReading,
  type GreyImage,
  type RgbaImage,
  type RowReading,
  type TaughtCard,
  type TeachAnswer,
  type TeachCheck,
  type TeachColumn,
  type TeachVerdict,
} from '@tscore/vision';
import { useCallback, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { BackButton } from '../BackButton';
import { StepButtons } from '../StepButtons';
import { CardCapture } from './CardCapture';
import { ReadCardView } from './CardPictures';
import { greyUrl, rgbaUrl } from './teachPictures';

/** A marked card shown to tScore, and what the club says each row holds. */
export interface Marked {
  readonly picture: {
    readonly frame: RgbaImage;
    readonly url: string;
    readonly drawn: boolean;
    /** From a photo file, not the camera (#155). */
    readonly photo?: boolean;
  };
  /** Where the card is in its picture, for a card with no black column to find it by. */
  readonly corners?: CardCorners;
  /** undefined: not said yet. */
  readonly answers: readonly (TeachAnswer | undefined)[];
}

/** Reading settings fitted to marked cards, and how they read them. */
export interface Tuned {
  readonly mark: number;
  readonly confidence_gap: number;
  readonly check: TeachCheck;
}

const answerValue = (a: TeachAnswer | undefined) =>
  a === undefined ? '' : a === null ? 'none' : String(a);
const answerFrom = (v: string): TeachAnswer | undefined =>
  v === '' ? undefined : v === 'none' ? null : Number(v);

/**
 * Try a card type on marked cards (#107, #445), an extra nobody has to do: show tScore a few
 * marked cards and say what they hold, see how it reads them, and keep the reading settings that
 * suit them best. The cards and answers belong to the setup screen, so they're still here after
 * going back to move a bubble.
 */
export function TryMarkedCards(props: {
  /** The card type as it stands on the setup screen. */
  profile: CardProfile;
  straight: GreyImage;
  columns: readonly TeachColumn[];
  cellMm: number;
  marked: readonly Marked[];
  onMarked: Dispatch<SetStateAction<readonly Marked[]>>;
  onBack: () => void;
  onUse: (tuned: Tuned) => void;
}) {
  const { profile, straight, columns, cellMm, marked, onMarked: setMarked, onBack } = props;
  const { t } = useTranslation();
  const [step, setStep] = useState<'cards' | 'reads'>('cards');
  const [status, setStatus] = useState('');
  const [shownCard, setShownCard] = useState(0);
  // Adding the next card: the camera and drawn-card controls are open.
  const [adding, setAdding] = useState(false);
  // The card just taken out, so it can be put back.
  const [removed, setRemoved] = useState<{ card: Marked; index: number } | null>(null);
  const say = useCallback((text: string) => setStatus(text), []);

  const draft = useMemo(() => {
    const reader = readerProfile(profile);
    return {
      reader,
      reference: blankReferenceFromStraight(straight, profile, reader),
      print: profile.locator === 'card-edges' ? cardPrint(straight, profile) : null,
    };
  }, [profile, straight]);

  // Each marked card, read against the blank card.
  const reads = useMemo(
    () =>
      marked.map((m): CardReading | null => {
        const r = readTeachCard(m.picture.frame, profile, draft.reference, m.corners);
        return r.ok ? r.card : null;
      }),
    [marked, draft, profile],
  );
  const readings = useMemo(() => reads.map((r) => r?.rows ?? null), [reads]);

  // The card shown, straightened as it was read (#180).
  const shownRead = useMemo(() => {
    const m = marked[shownCard];
    const read = reads[shownCard];
    if (!m || !read) return null;
    const corners = m.corners ?? cornersFromPose(read.pose, profile);
    const img = corners && straightenCard(m.picture.frame, corners, profile.card);
    if (!img) return null;
    return {
      url: greyUrl(img),
      rowCentres: rowCentresMm(read.pose, profile),
      marks: read.rows.map((r) => r.punched),
    };
  }, [marked, reads, shownCard, profile]);

  const taught = useMemo(
    () =>
      marked.flatMap((m, i): TaughtCard[] => {
        const rs = readings[i];
        if (!rs) return [];
        return [
          { darkness: rs.map((r) => r.darkness), answers: rs.map((_, k) => m.answers[k] ?? null) },
        ];
      }),
    [marked, readings],
  );
  const answered = marked.map((m, i) => {
    const rs = readings[i];
    return !!rs && rs.every((_, k) => m.answers[k] !== undefined);
  });
  const allAnswered = answered.every(Boolean);
  const proposal = useMemo(
    () =>
      taught.length >= TEACH_MIN_CARDS
        ? proposeThresholds(taught, draft.reader, profile.marking_style)
        : null,
    [draft, profile, taught],
  );
  const check = proposal && checkThresholds(taught, draft.reader, proposal);
  // Too few rows read right even with the best thresholds: the bubbles probably don't sit on
  // the card (#180).
  const guidesOff = proposal && guidesLookOff(proposal.check) ? proposal.check : null;

  const ready = taught.length >= TEACH_MIN_CARDS && taught.length === marked.length && allAnswered;

  function addMarked(frame: RgbaImage, drawn: boolean, _camera: string | null, photo: boolean) {
    // A card with no black column is found as the scan desk will find it (#130), or by its
    // outline alone when the desk can't.
    let corners: CardCorners | undefined;
    if (profile.locator !== 'black-column') {
      const { grey, outlines } = outlined(frame);
      const at = draft.print ? findCardByPrint(grey, outlines, draft.print) : cardByEdges(frame);
      corners = at ?? undefined;
      if (!corners || !cornersFit(corners, profile.card, frame)) {
        say(t('teach.cantRead.NO_CARD'));
        return;
      }
    }
    const r = readTeachCard(frame, profile, draft.reference, corners);
    if (!r.ok) {
      say(t(`teach.cantRead.${r.reason}`));
      return;
    }
    const answers = r.card.rows.map((row: RowReading) =>
      row.value !== null ? row.value : row.flag === 'NO_PUNCH' ? null : undefined,
    );
    const picture = { frame, url: rgbaUrl(frame), drawn, photo };
    const n = marked.length + 1;
    setMarked([...marked, { picture, ...(corners && { corners }), answers }]);
    setShownCard(n - 1);
    setAdding(false);
    setRemoved(null);
    const unsure = answers.filter((a) => a === undefined).length;
    say(unsure ? t('teach.cardAddedUnsure', { n, count: unsure }) : t('teach.cardAdded', { n }));
  }

  function setAnswer(cardIndex: number, row: number, value: TeachAnswer | undefined) {
    setMarked((all) =>
      all.map((m, i) =>
        i === cardIndex
          ? {
              ...m,
              answers: rowsOf(m.answers, profile.rows).map((a, k) => (k === row ? value : a)),
            }
          : m,
      ),
    );
  }

  /** Take a card out. Only the card: the screen stays on this step (#179). */
  function removeCard(index: number) {
    const card = marked[index];
    if (!card) return;
    setMarked(marked.filter((_, i) => i !== index));
    setRemoved({ card, index });
    setShownCard(Math.max(0, Math.min(index, marked.length - 2)));
    say(t('teach.cardRemoved', { n: index + 1 }));
  }

  function undoRemove() {
    if (!removed) return;
    const { card, index } = removed;
    setMarked((all) => [...all.slice(0, index), card, ...all.slice(index)]);
    setShownCard(index);
    setRemoved(null);
    say(t('teach.cardBack', { n: index + 1 }));
  }

  function go(to: 'cards' | 'reads') {
    setStatus('');
    setRemoved(null);
    setAdding(false);
    setStep(to);
  }

  // The camera and drawn-card controls for the next card: open for the first card, then on asking.
  const capturing = marked.length < TEACH_MAX_CARDS && (marked.length === 0 || adding);

  const scoreOptions = [
    { value: '', label: t('teach.answerChoose') },
    { value: 'none', label: t('teach.answerNone') },
    ...columns.map((c) => ({ value: String(c.score), label: String(c.score) })),
  ];

  return (
    <Stack gap="lg" maw={1100}>
      <div>
        <BackButton onBack={onBack} to={t('teach.backTo')} />
        <Title order={2}>{t('teach.title')}</Title>
        <Text c="dimmed">{t('teach.intro')}</Text>
      </div>
      <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="teach-step">
        <Title order={3} size="h4" id="teach-step" mb="sm">
          {t(step === 'cards' ? 'teach.cards' : 'teach.howItReads')}
        </Title>
        {step === 'cards' ? (
          <Stack gap="sm">
            <Text>{t('teach.cardsIntro', { min: TEACH_MIN_CARDS, max: TEACH_MAX_CARDS })}</Text>
            {marked.length > 0 && (
              <Group gap="sm" align="center">
                <CardChooser
                  count={marked.length}
                  shown={capturing ? -1 : shownCard}
                  done={answered}
                  onShow={(n) => {
                    setAdding(false);
                    setShownCard(n);
                  }}
                />
                {!capturing && marked.length < TEACH_MAX_CARDS && (
                  <Button
                    size="xs"
                    variant={ready ? 'default' : 'filled'}
                    onClick={() => {
                      setRemoved(null);
                      setAdding(true);
                    }}
                  >
                    {marked.length < TEACH_MIN_CARDS
                      ? t('teach.addCardOf', { n: marked.length + 1, min: TEACH_MIN_CARDS })
                      : t('teach.addCardUpTo', { n: marked.length + 1, max: TEACH_MAX_CARDS })}
                  </Button>
                )}
              </Group>
            )}
            {removed && (
              <Group gap="sm">
                <Text size="sm">{t('teach.cardRemoved', { n: removed.index + 1 })}</Text>
                <Button size="xs" variant="default" onClick={undoRemove}>
                  {t('teach.undo')}
                </Button>
              </Group>
            )}
            {capturing && (
              <Stack gap="xs">
                <Text fw={600}>{t('teach.addingCard', { n: marked.length + 1 })}</Text>
                <CardCapture
                  takeLabel={t('teach.takeMarked')}
                  drawLabel={t('teach.drawMarked')}
                  draw={() =>
                    practiceCard(
                      marked.length + 1,
                      profile.marking_style,
                      profile.correction_rules === 'inverse-all-but-one',
                    ).frame
                  }
                  photoLabel={t('teach.usePhoto')}
                  onPicture={addMarked}
                  onStatus={say}
                />
                {marked.length > 0 && (
                  <Group>
                    <Button
                      size="xs"
                      variant="subtle"
                      color="gray"
                      onClick={() => setAdding(false)}
                    >
                      {t('teach.stopAdding')}
                    </Button>
                  </Group>
                )}
              </Stack>
            )}
            {!capturing && marked[shownCard] && (
              <Group align="flex-start" gap="lg" wrap="nowrap">
                {shownRead ? (
                  <Stack gap={4} maw={320}>
                    <ReadCardView
                      url={shownRead.url}
                      card={profile.card}
                      rowCentres={shownRead.rowCentres}
                      columns={columns}
                      cellMm={cellMm}
                      marks={shownRead.marks}
                      label={t('teach.readAlt', { n: shownCard + 1 })}
                    />
                    <Text size="xs" c="dimmed">
                      {t('teach.readKey')}
                    </Text>
                  </Stack>
                ) : (
                  <img
                    src={marked[shownCard].picture.url}
                    alt={t('teach.markedAlt', { n: shownCard + 1 })}
                    style={{ maxHeight: 420, maxWidth: 300, objectFit: 'contain' }}
                  />
                )}
                <Stack gap="xs">
                  <Text size="sm">{t('teach.answersIntro')}</Text>
                  {readings[shownCard] ? (
                    <Table>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>{t('teach.section')}</Table.Th>
                          <Table.Th>{t('teach.holds')}</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {readings[shownCard].map((_, k) => (
                          <Table.Tr key={k}>
                            <Table.Td>{k + 1}</Table.Td>
                            <Table.Td>
                              <NativeSelect
                                aria-label={t('teach.holdsOf', {
                                  card: shownCard + 1,
                                  section: k + 1,
                                })}
                                size="xs"
                                data={scoreOptions}
                                value={answerValue(marked[shownCard]?.answers[k])}
                                onChange={(e) =>
                                  setAnswer(shownCard, k, answerFrom(e.currentTarget.value))
                                }
                              />
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  ) : (
                    <Text c="red">{t('teach.cardUnreadable')}</Text>
                  )}
                  <Group>
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
                      onClick={() => removeCard(shownCard)}
                    >
                      {t('teach.removeCard')}
                    </Button>
                  </Group>
                </Stack>
              </Group>
            )}
            {marked.length > 0 && marked.length < TEACH_MIN_CARDS && (
              <Text size="sm">
                {t('teach.moreCards', { count: TEACH_MIN_CARDS - marked.length })}
              </Text>
            )}
            {marked.length >= TEACH_MIN_CARDS && !allAnswered && (
              <Text size="sm">{t('teach.answerAll')}</Text>
            )}
          </Stack>
        ) : (
          check && (
            <Stack gap="sm">
              <Alert color={check.wrong ? 'red' : check.toPerson ? 'yellow' : 'green'}>
                <Text>
                  {t('teach.checkSummary', {
                    right: check.right,
                    rows: check.rows,
                    person: check.toPerson,
                    wrong: check.wrong,
                    cards: check.cards,
                  })}
                </Text>
                <Text size="sm">
                  {t('teach.leastMargin', { margin: Math.round(check.leastMargin * 100) })}
                </Text>
                {check.wrong > 0 && <Text size="sm">{t('teach.someWrong')}</Text>}
              </Alert>
              {guidesOff && (
                <GuidesOff right={guidesOff.right} rows={guidesOff.rows} onBack={onBack} />
              )}
              <CardChooser count={check.readings.length} shown={shownCard} onShow={setShownCard} />
              {check.readings[shownCard] && (
                <Table maw={620}>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>{t('teach.section')}</Table.Th>
                      <Table.Th>{t('teach.holds')}</Table.Th>
                      <Table.Th>{t('teach.read')}</Table.Th>
                      <Table.Th>{t('teach.result')}</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {check.readings[shownCard].map((row) => (
                      <Table.Tr key={row.reading.section}>
                        <Table.Td>{row.reading.section}</Table.Td>
                        <Table.Td>
                          {row.answer === null ? t('teach.answerNone') : row.answer}
                        </Table.Td>
                        <Table.Td>
                          {row.reading.value !== null
                            ? row.reading.value
                            : t(`teach.flag.${row.reading.flag ?? 'LOW_CONF'}`)}
                        </Table.Td>
                        <Table.Td>
                          <Verdict verdict={row.verdict} />
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Stack>
          )
        )}
      </Paper>
      <Text role="status" aria-live="polite" mih="1.5em">
        {status}
      </Text>
      <StepButtons
        onPrevious={() => go('cards')}
        previousDisabled={step === 'cards'}
        {...(step === 'cards' && { onNext: () => go('reads'), nextDisabled: !ready })}
      >
        {step === 'reads' && proposal && check && (
          <Button
            onClick={() =>
              props.onUse({ mark: proposal.mark, confidence_gap: proposal.confidence_gap, check })
            }
          >
            {t('teach.useSettings')}
          </Button>
        )}
      </StepButtons>
    </Stack>
  );
}

/** A card's answers, one per row. */
function rowsOf<T>(xs: readonly T[], n: number): (T | undefined)[] {
  return Array.from({ length: Math.max(n, xs.length) }, (_, i) => xs[i]);
}

/**
 * The marked cards as chips. With `done`, a tick shows each card whose rows are all answered
 * (said in words too, for a screen reader).
 */
function CardChooser(props: {
  count: number;
  shown: number;
  done?: readonly boolean[];
  onShow: (n: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <Group gap="xs" role="group" aria-label={t('teach.cards')}>
      {Array.from({ length: props.count }, (_, i) => {
        const done = props.done?.[i];
        return (
          <Button
            key={i}
            size="xs"
            radius="xl"
            variant={i === props.shown ? 'filled' : 'default'}
            aria-pressed={i === props.shown}
            {...(done !== undefined && {
              'aria-label': t(done ? 'teach.cardNDone' : 'teach.cardNOpen', { n: i + 1 }),
            })}
            onClick={() => props.onShow(i)}
          >
            {t('teach.cardN', { n: i + 1 })}
            {done && <span aria-hidden="true">&nbsp;✓</span>}
          </Button>
        );
      })}
    </Group>
  );
}

function Verdict({ verdict }: { verdict: TeachVerdict }) {
  const { t } = useTranslation();
  // In words, not colour alone; a row read wrong stands out in bold.
  return (
    <Text size="sm" fw={verdict === 'right' ? 400 : 700}>
      {t(`teach.verdict.${verdict}`)}
    </Text>
  );
}

/** Too few rows read right: the guides most likely don't line up with the card (#180). */
function GuidesOff(props: { right: number; rows: number; onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <Alert color="red" title={t('teach.guidesOffTitle')}>
      <Stack gap="xs" align="flex-start">
        <Text size="sm">
          {t('teach.guidesOff', {
            right: props.right,
            rows: props.rows,
            percent: Math.round((props.right / Math.max(props.rows, 1)) * 100),
          })}
        </Text>
        <Button variant="default" size="xs" onClick={props.onBack}>
          {t('teach.backToBubbles')}
        </Button>
      </Stack>
    </Alert>
  );
}
