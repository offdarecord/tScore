/**
 * Camera setup (#277): a check run once per camera on each laptop, in three steps (the empty
 * mat; a blank card, then tuning the camera; the test card with known marks), judged against
 * the reader's envelope (`passMarks`). The result and the settings chosen are kept for that
 * camera, and applied each time it is chosen.
 */
import {
  Alert,
  Button,
  Group,
  List,
  NativeSelect,
  Paper,
  Stack,
  Stepper,
  Table,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import {
  checkBlankCard,
  checkMat,
  checkTestCard,
  clearlyGood,
  compareForTuning,
  TEST_CARD_PATTERN,
  type CardStep,
  type Marked,
  type MatStep,
  type TestCardStep,
} from '@tscore/vision';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackButton } from '../BackButton';
import { ProgressButton } from '../ProgressButton';
import { ReminderPicture, ReminderTips } from '../Reminder';
import { StepButtons } from '../StepButtons';
import { ErrorAlert } from '../ErrorAlert';
import type { AppError } from '../../../shared/ipc';
import { CameraPicture } from '../scan/CameraPicture';
import { CAMERA_TIPS } from '../scan/cameraTips';
import { labelDigits } from '../scan/labelDigits';
import { CameraDelivered, CameraRotate, CameraView, grabCamera, useCamera } from './camera';
import {
  cameraKey,
  cameraSizes,
  DESK_READ_SIDE,
  turnedSize,
  waitForPicture,
  type Size,
} from './cameraLogic';
import {
  deleteSetup,
  dismissSetup,
  failedStep,
  failedWhy,
  isDismissed,
  loadSetup,
  loadSetups,
  notNowCameras,
  resultOf,
  saveNotNow,
  saveSetup,
  usbId,
  windowStore,
  type CameraSetupRecord,
  type SetupSteps,
  type TunedSettings,
} from './setupStore';
import {
  findSaved,
  localStore,
  logFound,
  rememberCamera,
  savedCamera,
  savedOf,
  type SavedCamera,
} from './savedCamera';
import {
  adviceFor,
  autoSettings,
  bothFixedExposures,
  compareTuned,
  exposureFixed,
  hasControls,
  LAST_LOOK_TIME,
  preferSettings,
  lightAtEnd,
  sameSettings,
  sizeOf,
  toConstraints,
  tune,
  tuningPlan,
  type Advice,
  type TunedControl,
} from './tuning';
import { dateLocaleNow } from '../i18n';
import { useWords } from '../words';

/** The picture shown is this wide, and at most this tall. */
const VIEW_WIDTH = 420;
const VIEW_MAX_HEIGHT = 420;

/**
 * How long a camera is given to settle after a setting changes, before its picture is judged.
 * Tests set `window.__tscoreTuneSettleMs` lower.
 */
const SETTLE_MS = 800;
/** …and after its lens moves to a new focus distance, longer (#296). */
const FOCUS_SETTLE_MS = 2500;
const settleMs = (slow = false) =>
  (window as unknown as { __tscoreTuneSettleMs?: number }).__tscoreTuneSettleMs ??
  (slow ? FOCUS_SETTLE_MS : SETTLE_MS);

/** While tuning, each setting is judged on this many frames, apart by this long (#296). */
const TUNE_FRAMES = 3;
const FRAME_GAP_MS = 150;

const STEPS = ['mat', 'card', 'test'] as const;
type StepName = (typeof STEPS)[number];

/** Problems tuning the camera can't fix: say them, and don't tune. */
const NOT_TUNABLE = new Set([
  'hand',
  'noCard',
  'small',
  'shadow',
  'glare',
  'columnGlare',
  'matLight',
]);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What the blank card step found, with how tuning went. */
interface CardFound {
  readonly step: CardStep;
  /** Settings kept by tuning (null: not tuned). */
  readonly tuned: { readonly settings: TunedSettings; readonly tried: number } | null;
  /** The camera has controls tScore can set. */
  readonly controls: boolean;
  readonly advice: readonly Advice[];
  /** Tuning kept the brightness at an end of its range: the camera's own button may be needed. */
  readonly lightEnd: 'bright' | 'dark' | null;
}

/** "contrast 75, sharpness 2" */
function settingsWords(s: TunedSettings): string {
  const size = sizeOf(s);
  return [
    ...(size ? [`${size.width} × ${size.height}`] : []),
    ...Object.entries(s)
      .filter(([k]) => k !== 'width' && k !== 'height')
      .map(([k, v]) => `${k} ${v}`),
  ].join(', ');
}

