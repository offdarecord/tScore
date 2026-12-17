import {
  Alert,
  Button,
  Group,
  NumberInput,
  Paper,
  Radio,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import type { CardProfile, MarkingStyle } from '@tscore/core';
import {
  cellMm,
  foundByPrint,
  howItsFound,
  LAYOUT_COLUMNS,
  matAround,
  practiceCard,
  profileFromBlank,
  setUpCard,
  setUpTurned,
  turnCorners,
  type CardSetup,
  type RetakeProblem,
  type RgbaImage,
} from '@tscore/vision';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, CardProfileInfo } from '../../../shared/ipc';
import { BackButton } from '../BackButton';
import { ErrorAlert } from '../ErrorAlert';
import { leftToRight, withColumn, withRows, type Placed } from './bubbles';
import { CardCapture } from './CardCapture';
import { CardBubbles } from './CardPictures';
import { keepCardType } from './keepCardType';
import { PlaceHowTo, PlaceSteps } from './PlaceHowTo';
import { cantFindItself } from './NotSelfFinding';
import { keepSetupPhoto, SaveSetupPhoto, setupReading } from './setupPhoto';
import { scoreDigits } from './scoreDigits';
import { ShareCardDialog } from './ShareCardDialog';
import { cardTypeId, columnProblems, idClash, picturesFrom, tunedFrom } from './teachLogic';
import { greyUrl } from './teachPictures';
import { TryMarkedCards, type Marked, type Tuned } from './TryMarkedCards';

type Rule = CardProfile['correction_rules'];

const STYLES: readonly MarkingStyle[] = ['punch', 'pen-hole', 'ink'];
const RULES: readonly Rule[] = ['inverse-all-but-one', 'none', 'crossed-out'];

const today = () => new Date().toISOString().slice(0, 10);

/** The blank card's picture, and what tScore found on it. */
interface Found {
  readonly frame: RgbaImage;
  readonly drawn: boolean;
  /** From a photo file, not the camera (#155). */
  readonly fromPhoto: boolean;
  readonly setup: CardSetup;
  readonly url: string;
}

/**
 * Add a card type from one photo of a blank card (#186), whatever its design (#445). tScore finds
 * the scores from the print and puts a bubble on each; the person drags any that are off, says
 * what each column scores and how observers mark it, and saves it on this one screen. Nobody
 * marks a corner or measures a card. Trying it on marked cards is an extra.
 */
