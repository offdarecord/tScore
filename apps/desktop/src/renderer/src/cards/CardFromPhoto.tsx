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
  CELL_MM,
  matAround,
  practiceCard,
  profileFromBlank,
  readBlankLayout,
  retakePhoto,
  type BlankLayout,
  type BlankLayoutProblem,
  type RgbaImage,
} from '@tscore/vision';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, CardProfileInfo } from '../../../shared/ipc';
import { BackButton } from '../BackButton';
import { ErrorAlert } from '../ErrorAlert';
import { CardCapture } from './CardCapture';
import { FoundLayoutView } from './CardGuides';
import { keepCardType } from './keepCardType';
import { keepSetupPhoto, SaveSetupPhoto, setupReading } from './setupPhoto';
import { ShareCardDialog } from './ShareCardDialog';
import type { TeachStart } from './TeachCard';
import { cardTypeId, idClash, picturesFrom } from './teachLogic';
import { greyUrl } from './teachPictures';

type Rule = CardProfile['correction_rules'];

const STYLES: readonly MarkingStyle[] = ['punch', 'pen-hole', 'ink'];
const RULES: readonly Rule[] = ['inverse-all-but-one', 'none', 'crossed-out'];

/** The blank card read, and what the person has chosen on the confirmation screen. */
interface Found {
  readonly frame: RgbaImage;
  readonly drawn: boolean;
  /** From a photo file, not the camera (#155). */
  readonly fromPhoto: boolean;
  readonly layout: BlankLayout;
  readonly url: string;
}

/**
 * Add a card type from one photo of a blank card (#186). tScore reads the layout from the print
 * (rows, score boxes, the card's shape: a photo can't measure millimetres, #194) and shows it on
 * one screen to confirm. Yes saves it,
 * always assisted; Not quite, or a card whose layout can't be read, opens Teach a card with
 * everything found so far.
 */