export function CameraSetup({
  onBack,
  backTo,
  camera: initial,
}: {
  readonly onBack: () => void;
  /** Where Back goes, already in words. */
  readonly backTo: string;
  /** The camera to check first (its device id), e.g. the one the desk offered it for. */
  readonly camera?: string;
}) {
  const { t } = useTranslation();
  const store = windowStore();
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [camera, setCamera] = useState('');
  const [liveFor, setLiveFor] = useState('');
  const live = !!camera && liveFor === camera;
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(0);
  const [matFound, setMatFound] = useState<MatStep | null>(null);
  const [cardFound, setCardFound] = useState<CardFound | null>(null);
  const [testFound, setTestFound] = useState<TestCardStep | null>(null);
  const [steps, setSteps] = useState<SetupSteps>({});
  const [status, say] = useWords();
  const [busy, setBusy] = useState(false);
  /** How far the blank card step has got, 0 to 100, while it runs. */
  const [progress, setProgress] = useState<number | null>(null);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [records, setRecords] = useState(() => (store ? loadSetups(store) : {}));
  const stopped = useRef(false);
  useEffect(
    () => () => {
      stopped.current = true;
    },
    [],
  );

  // The camera being checked, by name and USB id too, to find it again if it comes back from a
  // moment off USB with a new deviceId (#324).
  const chosen = useRef<SavedCamera | null>(null);
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    let first = true;
    // The cameras, again whenever one is plugged in or out (#324): the camera being checked is
    // picked again when it's back.
    const list = () =>
      void media
        .enumerateDevices()
        .then((all) => {
          const cams = all.filter((d) => d.kind === 'videoinput');
          setCameras(cams);
          const store = localStore();
          const desk = savedCamera(store);
          if (first) {
            first = false;
            // The camera the desk asked for, else the desk's own (#277).
            const asked = initial ? cams.find((c) => c.deviceId === initial) : undefined;
            const found = asked
              ? ({ kind: 'found', deviceId: asked.deviceId, moved: false } as const)
              : findSaved(desk, cams);
            if (found.kind !== 'found') return;
            const now = cams.find((c) => c.deviceId === found.deviceId);
            if (found.moved && desk && now) {
              rememberCamera(store, now);
              logFound('matched', desk, cams);
            }
            chosen.current = now ? { ...savedOf(now) } : null;
            setCamera(found.deviceId);
            return;
          }
          // The camera being checked, or the desk's while none is.
          const found = findSaved(chosen.current ?? desk, cams);
          setCamera((current) => {
            if (found.kind === 'found') return found.deviceId;
            return cams.some((c) => c.deviceId === current) ? current : '';
          });
        })
        .catch(() => setCameras([]));
    list();
    media.addEventListener?.('devicechange', list);
    return () => media.removeEventListener?.('devicechange', list);
  }, [initial]);

  const cam = useCamera(camera || null, cameras, video, {
    live: () => setLiveFor(camera),
    failed: () => say((t) => t('scan.noCamera')),
  });
  const device = cameras.find((c) => c.deviceId === camera);
  const index = cameras.findIndex((c) => c.deviceId === camera);
  const name = device?.label || (index >= 0 ? t('scan.cameraN', { n: index + 1 }) : '');
  const key = device ? cameraKey(device) : null;
  const shown = cam.delivered ? turnedSize(cam.delivered, cam.rotation) : null;
  const viewHeight = shown
    ? Math.min(VIEW_MAX_HEIGHT, Math.round((VIEW_WIDTH * shown.height) / shown.width))
    : Math.round((VIEW_WIDTH * 4) / 3);

  /** Start again for another camera. */
  function choose(id: string) {
    setCamera(id);
    const c = cameras.find((x) => x.deviceId === id);
    chosen.current = c ? savedOf(c) : null;
    // The desk and every other screen start with it too.
    if (c) rememberCamera(localStore(), c);
    setActive(0);
    setMatFound(null);
    setCardFound(null);
    setTestFound(null);
    setSteps({});
    say(null);
  }

  /** The picture as the desk reads it, turned as chosen. */
  const grab = useCallback(
    () => grabCamera(video.current, cam.rotation, DESK_READ_SIDE)?.frame ?? null,
    [cam.rotation],
  );

  /** Keep what this camera's check found so far. */
  function keep(
    next: SetupSteps,
    settings?: TunedSettings,
    measured?: CardStep,
    matProblems?: readonly string[],
  ) {
    setSteps(next);
    if (!store || !key || !device) return;
    const before = loadSetup(store, key);
    const m = measured?.measures;
    const record: CameraSetupRecord = {
      name: device.label || name,
      usb: usbId(device.label),
      result: resultOf(next),
      steps: next,
      at: new Date().toISOString(),
      settings: settings ?? before?.settings ?? {},
      ...((measured && { problems: measured.problems.map((p) => p.kind) }) ??
        (before?.problems && { problems: before.problems })),
      ...((matProblems && { matProblems }) ??
        (before?.matProblems && { matProblems: before.matProblems })),
      ...((m && {
        measures: {
          columnPaper: m.columnShare,
          matPaper: m.matShare,
          paper: m.paper,
          cardPx: m.card?.length ?? null,
          sharpness: m.sharpness,
        },
      }) ??
        (before?.measures && { measures: before.measures })),
    };
    saveSetup(store, key, record);
    setRecords(loadSetups(store));
  }

  /** Let the picture settle, then judge it. */
  async function look<T>(judge: (frame: NonNullable<ReturnType<typeof grab>>) => T) {
    // Two frames painted, so the judging doesn't start before the status shows.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const frame = grab();
    return frame ? judge(frame) : null;
  }

  async function checkMatStep() {
    setBusy(true);
    say((t) => t('cameraSetup.looking'));
    const found = await look(checkMat);
    setBusy(false);
    say(found ? null : (t) => t('cameraSetup.notReady'));
    if (!found) return;
    setMatFound(found);
    keep(
      { ...steps, mat: found.ok },
      undefined,
      undefined,
      found.problems.map((p) => p.kind),
    );
  }

  async function checkCardStep() {
    setBusy(true);
    setProgress(0);
    say((t) => t('cameraSetup.looking'));
    const first = await look(checkBlankCard);
    if (!first) {
      setBusy(false);
      setProgress(null);
      say((t) => t('cameraSetup.notReady'));
      return;
    }
    const track = cam.track();
    const caps = (track?.getCapabilities?.() ?? {}) as Record<string, unknown>;
    // Picture sizes no larger than the one that gave a picture (#273), largest first.
    const settledSize = cam.size;
    const sizes: Size[] = settledSize
      ? cameraSizes(cam.whole)
          .filter((s): s is Size => !!s)
          .filter((s) => s.width * s.height <= settledSize.width * settledSize.height)
      : [];
    const plan = tuningPlan(caps, sizes);
    const controls = hasControls(plan);
    let step = first;
    let tuned: CardFound['tuned'] = null;
    if (track && plan.length && !first.problems.some((p) => NOT_TUNABLE.has(p.kind))) {
      // Start from the camera's own settings for each control tuned, so what's kept is whole.
      const now = (track.getSettings?.() ?? {}) as Record<string, unknown>;
      const keys = new Set(plan.flatMap((p) => p.options.flatMap((o) => Object.keys(o))));
      const start: Record<string, number | string> = {};
      for (const [k, v] of Object.entries(now)) {
        if (keys.has(k) && k !== 'width' && k !== 'height') {
          if (typeof v === 'number' || typeof v === 'string') start[k] = v;
        }
      }
      // The size that gave a picture, when sizes are tried.
      if (settledSize && keys.has('width')) Object.assign(start, settledSize);
      // A camera that focuses itself keeps doing so (#296), and is asked to again in case an
      // earlier check left it on a fixed distance.
      const autofocus = autoSettings(caps)['focusMode'];
      if (autofocus) start['focusMode'] = autofocus;
      // Judged on several frames, keeping the worst, so one lucky frame doesn't win (#296).
      const judge = async (slow: boolean): Promise<CardStep | null> => {
        await wait(settleMs(slow));
        let worst: CardStep | null = null;
        for (let i = 0; i < TUNE_FRAMES; i++) {
          if (i > 0) await wait(FRAME_GAP_MS);
          const seen = await look(checkBlankCard);
          if (!seen) return null;
          if (!worst || compareForTuning(seen, worst) > 0) worst = seen;
        }
        return worst;
      };
      let startSeen: CardStep | null = null;
      const apply = async (
        settings: TunedSettings,
        changed?: { readonly slow?: true },
      ): Promise<CardStep | null> => {
        try {
          await track.applyConstraints(toConstraints(settings));
          cam.remeasure();
        } catch {
          return null;
        }
        const el = video.current;
        if (sizeOf(settings) && el && !(await waitForPicture(el))) return null;
        // The start is judged as the options are: a focus change and the start both settle long.
        const seen = await judge(!changed || !!changed.slow);
        if (!changed) startSeen = seen;
        return seen;
      };
      const r = await tune(plan, start, apply, compareTuned, {
        prefer: preferSettings(caps),
        trying: (control: TunedControl) =>
          say((t) =>
            t('cameraSetup.card.trying', {
              control: t(`cameraSetup.card.control.${control}`),
              n: plan.findIndex((p) => p.control === control) + 1,
              total: plan.length,
            }),
          ),
        progress: (done, total) => {
          if (!stopped.current) setProgress((100 * done) / (total + LAST_LOOK_TIME));
        },
        stopped: () => stopped.current,
      });
      if (stopped.current) return;
      say((t) => t('cameraSetup.card.finishing'));
      // Leave the camera on what was kept, and judge it once more.
      const putOn = async (settings: TunedSettings) => {
        try {
          await track.applyConstraints(toConstraints(settings));
          cam.remeasure();
        } catch {
          // Kept as it is.
        }
      };
      await putOn(r.settings);
      step = (await judge(true)) ?? r.seen ?? first;
      let kept = r.settings;
      // Never leave a camera worse than it started (#296): its own settings back, if so. A
      // fixed exposure kept for a shorter one, both reading the card clearly, isn't worse (#397).
      const before: CardStep | null = startSeen;
      const asGood =
        bothFixedExposures(r.settings, start) && clearlyGood(step) && clearlyGood(before ?? step);
      if (before && !asGood && compareForTuning(step, before) > 0) {
        await putOn(start);
        kept = start;
        step = (await judge(true)) ?? before;
      }
      // A check that didn't pass leaves the camera as it was (#296).
      if (!step.ok && !sameSettings(kept, start)) {
        await putOn(start);
        void window.tscore
          ?.cameraSetupEvent?.({ camera: device?.label ?? '', what: 'restored' })
          .catch(() => undefined);
      }
      tuned = { settings: kept, tried: r.tried };
    }
    setBusy(false);
    setProgress(null);
    say(null);
    setCardFound({
      step,
      tuned,
      controls,
      advice: controls ? [] : adviceFor(step.problems),
      lightEnd: tuned ? lightAtEnd(tuned.settings, caps) : null,
    });
    keep({ ...steps, card: step.ok }, tuned?.settings, step);
  }

  async function readTestCard() {
    setBusy(true);
    say((t) => t('cameraSetup.looking'));
    // Its label is read as the desk reads labels: the label font's digits, and a second look
    // at the camera's full size (#299).
    await look(() => null);
    const got = grabCamera(video.current, cam.rotation, DESK_READ_SIDE);
    const found = got
      ? checkTestCard(got.frame, TEST_CARD_PATTERN, {
          templates: labelDigits(),
          ...(got.full && { fullResolution: got.full }),
        })
      : null;
    setBusy(false);
    say(found ? null : (t) => t('cameraSetup.notReady'));
    if (!found) return;
    setTestFound(found);
    keep({ ...steps, test: found.ok });
  }

  /** Forget this camera's check and put it back on its own automatic settings (#296). */
  async function resetCamera() {
    if (!key || !store) return;
    deleteSetup(store, key);
    setRecords(loadSetups(store));
    setActive(0);
    setMatFound(null);
    setCardFound(null);
    setTestFound(null);
    setSteps({});
    const track = cam.track();
    const own = autoSettings((track?.getCapabilities?.() ?? {}) as Record<string, unknown>);
    if (track && Object.keys(own).length) {
      try {
        await track.applyConstraints(toConstraints(own));
      } catch {
        // The camera refused: it's on whatever it had.
      }
    }
    say((t) => t('cameraSetup.resetDone'));
    void window.tscore
      ?.cameraSetupEvent?.({ camera: device?.label ?? '', what: 'reset' })
      .catch(() => undefined);
  }

  async function saveTestCard() {
    const r = await window.tscore.saveTestCard();
    if (!r.ok) return setError(r.error);
    setError(null);
    if (r.value) setSavedPath(r.value);
  }

  const result = resultOf(steps);
  // The step that failed, and why, from what was kept (#325).
  const kept = key ? records[key] : undefined;
  const whyNow = kept ? failedWhy(kept) : null;
  const step: StepName = STEPS[active] ?? 'mat';

  const matScreen = (
    <Stack gap="sm">
      <Text>{t('cameraSetup.mat.first')}</Text>
      <Group align="center" gap="lg" wrap="nowrap">
        <ReminderPicture width={170}>
          <CameraPicture playing />
        </ReminderPicture>
        <ReminderTips
          tips={(['shade', 'brightness', 'light'] as const).map((tip) => ({
            icon: CAMERA_TIPS[tip],
            title: t(`scan.remind.${tip}`),
            text: t(
              tip === 'brightness' ? 'cameraSetup.mat.brightnessHelp' : `scan.remind.${tip}Help`,
            ),
          }))}
        />
      </Group>
      <Text>{t('cameraSetup.mat.intro')}</Text>
      <Group>
        <Button onClick={() => void checkMatStep()} disabled={!live || busy}>
          {t('cameraSetup.mat.check')}
        </Button>
      </Group>
      {matFound?.cast && (
        <Alert color="yellow" data-testid="mat-cast">
          <Stack gap="xs" align="flex-start">
            <Text>
              {t('cameraSetup.mat.cast', {
                colour: t(`cameraSetup.mat.colour.${matFound.cast}`),
              })}
            </Text>
            <Button variant="default" onClick={() => void resetCamera()} disabled={busy}>
              {t('cameraSetup.reset')}
            </Button>
          </Stack>
        </Alert>
      )}
      {matFound &&
        (matFound.ok ? (
          <Alert color="green" role="status">
            {t('cameraSetup.mat.ok')}
          </Alert>
        ) : (
          <Alert color="yellow" role="alert">
            <Stack gap={4}>
              {matFound.problems.map((p) => (
                <Text key={p.kind}>
                  {p.kind === 'tooLight'
                    ? t('cameraSetup.mat.tooLight')
                    : p.kind === 'shiny'
                      ? t('cameraSetup.mat.shiny', { where: t(`check.mat.where.${p.where}`) })
                      : p.kind === 'patterned'
                        ? t('cameraSetup.mat.patterned')
                        : p.kind === 'notFilling'
                          ? t('cameraSetup.mat.notFilling', {
                              sides: p.sides
                                .map((s) => t(`check.mat.sides.${s}`))
                                .join(t('check.mat.and')),
                            })
                          : t('cameraSetup.mat.shadow', { where: t(`check.mat.where.${p.where}`) })}
                </Text>
              ))}
            </Stack>
          </Alert>
        ))}
    </Stack>
  );

  /** A measure's value, as words. */
  const valueWords = (n: string, m: Marked) =>
    n === 'size'
      ? t('cameraSetup.card.pixels', { value: Math.round(m.value) })
      : n === 'glare'
        ? t('cameraSetup.card.greyLevels', { value: Math.round(m.value) })
        : m.value.toFixed(2);
  /** Its pass mark, as words. */
  const markWords = (n: string, m: Marked) => {
    if (m.mark === null) return '–';
    const mark =
      n === 'size'
        ? t('cameraSetup.card.pixels', { value: Math.round(m.mark) })
        : n === 'glare'
          ? t('cameraSetup.card.greyLevels', { value: Math.round(m.mark) })
          : m.mark.toFixed(2);
    return m.most
      ? t('cameraSetup.card.needsMost', { mark })
      : t('cameraSetup.card.needsLeast', { mark });
  };

  const problemWords = (found: CardFound) =>
    found.step.problems.map((p) => {
      switch (p.kind) {
        case 'small':
          return t('cameraSetup.card.problem.small', { px: Math.round(p.px), mark: p.mark });
        case 'columnGrey': {
          const words = { share: p.share.toFixed(2), mark: p.mark.toFixed(2) };
          if (!found.controls) return t('cameraSetup.card.problem.columnGreyNoControls', words);
          if (found.tuned) return t('cameraSetup.card.problem.columnGreyTuned', words);
          return t('cameraSetup.card.problem.columnGrey', words);
        }
        case 'matLight':
          return t('cameraSetup.card.problem.matLight', {
            share: p.share.toFixed(2),
            mark: p.mark.toFixed(2),
          });
        case 'columnGlare':
          return t('cameraSetup.card.problem.columnGlare');
        case 'blurred':
          return t('cameraSetup.card.problem.blurred', {
            sharpness: p.sharpness.toFixed(2),
            mark: p.mark.toFixed(2),
          });
        default:
          return t(`cameraSetup.card.problem.${p.kind}`);
      }
    });

  const measureRows = (s: CardStep) =>
    (
      [
        ['column', s.column],
        ['mat', s.mat],
        ['size', s.size],
        ['sharpness', s.sharpness],
        ['glare', s.glare],
      ] as const
    ).filter((r): r is readonly [(typeof r)[0], Marked] => !!r[1]);

  const cardScreen = (
    <Stack gap="sm">
      <Text>{t('cameraSetup.card.intro')}</Text>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (live && !busy) void checkCardStep();
        }}
      >
        <ProgressButton
          start
          progress={progress}
          progressLabel={t('cameraSetup.card.progress')}
          disabled={!live || busy}
        >
          {cardFound ? t('cameraSetup.card.checkAgain') : t('cameraSetup.card.check')}
        </ProgressButton>
      </form>
      {/* A check running again hides what the last one found. */}
      {cardFound && progress === null && (
        <>
          {cardFound.tuned &&
            (Object.keys(cardFound.tuned.settings).length ? (
              <Text data-testid="tuned">
                {t('cameraSetup.card.tuned', {
                  count: cardFound.tuned.tried,
                  settings: settingsWords(cardFound.tuned.settings),
                })}
              </Text>
            ) : (
              <Text data-testid="tuned">
                {t('cameraSetup.card.tunedNone', { count: cardFound.tuned.tried })}
              </Text>
            ))}
          {cardFound.tuned && exposureFixed(cardFound.tuned.settings) && (
            <Text data-testid="exposure-fixed">{t('cameraSetup.card.exposureFixed')}</Text>
          )}
          {cardFound.lightEnd && (
            <Alert color="yellow" data-testid="light-end">
              {t(
                cardFound.lightEnd === 'bright'
                  ? 'cameraSetup.card.lightEndBright'
                  : 'cameraSetup.card.lightEndDark',
              )}
            </Alert>
          )}
          {!cardFound.controls && <Text>{t('cameraSetup.card.noControls')}</Text>}
          {cardFound.step.ok ? (
            <Alert color="green" role="status">
              {t('cameraSetup.card.ok')}
            </Alert>
          ) : (
            <Alert color="yellow" role="alert">
              <Stack gap={4}>
                {problemWords(cardFound).map((w) => (
                  <Text key={w}>{w}</Text>
                ))}
                {cardFound.advice.length > 0 && (
                  <>
                    <Text>{t('cameraSetup.card.adviceIntro')}</Text>
                    <List>
                      {cardFound.advice.map((a) => (
                        <List.Item key={a}>{t(`cameraSetup.card.advice.${a}`)}</List.Item>
                      ))}
                    </List>
                    <Text>{t('cameraSetup.card.adviceThen')}</Text>
                  </>
                )}
              </Stack>
            </Alert>
          )}
          {cardFound.step.notes.map((n) => (
            <Alert key={n.kind} color="blue">
              {t(`cameraSetup.card.note.${n.kind}`)}
            </Alert>
          ))}
          {measureRows(cardFound.step).length > 0 && (
            <Table
              withTableBorder
              maw={620}
              aria-label={t('cameraSetup.card.measures')}
              data-testid="measures"
            >
              <Table.Caption>{t('cameraSetup.card.measures')}</Table.Caption>
              <Table.Tbody>
                {measureRows(cardFound.step).map(([n, m]) => (
                  <Table.Tr key={n}>
                    <Table.Th scope="row">{t(`cameraSetup.card.measure.${n}`)}</Table.Th>
                    <Table.Td>{valueWords(n, m)}</Table.Td>
                    <Table.Td c="dimmed">{markWords(n, m)}</Table.Td>
                    <Table.Td>{t(`cameraSetup.card.state.${m.state}`)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </>
      )}
    </Stack>
  );

  const testScreen = (
    <Stack gap="sm">
      <Text>{t('cameraSetup.test.intro')}</Text>
      <Group>
        <Button variant="default" onClick={() => void saveTestCard()}>
          {t('cameraSetup.test.save')}
        </Button>
        <Button onClick={() => void readTestCard()} disabled={!live || busy}>
          {t('cameraSetup.test.read')}
        </Button>
      </Group>
      {savedPath && <Text role="status">{t('cameraSetup.test.saved', { path: savedPath })}</Text>}
      {!testFound && (
        <>
          <Text fw={600}>{t('cameraSetup.test.pattern')}</Text>
          <Text data-testid="pattern">
            {TEST_CARD_PATTERN.map((v, i) => `${i + 1}: ${v}`).join(' · ')}
          </Text>
        </>
      )}
      {testFound &&
        (testFound.found ? (
          <>
            {testFound.ok ? (
              <Alert color="green" role="status">
                {t('cameraSetup.test.ok')}
              </Alert>
            ) : (
              <Alert color="yellow" role="alert">
                {t('cameraSetup.test.wrong', {
                  count: testFound.rows.filter((r) => !r.ok).length,
                })}
              </Alert>
            )}
            <Table withTableBorder maw={480} aria-label={t('cameraSetup.step.test')}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('cameraSetup.test.section')}</Table.Th>
                  <Table.Th>{t('cameraSetup.test.printed')}</Table.Th>
                  <Table.Th>{t('cameraSetup.test.readValue')}</Table.Th>
                  <Table.Th>{t('cameraSetup.test.result')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {testFound.rows.map((r) => (
                  <Table.Tr key={r.section} data-ok={r.ok}>
                    <Table.Td>{r.section}</Table.Td>
                    <Table.Td>{r.expected}</Table.Td>
                    <Table.Td>{r.read ?? t('cameraSetup.test.none')}</Table.Td>
                    <Table.Td>
                      {r.ok
                        ? `✓ ${t('cameraSetup.test.right')}`
                        : `✗ ${t('cameraSetup.test.wrongRow')}`}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
            <Stack gap={2} data-testid="test-label">
              <Text>
                {testFound.label.qr
                  ? `✓ ${t('cameraSetup.test.labelQrRead')}`
                  : `✗ ${t('cameraSetup.test.labelQrNot')}`}
              </Text>
              {testFound.label.printed !== null && (
                <Text>
                  {testFound.label.printed
                    ? `✓ ${t('cameraSetup.test.labelNumberRead')}`
                    : `✗ ${t('cameraSetup.test.labelNumberNot')}`}
                </Text>
              )}
              {!(testFound.label.qr && testFound.label.printed !== false) && (
                <Text size="sm" c="dimmed">
                  {t('cameraSetup.test.labelAdvice')}
                </Text>
              )}
            </Stack>
          </>
        ) : (
          <Alert color="yellow" role="alert">
            {t(`cameraSetup.test.notFound.${testFound.reason}`)}
          </Alert>
        ))}
    </Stack>
  );

  const screens: Record<StepName, ReactNode> = {
    mat: matScreen,
    card: cardScreen,
    test: testScreen,
  };
  const checked = Object.entries(records);

  return (
    <Stack gap="lg" maw={1100}>
      <div>
        <BackButton onBack={onBack} to={backTo} />
        <Title order={2}>{t('cameraSetup.title')}</Title>
        <Text c="dimmed">{t('cameraSetup.intro')}</Text>
      </div>
      <Group align="flex-end">
        <NativeSelect
          label={t('scan.camera')}
          value={camera}
          onChange={(e) => choose(e.currentTarget.value)}
          data={[
            { value: '', label: cameras.length ? t('scan.chooseCamera') : t('scan.noneFound') },
            ...cameras.map((c, i) => ({
              value: c.deviceId,
              label: c.label || t('scan.cameraN', { n: i + 1 }),
            })),
          ]}
          w={320}
        />
        {camera && <CameraRotate cam={cam} w={150} />}
        {camera && key && (
          <Button variant="default" onClick={() => void resetCamera()} disabled={busy}>
            {t('cameraSetup.reset')}
          </Button>
        )}
      </Group>
      {camera && <CameraDelivered cam={cam} />}
      {!camera && <Text>{t('cameraSetup.chooseFirst')}</Text>}
      {camera && (
        <Group align="flex-start" gap="lg" wrap="nowrap">
          <Paper
            withBorder
            radius="md"
            style={{
              width: VIEW_WIDTH,
              height: viewHeight,
              overflow: 'hidden',
              // eslint-disable-next-line no-restricted-syntax -- the camera's black background
              background: '#000',
              flex: 'none',
            }}
          >
            <CameraView ref={video} rotation={cam.rotation} label={t('scan.cameraView')} />
          </Paper>
          <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
            <Stepper
              active={active}
              onStepClick={(s) => !busy && setActive(s)}
              size="xs"
              allowNextStepsSelect
            >
              {STEPS.map((s) => (
                <Stepper.Step
                  key={s}
                  label={t(`cameraSetup.step.${s}`)}
                  {...(steps[s] === false && { color: 'yellow', completedIcon: '!' })}
                />
              ))}
            </Stepper>
            <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="setup-step">
              <Title order={3} size="h4" id="setup-step" mb="sm">
                {t('cameraSetup.stepOf', {
                  n: active + 1,
                  name: t(`cameraSetup.step.${step}`),
                })}
              </Title>
              {screens[step]}
            </Paper>
            <Text role="status" aria-live="polite" mih="1.5em">
              {status}
            </Text>
            {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
            {result !== 'unfinished' && (
              <Alert color={result === 'passed' ? 'green' : 'yellow'} data-testid="setup-result">
                {result === 'failed' && whyNow && (
                  <Text fw={700} span>
                    {t('cameraSetup.result.failedStep', {
                      step: t(`cameraSetup.step.${failedStep(whyNow)}`).toLowerCase(),
                      why: t(`cameraSetup.desk.why.${whyNow}`),
                    })}{' '}
                  </Text>
                )}
                {t(`cameraSetup.result.${result}`)}
              </Alert>
            )}
            <StepButtons
              onPrevious={() => setActive((a) => Math.max(0, a - 1))}
              previousDisabled={active === 0 || busy}
              onNext={active < STEPS.length - 1 ? () => setActive((a) => a + 1) : onBack}
              nextDisabled={busy}
              {...(active === STEPS.length - 1 && { nextLabel: t('cameraSetup.done') })}
            >
              {result === 'unfinished' && (
                // The one allowed second way out: skip the check from any step (design-system.md).
                // eslint-disable-next-line no-restricted-syntax -- "Skip for now", not a back button
                <Button variant="subtle" onClick={onBack}>
                  {t('cameraSetup.back')}
                </Button>
              )}
            </StepButtons>
          </Stack>
        </Group>
      )}
      <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="setup-checked">
        <Title order={3} size="h4" id="setup-checked" mb="sm">
          {t('cameraSetup.checked')}
        </Title>
        {checked.length === 0 ? (
          <Text>{t('cameraSetup.none')}</Text>
        ) : (
          <Table aria-labelledby="setup-checked">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('cameraSetup.table.camera')}</Table.Th>
                <Table.Th>{t('cameraSetup.table.usb')}</Table.Th>
                <Table.Th>{t('cameraSetup.table.result')}</Table.Th>
                <Table.Th>{t('cameraSetup.table.when')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {checked.map(([k, r]) => (
                <Table.Tr key={k}>
                  <Table.Td>{r.name}</Table.Td>
                  <Table.Td>{r.usb ?? '–'}</Table.Td>
                  <Table.Td>
                    {(() => {
                      const why = failedWhy(r);
                      return why
                        ? t('cameraSetup.state.failedWhy', {
                            step: t(`cameraSetup.step.${failedStep(why)}`).toLowerCase(),
                            why: t(`cameraSetup.desk.why.${why}`),
                          })
                        : t(`cameraSetup.state.${r.result}`);
                    })()}
                  </Table.Td>
                  <Table.Td>{dateWords(r.at)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>
    </Stack>
  );
}

/** A check's date, e.g. "5 Dec 2026". */
export function dateWords(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString(dateLocaleNow(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Under the camera choice at the scan desk (#277): whether this camera passed its Camera setup
 * check on this laptop, and for one not checked, the offer to check it (or not, for now).
 */
export function CameraSetupStatus({
  cameraKey: key,
  cameraName,
  tuned,
  onCheck,
  show = 'all',
}: {
  readonly cameraKey: string | null;
  /** The camera's name, for the log. */
  readonly cameraName?: string;
  readonly tuned: boolean;
  readonly onCheck?: () => void;
  /**
   * What to show: the offer to check a camera not checked, the last check's result, or either
   * (the scan desk puts the offer at the top and the result in its Camera section, #305).
   */
  readonly show?: 'all' | 'offer' | 'result';
}) {
  const { t } = useTranslation();
  const [, refresh] = useState(0);
  if (!key) return null;
  const store = windowStore();
  const record = store ? loadSetup(store, key) : null;
  // Hidden until this camera is checked again (#297).
  if (record && isDismissed(record)) return null;
  const logDismissed = () =>
    void window.tscore
      ?.cameraSetupEvent?.({ camera: cameraName ?? key, what: 'dismissed' })
      .catch(() => undefined);
  const dismiss = () => {
    if (store) dismissSetup(store, key);
    refresh((n) => n + 1);
    logDismissed();
  };
  if (record && show === 'offer') return null;
  if (record?.result === 'passed') {
    return (
      <Text size="sm" c="dimmed" data-testid="camera-setup-status">
        {t(tuned ? 'cameraSetup.desk.passedTuned' : 'cameraSetup.desk.passed', {
          date: dateWords(record.at),
        })}
      </Text>
    );
  }
  if (record?.result === 'failed') {
    const why = failedWhy(record);
    return (
      <Group gap="xs" data-testid="camera-setup-status">
        <Text size="sm">
          {/* The blank card step passed with its settings: they're applied all the same (#323). */}
          {why
            ? t(tuned ? 'cameraSetup.desk.failedTunedWhy' : 'cameraSetup.desk.failedWhy', {
                date: dateWords(record.at),
                why: t(`cameraSetup.desk.why.${why}`),
              })
            : t(tuned ? 'cameraSetup.desk.failedTuned' : 'cameraSetup.desk.failed', {
                date: dateWords(record.at),
              })}
        </Text>
        {onCheck && (
          <Button size="compact-sm" variant="default" onClick={onCheck}>
            {t('cameraSetup.desk.checkAgain')}
          </Button>
        )}
        <Tooltip label={t('cameraSetup.desk.dismissTip')}>
          <Button size="compact-sm" variant="subtle" onClick={dismiss}>
            {t('cameraSetup.desk.dismiss')}
          </Button>
        </Tooltip>
      </Group>
    );
  }
  if (show === 'result') return null;
  if (!onCheck || notNow.has(key) || (store && notNowCameras(store).includes(key))) return null;
  return (
    <Alert color="blue" data-testid="camera-setup-status">
      <Stack gap="xs">
        <Text size="sm">{t('cameraSetup.desk.offer')}</Text>
        <Group gap="xs">
          <Button size="compact-sm" onClick={onCheck}>
            {t('cameraSetup.desk.check')}
          </Button>
          <Button
            size="compact-sm"
            variant="default"
            onClick={() => {
              // Remembered on this laptop until the camera is checked (#297).
              notNow.add(key);
              if (store) saveNotNow(store, key);
              refresh((n) => n + 1);
              logDismissed();
            }}
          >
            {t('cameraSetup.desk.notNow')}
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}

/** Cameras the desk was told "Not now" for this session (also kept in storage, where there is one). */
const notNow = new Set<string>();