export function CardFromPhoto(props: {
  onBack: () => void;
  /** Where Back goes, in words. */
  backTo?: string;
}) {
  const { onBack } = props;
  const { t } = useTranslation();
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState<RetakeProblem | null>(null);
  // Not on the black mat (#205): too light to use the photo, or only said.
  const [offMat, setOffMat] = useState<'refused' | 'warned' | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [name, setName] = useState('');
  const [style, setStyle] = useState<MarkingStyle>('punch');
  const [rule, setRule] = useState<Rule>('inverse-all-but-one');
  const [error, setError] = useState<AppError | null>(null);
  const [known, setKnown] = useState<CardProfileInfo[]>([]);
  const [saved, setSaved] = useState<CardProfileInfo | null>(null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The kept photo, offered to save when tScore couldn't read it all (#193). */
  const [photo, setPhoto] = useState<string | null>(null);
  // Marked cards tried on it, and the settings fitted to them.
  const [marked, setMarked] = useState<readonly Marked[]>([]);
  const [tuned, setTuned] = useState<Tuned | null>(null);
  const [trying, setTrying] = useState<CardProfile | null>(null);
  /** Counts pictures, so a photo kept late never shows against a newer one. */
  const taken = useRef(0);
  /** "How to place the circles": opens by itself the first time on this laptop. */
  const [howTo, setHowTo] = useState(false);
  const [howToFirst, setHowToFirst] = useState(false);
  useEffect(() => {
    void window.tscore.welcomeState().then((w) => setHowToFirst(w.placeHowTo));
  }, []);
  const howToOpen = howTo || (howToFirst && !!placed && !saved);
  function closeHowTo() {
    setHowTo(false);
    if (howToFirst) {
      setHowToFirst(false);
      void window.tscore.closePlaceHowTo();
    }
  }

  useEffect(() => {
    void window.tscore.cardProfiles().then((r) => r.ok && setKnown(r.value));
  }, [saved]);

  const say = useCallback((text: string) => setStatus(text), []);

  /** Where the bubbles start: what was found on the card. */
  function begin(f: Found, turned = false) {
    setFound(f);
    setPlaced({ rows: f.setup.rows, grid: f.setup.grid, columns: f.setup.columns });
    setMarked([]);
    setTuned(null);
    setStatus(
      t(turned ? 'photo.turned' : f.setup.start === 'found' ? 'photo.found' : 'photo.guessed'),
    );
  }

  function picture(shot: RgbaImage, drawn: boolean, camera: string | null, fromPhoto: boolean) {
    setError(null);
    setProblem(null);
    setOffMat(null);
    setPhoto(null);
    setFound(null);
    setPlaced(null);
    setStatus(t('photo.reading'));
    const n = ++taken.current;
    // Let the words show before the reading, which takes a moment.
    setTimeout(() => {
      const result = setUpCard(shot, scoreDigits());
      // The right way up, if the card was upside down in the photo.
      const { frame, turned, read, setup, retake } = result;
      // Every photo read is kept, whether the reading worked or not (#193).
      const kept = keepSetupPhoto(shot, setupReading(result, drawn, camera));
      const offerPhoto = () => void kept.then((file) => n === taken.current && setPhoto(file));
      // The area round the card must be the dark mat (#205). Too light, and the blank card's
      // picture would be spoiled: take it again.
      const c = setup?.corners ?? (read.ok ? read.layout.corners : read.found.corners);
      const mat = matAround(frame, c ? [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft] : null);
      // A photo file (#155) wasn't taken on the mat: it's straightened by its corners instead.
      if (mat.light && !fromPhoto) {
        setStatus('');
        setOffMat('refused');
        offerPhoto();
        return;
      }
      if (!mat.onMat && !fromPhoto) setOffMat('warned');
      if (!setup) {
        setStatus('');
        setProblem(retake);
        offerPhoto();
        return;
      }
      if (!read.ok) offerPhoto();
      setName(t('photo.defaultName', { rows: setup.rows }));
      begin({ frame, drawn, fromPhoto, setup, url: greyUrl(setup.straight) }, turned);
    }, 30);
  }

  /** The card was photographed upside down or sideways: a quarter turn, and look again. */
  function turn() {
    if (!found) return;
    const corners = turnCorners(found.setup.corners, 1);
    const setup = setUpTurned(found.frame, corners, scoreDigits());
    if (setup) begin({ ...found, setup, url: greyUrl(setup.straight) });
  }

  /** Move or change the scores: settings fitted to marked cards no longer stand. */
  function place(next: Placed) {
    setPlaced(next);
    setTuned(null);
  }

  const id = cardTypeId(name);
  const clash = idClash(id, known);
  const columns = placed?.columns ?? [];
  const cell = placed ? cellMm(style, placed) : 0;

  const problems =
    found && placed ? columnProblems({ ...placed, card: found.setup.card, cell_mm: cell }) : [];

  /** The card type as it stands, or null while something about it isn't right. */
  function make(): CardProfile | null {
    if (!found || !placed || problems.length) return null;
    const at = howItsFound(found.frame, found.setup, placed);
    const made = profileFromBlank(
      { card: found.setup.card, rows: placed.rows, grid: at.grid },
      {
        id,
        name: name.trim() || id,
        columns: leftToRight(placed.columns),
        marking_style: style,
        correction_rules: rule,
        locator: at.locator,
        cell_mm: cell,
      },
      { drawn: found.drawn, date: today() },
    );
    // Where its pictures came from (#155): a photo file's settings may not suit the camera.
    const blank = { drawn: found.drawn, photo: found.fromPhoto };
    const pictures = picturesFrom([blank, ...(tuned ? marked.map((m) => m.picture) : [])]);
    const drawn = found.drawn && (!tuned || marked.every((m) => m.picture.drawn));
    const tuned_from = tuned
      ? tunedFrom(tuned.check, drawn, today(), pictures)
      : { ...made.thresholds.tuned_from, ...(pictures && { pictures }) };
    const { frame, setup } = found;
    const findable =
      made.locator !== 'card-edges' || foundByPrint(frame, setup.straight, made, setup.corners);
    return {
      ...made,
      locator: findable ? made.locator : 'manual-corners',
      thresholds: {
        ...made.thresholds,
        ...(tuned && { mark: tuned.mark, confidence_gap: tuned.confidence_gap }),
        tuned_from,
      },
    };
  }

  async function save() {
    if (!found || busy) return;
    setError(null);
    setBusy(true);
    try {
      const profile = make();
      const r = await keepCardType(
        profile,
        found.setup.straight,
        !name.trim() ? 'name' : profile ? null : 'columns',
      );
      if (!r.ok) {
        setError(r.error);
        return;
      }
      const kept = r.value.profile;
      setSaved({ profile: kept, builtIn: false });
      const key = cantFindItself(kept)
        ? 'photo.savedTypedIn'
        : r.value.replaced
          ? 'teach.savedReplaced'
          : 'teach.saved';
      setStatus(t(key, { name: kept.name }));
    } finally {
      setBusy(false);
    }
  }

  if (trying && found) {
    return (
      <TryMarkedCards
        profile={trying}
        straight={found.setup.straight}
        columns={leftToRight(columns)}
        cellMm={cell}
        marked={marked}
        onMarked={setMarked}
        onBack={() => setTrying(null)}
        onUse={(fitted) => {
          setTuned(fitted);
          setTrying(null);
          setStatus(t('photo.fitted', { right: fitted.check.right, rows: fitted.check.rows }));
        }}
      />
    );
  }

  const setup = found?.setup;
  const bar = setup?.byColumn ? setup.grid.origin_x_mm : null;
  const inOrder = leftToRight(columns);
  // The scores not read from the print: all of them, or which columns (while they're as found).
  const guessed = setup?.guessed ?? [];
  const someRead = guessed.length < columns.length && columns.length === setup?.columns.length;
  const guess = !guessed.length
    ? null
    : someRead
      ? t('photo.someGuessed', {
          count: guessed.length,
          columns: guessed.map((i) => i + 1).join(', '),
        })
      : t('photo.notPattern');
  const before = inOrder.filter((c) => bar !== null && c.x_mm < bar).map((c) => c.score);
  const after = inOrder.filter((c) => bar === null || c.x_mm >= bar).map((c) => c.score);
  // The bar stands for the section column, between the boxes: not for one at the card's side.
  const scoreWords = [...before, ...(before.length && after.length ? ['|'] : []), ...after].join(
    ' ',
  );

  return (
    <Stack gap="lg" maw={1100}>
      <div>
        <BackButton onBack={onBack} to={props.backTo ?? t('teach.cardTypes')} />
        <Title order={2}>{t('photo.title')}</Title>
        <Text c="dimmed">{t('photo.intro')}</Text>
      </div>
      {!saved && (
        <Paper withBorder radius="md" p="lg" component="section" aria-label={t('photo.title')}>
          <CardCapture
            takeLabel={found ? t('photo.again') : t('photo.take')}
            drawLabel={t('photo.draw')}
            photoLabel={t('teach.usePhoto')}
            draw={() => practiceCard(0).frame}
            onPicture={picture}
            onStatus={say}
          />
        </Paper>
      )}
      {offMat && (
        <Alert color="yellow" role="alert">
          {t('scan.offMat')}
          {offMat === 'refused' && ` ${t('photo.offMatAgain')}`}
          {offMat === 'refused' && photo && <SaveSetupPhoto name={photo} />}
        </Alert>
      )}
      {problem && (
        <Alert color="yellow" role="alert">
          {t(`photo.problem.${problem}`)}
          {photo && <SaveSetupPhoto name={photo} />}
        </Alert>
      )}
      {setup && found && placed && (
        <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="photo-confirm">
          <Group align="flex-start" gap="lg" wrap="nowrap">
            <CardBubbles
              url={found.url}
              card={setup.card}
              placed={placed}
              cellMm={cell}
              label={t('photo.pictureAlt')}
              fixed={!!saved}
              onPlace={place}
            />
            <Stack gap="sm" style={{ minWidth: 0 }}>
              <Title order={3} size="h4" id="photo-confirm">
                {setup.start === 'found'
                  ? t('photo.summary', {
                      rows: placed.rows,
                      scores: scoreWords,
                      style: t(`photo.styleWord.${style}`),
                    })
                  : t('photo.place')}
              </Title>
              {!saved && (
                <Stack gap={6}>
                  <Text size="sm">{t('photo.dragHelp')}</Text>
                  <PlaceSteps rows={placed.rows} />
                  <Group>
                    <Button variant="default" size="xs" onClick={() => setHowTo(true)}>
                      {t('photo.showMeHow')}
                    </Button>
                  </Group>
                </Stack>
              )}
              {!setup.byColumn && !saved && (
                <Group>
                  <Button variant="default" size="xs" onClick={turn}>
                    {t('photo.turn')}
                  </Button>
                </Group>
              )}
              {photo && <SaveSetupPhoto name={photo} />}
              <TextInput
                label={t('photo.name')}
                maxLength={120}
                value={name}
                disabled={!!saved}
                onChange={(e) => setName(e.currentTarget.value)}
                {...(!name.trim() && { error: t('photo.noName') })}
              />
              <NumberInput
                label={t('photo.rows')}
                min={1}
                max={60}
                allowDecimal={false}
                clampBehavior="strict"
                value={placed.rows}
                w={120}
                disabled={!!saved}
                onChange={(v) => Number(v) >= 1 && place(withRows(placed, Number(v)))}
              />
              <div role="group" aria-label={t('photo.scores')}>
                <Text size="sm" fw={500} mb={4}>
                  {t('photo.scores')}
                </Text>
                <Group gap="xs" align="flex-start">
                  {columns.map((c, i) => (
                    <Stack key={i} gap={2} align="center">
                      <NumberInput
                        aria-label={t('photo.scoreOf', { n: i + 1 })}
                        min={0}
                        max={99}
                        allowDecimal={false}
                        value={c.score}
                        w={64}
                        disabled={!!saved}
                        onChange={(v) =>
                          place({
                            ...placed,
                            columns: columns.map((x, k) =>
                              k === i ? { ...x, score: v === '' ? NaN : Number(v) } : x,
                            ),
                          })
                        }
                      />
                      {!saved && (
                        <Button
                          size="compact-xs"
                          variant="subtle"
                          color="gray"
                          aria-label={t('photo.removeScoreN', { n: i + 1 })}
                          onClick={() =>
                            place({ ...placed, columns: columns.filter((_, k) => k !== i) })
                          }
                        >
                          {t('photo.removeScore')}
                        </Button>
                      )}
                    </Stack>
                  ))}
                  {!saved && columns.length < LAYOUT_COLUMNS.max && (
                    <Button variant="default" onClick={() => place(withColumn(placed, setup.card))}>
                      {t('photo.addScore')}
                    </Button>
                  )}
                </Group>
                {problems.map((p) => (
                  <Text key={p} size="sm" c="red" mt={4}>
                    {t(p)}
                  </Text>
                ))}
              </div>
              {guess && !saved && <Alert color="yellow">{guess}</Alert>}
              <div>
                <Text size="sm" fw={500} mb={4} id="photo-marking">
                  {t('photo.marking')}
                </Text>
                <SegmentedControl
                  aria-labelledby="photo-marking"
                  value={style}
                  disabled={!!saved}
                  onChange={(v) => {
                    setStyle(v as MarkingStyle);
                    setTuned(null);
                  }}
                  data={STYLES.map((s) => ({ value: s, label: t(`teach.style.${s}`) }))}
                />
              </div>
              <Radio.Group
                label={t('photo.corrections')}
                value={rule}
                onChange={(v) => {
                  setRule(v as Rule);
                  setTuned(null);
                }}
              >
                <Stack gap={4} mt={4}>
                  {RULES.map((r) => (
                    <Radio key={r} value={r} label={t(`teach.rule.${r}`)} disabled={!!saved} />
                  ))}
                </Stack>
              </Radio.Group>
              {clash === 'built-in' && !saved && (
                <Alert color="red">{t('teach.clashBuiltIn')}</Alert>
              )}
              {clash === 'replaces' && !saved && (
                <Alert color="yellow">{t('teach.clashReplaces')}</Alert>
              )}
              {!setup.byColumn && <Text size="sm">{t('photo.byPrint')}</Text>}
              <Text size="sm">{t('teach.saveDesk')}</Text>
              {!saved ? (
                <Group>
                  <Button
                    onClick={() => void save()}
                    loading={busy}
                    disabled={clash === 'built-in' || problems.length > 0}
                  >
                    {t('teach.save')}
                  </Button>
                  <Button
                    variant="default"
                    disabled={problems.length > 0}
                    onClick={() => setTrying(make())}
                  >
                    {t('photo.tryMarked')}
                  </Button>
                </Group>
              ) : (
                <Group>
                  <Button onClick={() => setSharing(true)}>{t('photo.share')}</Button>
                  <Button variant="default" onClick={onBack}>
                    {t('photo.done')}
                  </Button>
                </Group>
              )}
            </Stack>
          </Group>
        </Paper>
      )}
      <Text role="status" aria-live="polite" mih="1.5em">
        {status}
      </Text>
      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
      {saved && sharing && (
        <ShareCardDialog card={saved} opened onClose={() => setSharing(false)} />
      )}
      <PlaceHowTo opened={howToOpen} onClose={closeHowTo} />
    </Stack>
  );
}