export function CardFromPhoto(props: {
  onBack: () => void;
  onTeach: (start: TeachStart) => void;
  /** Where Back goes, in words. */
  backTo?: string;
}) {
  const { onBack, onTeach } = props;
  const { t } = useTranslation();
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState<BlankLayoutProblem | null>(null);
  // Not on the black mat (#205): too light to use the photo, or only said.
  const [offMat, setOffMat] = useState<'refused' | 'warned' | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [name, setName] = useState('');
  const [scores, setScores] = useState<(number | string)[]>([]);
  const [style, setStyle] = useState<MarkingStyle>('punch');
  const [rule, setRule] = useState<Rule>('inverse-all-but-one');
  const [error, setError] = useState<AppError | null>(null);
  const [known, setKnown] = useState<CardProfileInfo[]>([]);
  const [saved, setSaved] = useState<{ info: CardProfileInfo; replaced: boolean } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The kept photo the problem shown was read from (#193). */
  const [photo, setPhoto] = useState<string | null>(null);
  /** Counts pictures, so a photo kept late never shows against a newer one. */
  const taken = useRef(0);

  useEffect(() => {
    void window.tscore.cardProfiles().then((r) => r.ok && setKnown(r.value));
  }, [saved]);

  const say = useCallback((text: string) => setStatus(text), []);

  function picture(frame: RgbaImage, drawn: boolean, camera: string | null, fromPhoto: boolean) {
    setError(null);
    setProblem(null);
    setOffMat(null);
    setPhoto(null);
    setFound(null);
    setStatus(t('photo.reading'));
    const n = ++taken.current;
    // Let the words show before the reading, which takes a moment.
    setTimeout(() => {
      const r = readBlankLayout(frame);
      // Every photo read is kept, whether the reading worked or not (#193).
      const kept = keepSetupPhoto(frame, setupReading(frame, drawn, camera, r));
      // The area round the card must be the dark mat (#205). Too light, and the blank card's
      // picture would be spoiled: take it again.
      const c = r.ok ? r.layout.corners : r.found.corners;
      const mat = matAround(frame, c ? [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft] : null);
      // A photo file (#155) wasn't taken on the mat: it's straightened by its corners instead.
      if (mat.light && !fromPhoto) {
        setStatus('');
        setOffMat('refused');
        void kept.then((name) => n === taken.current && setPhoto(name));
        return;
      }
      if (!mat.onMat && !fromPhoto) setOffMat('warned');
      if (r.ok) {
        const l = r.layout;
        setFound({ frame, drawn, fromPhoto, layout: l, url: greyUrl(l.straight) });
        setScores(l.columns.map((c) => c.score));
        setName(t('photo.defaultName', { rows: l.rows }));
        setStatus(t('photo.found'));
        return;
      }
      if (retakePhoto(r.problem)) {
        setStatus('');
        setProblem(r.problem);
        void kept.then((name) => n === taken.current && setPhoto(name));
        return;
      }
      // The layout can't be read: Teach a card takes over with what was found, once the photo
      // is kept, so it can offer to save it.
      void kept.then((name) => {
        if (n !== taken.current) return;
        setStatus('');
        onTeach({
          frame,
          drawn,
          fromPhoto,
          ...(r.found.corners && { corners: r.found.corners }),
          ...(r.found.card && { card: r.found.card }),
          ...(r.found.rows && { rows: r.found.rows }),
          ...(r.found.grid && { grid: r.found.grid }),
          notice: t(`photo.problem.${r.problem}`),
          ...(name && { photo: name }),
        });
      });
    }, 30);
  }

  const columns =
    found?.layout.columns.map((c, i) => ({ ...c, score: Number(scores[i] ?? c.score) })) ?? [];
  const values = columns.map((c) => c.score);
  const scoresOk =
    values.every((v) => Number.isInteger(v) && v >= 0 && v <= 99) &&
    new Set(values).size === values.length;
  const id = cardTypeId(name);
  const clash = idClash(id, known);
  const left = found ? columns.filter((c) => c.x_mm < found.layout.grid.origin_x_mm) : [];
  const right = found ? columns.filter((c) => c.x_mm >= found.layout.grid.origin_x_mm) : [];
  // The bar stands for the section column, between the boxes: not for one at the card's side.
  const bar = left.length && right.length ? ['|'] : [];
  const scoreWords = [...left.map((c) => c.score), ...bar, ...right.map((c) => c.score)].join(' ');

  function notQuite() {
    if (!found) return;
    const l = found.layout;
    onTeach({
      frame: found.frame,
      drawn: found.drawn,
      fromPhoto: found.fromPhoto,
      corners: l.corners,
      name: name.trim(),
      card: l.card,
      rows: l.rows,
      grid: l.grid,
      columns,
      style,
      rule,
      notice: t('teach.notQuite'),
    });
  }

  async function yes() {
    if (!found || busy) return;
    setError(null);
    setBusy(true);
    try {
      const ready = scoresOk && !!name.trim();
      const made = ready
        ? profileFromBlank(
            found.layout,
            { id, name: name.trim(), columns, marking_style: style, correction_rules: rule },
            { drawn: found.drawn, date: new Date().toISOString().slice(0, 10) },
          )
        : null;
      // Where its picture came from (#155): a photo file's thresholds may not suit the camera.
      const pictures = picturesFrom([{ drawn: found.drawn, photo: found.fromPhoto }]);
      const profile =
        made && pictures
          ? {
              ...made,
              thresholds: {
                ...made.thresholds,
                tuned_from: { ...made.thresholds.tuned_from, pictures },
              },
            }
          : made;
      const r = await keepCardType(
        profile,
        found.layout.straight,
        !name.trim() ? 'name' : ready ? null : 'columns',
      );
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setSaved({ info: { profile: r.value.profile, builtIn: false }, replaced: r.value.replaced });
      setStatus(
        t(r.value.replaced ? 'teach.savedReplaced' : 'teach.saved', {
          name: r.value.profile.name,
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  const l = found?.layout;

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
      {l && found && (
        <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="photo-confirm">
          <Group align="flex-start" gap="lg" wrap="nowrap">
            <FoundLayoutView
              url={found.url}
              card={l.card}
              rows={l.rows}
              grid={l.grid}
              columns={columns}
              cellMm={CELL_MM[style]}
              label={t('photo.pictureAlt')}
            />
            <Stack gap="sm" style={{ minWidth: 0 }}>
              <Title order={3} size="h4" id="photo-confirm">
                {t('photo.summary', {
                  rows: l.rows,
                  scores: scoreWords,
                  style: t(`photo.styleWord.${style}`),
                })}
              </Title>
              <Text size="sm">
                {t('photo.size', { ratio: (l.card.height_mm / l.card.width_mm).toFixed(1) })}
              </Text>
              {!l.pattern && <Alert color="yellow">{t('photo.notPattern')}</Alert>}
              <TextInput
                label={t('photo.name')}
                maxLength={120}
                value={name}
                disabled={!!saved}
                onChange={(e) => setName(e.currentTarget.value)}
                {...(!name.trim() && { error: t('photo.noName') })}
              />
              <div role="group" aria-label={t('photo.scores')}>
                <Text size="sm" fw={500} mb={4}>
                  {t('photo.scores')}
                </Text>
                <Group gap="xs">
                  {columns.map((c, i) => (
                    <NumberInput
                      key={i}
                      aria-label={t('photo.scoreOf', { n: i + 1 })}
                      min={0}
                      max={99}
                      allowDecimal={false}
                      value={scores[i] ?? c.score}
                      w={64}
                      disabled={!!saved}
                      onChange={(v) => setScores(scores.map((x, k) => (k === i ? v : x)))}
                    />
                  ))}
                </Group>
                {!scoresOk && (
                  <Text size="sm" c="red" mt={4}>
                    {t('photo.sameScore')}
                  </Text>
                )}
              </div>
              <div>
                <Text size="sm" fw={500} mb={4} id="photo-marking">
                  {t('photo.marking')}
                </Text>
                <SegmentedControl
                  aria-labelledby="photo-marking"
                  value={style}
                  disabled={!!saved}
                  onChange={(v) => setStyle(v as MarkingStyle)}
                  data={STYLES.map((s) => ({ value: s, label: t(`teach.style.${s}`) }))}
                />
              </div>
              <Radio.Group
                label={t('photo.corrections')}
                value={rule}
                onChange={(v) => setRule(v as Rule)}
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
              <Text size="sm">{t('teach.saveDesk')}</Text>
              {!saved ? (
                <Group>
                  <Button onClick={() => void yes()} loading={busy} disabled={clash === 'built-in'}>
                    {t('photo.yes')}
                  </Button>
                  <Button variant="default" onClick={notQuite}>
                    {t('photo.notQuite')}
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
        <ShareCardDialog card={saved.info} opened onClose={() => setSharing(false)} />
      )}
    </Stack>
  );
}
