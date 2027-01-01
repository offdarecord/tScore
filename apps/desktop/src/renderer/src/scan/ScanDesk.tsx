import {
  Alert,
  Button,
  Group,
  Kbd,
  NativeSelect,
  Paper,
  Stack,
  Switch,
  Text,
  Title,
} from '@mantine/core';
import { missedSectionScore, qrMatrix, qrPayload } from '@tscore/core';
import {
  cardLight,
  checkFrame,
  cornersFromPose,
  CORNER_ORDER,
  MatWatch,
  measureFrame,
  offMatSides,
  paperLevel,
  readLabel,
  readPrintedNumber,
  smallInFrame,
  REGIONAL_16,
  syntheticCard,
  type CardCorners,
  type FrameBox,
  type PrintedNumber,
  type RgbaImage,
  type ViewSide,
} from '@tscore/vision';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AppError,
  AutoSavingSetting,
  CardDesk,
  DeskRider,
  OpenEvent,
} from '../../../shared/ipc';
import type { CardToEnter } from '../cards/ManualEntry';
import { ErrorAlert } from '../ErrorAlert';
import {
  CameraDelivered,
  CameraRotate,
  CameraView,
  grabCamera,
  useCamera,
  wholeCanvas,
} from '../camera/camera';
import { cutFull, type Turned } from '../camera/turned';
import { CameraSetupStatus } from '../camera/CameraSetup';
import {
  cameraWords,
  findSaved,
  localStore,
  logFound,
  rememberCamera,
  savedCamera,
  type CameraFound,
} from '../camera/savedCamera';
import './cameraFlash.css';
import './deskAsk.css';
import { DeskRest, glancer, type RestView } from './deskRest';
import { LiftWatch } from './liftWatch';
import { LightAdjustControls, useLightAdjust } from './LightAdjust';
import { useSavedSwitch } from './savedSwitch';
import { DeskPace, LightLog, lightRanges, lightSettings, meanLevel } from './lightLog';
import { DESK_READ_SIDE } from '../camera/cameraLogic';
import { pickedText, RiderPicker } from '../riders/RiderPicker';
import { riderName as nameOf } from '../riders/Riders';
import { WhoseCard } from './WhoseCard';
import { labelDigits } from './labelDigits';
import { CornerPicker } from './CornerPicker';
import { deskActions, dropNewest, noteAction, undoOffer } from './deskUndo';
import { typingIn, useUndoKey } from './undoKey';
import { LastCard, type Last } from './LastCard';
import { AutoSaving } from './AutoSaving';
import { CameraReminder, useCameraReminder } from './CameraReminder';
import { dayToday } from '../format';
import {
  keepView,
  LapChoice,
  lapToChoose,
  ReadingBox,
  ReadingCard,
  riderName,
  savedView,
  type ReadingView,
  type Shown,
} from './ReadingBox';
import { useElementSize } from '@mantine/hooks';
import { DeskStats } from './DeskStats';
import { photoView } from './reviewPhoto';
import { savedCard } from './savedAgain';
import {
  couldAlsoBe,
  loadDeskReaders,
  lookAlikeTypes,
  readCornersAsAccepted,
  selfFinding,
  type DeskReader,
  type Tried,
  type TypedReading,
} from './deskCardTypes';
import { BackgroundReader, type BackgroundRead } from './backgroundReader';
import { holdPicture, type HeldPicture } from './readFrame';
import {
  confirmed,
  DamagedFrames,
  FrameWatch,
  frameThumb,
  fromLabel,
  identityProblem,
  said,
  sayWords,
  SAY_NOTHING,
  type Said,
  LIFT_FRAMES,
  matState,
  missedSections,
  canSendProbable,
  probableToReview,
  scoredMissed,
  nextLap,
  lapFor,
  printAgreed,
  lapChoices,
  lapForKey,
  lapIsGuess,
  typedNumber,
  lapsOnThisCard,
  cardLapsOf,
  stepLap,
  CUT_OFF_LOG_FRAMES,
  notReadSays,
  riderFound,
  SettleWatch,
  StatusHold,
  CutOffRun,
  saysNotFound,
  SteadyGate,
  SwayLog,
  UNREAD_REASON,
  UnreadWatch,
  type Verdict,
  verdict,
  type Identity,
  type Unread,
} from './scanLogic';

/**
 * A card that shows a black column but matches no accepted card type, this many frames running
 * (about three seconds), is one tScore doesn't recognise (#186).
 */
const UNKNOWN_FRAMES = 12;
/** The scan desk offers to set up a card it doesn't recognise once a session (#186). */
let unknownOffered = false;

/** How often a frame is read. */
const EVERY_MS = 250;
/** Frames are read at most this long, which keeps each read well under the interval. */
const READ_WIDTH = DESK_READ_SIDE;
/**
 * Cards read small in the frame this many frames running (about three seconds) suggest moving
 * the camera closer (#206).
 */
const SMALL_FRAMES = 12;
/**
 * A card read with no label is looked for again on this many steady frames (each with the
 * full-size picture, #299) before the desk says "No label".
 */
const NO_LABEL_FRAMES = 3;

/** How often a QR code that didn't read is looked for again while the desk is asked. */
const LABEL_AGAIN_MS = 1000;

type Source =
  | { kind: 'camera'; deviceId: string }
  /** corners: practise marking the corners, so the card isn't found by itself. */
  | { kind: 'practice'; corners?: boolean };

/** A still picture the desk is marking a card's corners on. */
interface Still {
  readonly frame: RgbaImage;
  readonly canvas: HTMLCanvasElement;
  readonly image: string;
}

/**
 * What the desk is asked about a reading waiting for it: for a rider suggested from the printed
 * number (#299), whose card it is and which lap (#408); the lap, while it's only a guess;
 * otherwise what the reading needs.
 */
function askFor(
  id: Identity,
  v: Verdict,
  riders: readonly DeskRider[],
  missedScore: number,
  perCard = 1,
): Said {
  const whose = riders.find((x) => x.number === id.number);
  const guess = v.kind === 'review' && lapIsGuess(id, whose, perCard);
  const rider =
    id.from === 'printed' && id.suggested === id.number && v.kind === 'review' ? whose : undefined;
  if (!rider) return guess ? said('scan.lapAsk', { lap: id.lap }) : readingAsk(v, missedScore);
  const values = { rider: `${rider.number} · ${nameOf(rider)}`, lap: id.lap };
  // One lap that day: nothing to choose, so L isn't offered.
  if (lapChoices(rider, id.day, perCard).length < 2) return said('scan.printedAsk', values);
  if (id.lapFrom === 'printed') return said('scan.printedAskLap', values);
  if (guess) return said('scan.printedAskNext', values);
  return said('scan.printedAskChosen', values);
}

/** A card the desk couldn't read and whose label didn't read: offered to the Review queue (#207). */
interface Unreadable {
  /** The frame, as a JPEG. */
  readonly jpeg: Uint8Array;
}

/**
 * What the desk asks of a reading waiting for a person: score missed sections (#291), check the
 * probable ones (#315), confirm it, or send it to review.
 */
function readingAsk(v: Verdict, missedScore: number): Said {
  if (v.kind !== 'review') return SAY_NOTHING;
  // A card holding two laps (#513): lap 2's punch on lap 1's row, or lap 2 not punched at all.
  const laps = { lap: v.secondLap ?? 2, first: (v.secondLap ?? 2) - 1 };
  if (v.wrongRow && v.wrongRow.length > 0) {
    return said('scan.wrongRowAsk', { count: v.wrongRow.length, sections: v.wrongRow, ...laps });
  }
  if (v.lap2Empty) return said(v.confirm ? 'scan.lap2EmptyAsk' : 'scan.lap2EmptyLook', laps);
  const missed = missedSections(v);
  if (missed.length > 0) {
    return said('scan.missedAsk', { count: missed.length, sections: missed, score: missedScore });
  }
  if (v.confirm && v.probable.length > 0) {
    return said('scan.probableAsk', { count: v.probable.length, sections: v.probable });
  }
  return said(v.confirm ? 'scan.confirm' : 'scan.needsLook');
}

/** The desk's sound switch (#231), remembered per laptop. On unless turned off. */
const SOUND_KEY = 'tscore.scan.sound';
/** The desk's "Show stats" toggle (#230), remembered per laptop. Off unless turned on. */
const STATS_KEY = 'tscore.scan.stats';

function remembered(key: string, otherwise: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? otherwise : v === 'on';
  } catch {
    return otherwise;
  }
}

function remember(key: string, on: boolean) {
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    // Not remembered: fine.
  }
}

/**
 * The practice cards draw a card in place of the camera. Automated tests use them (CI has no
 * camera); a normal build never shows them (#232).
 */
const PRACTICE = new URLSearchParams(window.location.search).get('practice') === '1';

/**
 * Marking a card's corners on the desk (#106) is hidden (#158): a card the camera doesn't find
 * goes to Manual entry instead. The code stays, behind this internal flag (`deskCorners=1`, from
 * the `TSCORE_DESK_CORNERS` environment variable), so it can come back without rework. Teach a
 * card keeps its own corner step.
 */
const DESK_CORNERS = new URLSearchParams(window.location.search).get('deskCorners') === '1';

/**
 * A short tone: high for saved, low for "needs a look", and two quick mid notes for a card
 * that's already saved (#235). Silent with the sound off (#231).
 */
function beep(ok: boolean | 'already') {
  if (!remembered(SOUND_KEY, true)) return;
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = ok === 'already' ? 587 : ok ? 880 : 330;
    gain.gain.value = 0.15;
    if (ok === 'already') {
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.15, ctx.currentTime + 0.16);
    }
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok === 'already' ? 0.26 : ok ? 0.12 : 0.3));
    osc.onended = () => void ctx.close();
  } catch {
    // No sound device: the screen still says what happened.
  }
}

/** The outline round the picture (#233): searching, the card steadying, read. */
const PHASE_COLOUR = {
  searching: 'var(--mantine-color-gray-6)',
  steadying: 'var(--mantine-color-yellow-7)',
  read: 'var(--mantine-color-green-8)',
} as const;
/** Room kept for the reading, so the lines below it stay put (#233). */
const RESULT_SPACE = 240;

/**
 * The camera view's height: what's left under the app's header and the desk's title, between
 * 360 and 640 pixels (#305). On a 1366 × 768 laptop screen that leaves the reading and the last
 * card in view without scrolling.
 */
const VIEW_HEIGHT = 'clamp(360px, calc(100vh - 220px), 640px)';
/** The narrowest the camera view gets, to make room for the reading beside it (#310). */
const CAMERA_MIN = 240;
/**
 * The desk's width from which the reading's card is drawn beside the camera's picture, as tall
 * as it, every section in view; narrower (a small window, Help open), it's under the buttons.
 */
const CARD_BESIDE_MIN = 960;
/** The drawn card's width beside the picture, with its Score column: its place while empty. */
const CARD_PLACE_W = 316;

/** What the desk's camera needs, said at the top of the desk (#305). */
type CameraAttention = 'none' | 'gone' | 'ambiguous' | 'choose' | 'noPicture';

/**
 * The short line at the top of the desk when the camera needs something, with a button to the
 * Camera section below. Something gone wrong is announced; a camera not yet chosen isn't.
 */
function CameraAttentionAlert({
  what,
  camera,
  onCamera,
}: {
  readonly what: CameraAttention;
  /** The desk's camera, named: "Document Camera, 04fc:2680" ('' when not known, #324). */
  readonly camera: string;
  readonly onCamera: () => void;
}) {
  const { t } = useTranslation();
  const urgent = what === 'gone' || what === 'ambiguous' || what === 'noPicture';
  const words =
    what === 'noPicture'
      ? t('camera.noPicture')
      : what === 'gone' && camera
        ? t('scan.attention.goneNamed', { camera })
        : what === 'ambiguous'
          ? t('scan.attention.ambiguous', { camera })
          : t(`scan.attention.${what}`);
  return (
    <Alert
      color={urgent ? 'red' : 'blue'}
      data-testid="camera-attention"
      data-what={what}
      {...(!urgent && { role: 'note' })}
      py="xs"
    >
      <Group gap="sm" wrap="nowrap" justify="space-between">
        <Text size="sm">{words}</Text>
        <Button size="compact-sm" variant="default" onClick={onCamera} style={{ flex: 'none' }}>
          {t('scan.toCameraSection')}
        </Button>
      </Group>
    </Alert>
  );
}

/**
 * Scan desk: hold each card under the document camera. A card is read when the reading has
 * been steady for a moment, saved straight away when every section is clear, or sent to the
 * Review queue with its photo when a person needs to look. Then lift it off for the next.
 */
export function ScanDesk({
  event,
  onSetUpCard,
  onManualEntry,
  onCameraSetup,
  onEventSetup,
}: {
  event: OpenEvent;
  /** Set up a new card type from one photo (#186): offered once for a card not recognised. */
  onSetUpCard?: () => void;
  /** Open a card on Manual entry (#235), or Manual entry itself when the card isn't known (#158). */
  onManualEntry?: (card?: CardToEnter) => void;
  /** Camera setup (#277) for this camera (its device id): offered for one not checked. */
  onCameraSetup?: (camera: string) => void;
  /** Event setup, to untick a card type that looks like another (#658). */
  onEventSetup?: () => void;
}) {
  const { t } = useTranslation();
  const [desk, setDesk] = useState<CardDesk | null>(null);
  // The card types the event accepts that this laptop has (#105, #150): how to read each, its
  // blank card, and whether its cards can save by themselves. The default first. Null while
  // they're loading.
  const [types, setTypes] = useState<readonly DeskReader[] | null>(null);
  const accepted = desk?.cardTypes
    .filter((c) => c.onLaptop)
    .map((c) => c.id)
    .join(',');
  const manyTypes = (desk?.cardTypes.length ?? 0) > 1;
  const alike = useMemo(() => lookAlikeTypes(types ?? []), [types]);
  const gates = desk?.sectionRule === 'sum_of_gates';
  useEffect(() => {
    if (accepted === undefined) return;
    let stop = false;
    void loadDeskReaders(accepted ? accepted.split(',') : [], gates).then((t) => {
      if (!stop) setTypes(t);
    });
    return () => {
      stop = true;
    };
  }, [accepted, gates]);
  const typesRef = useRef<readonly DeskReader[]>([]);
  useEffect(() => {
    typesRef.current = types ?? [];
  }, [types]);
  // Cards found by the desk clicking their corners (#106): always for a manual-corners card,
  // and as the fallback for any card whose profile says where its grid sits.
  const corners = DESK_CORNERS && !!types?.some((t) => t.profile.grid.on_card !== undefined);
  const cornersOnly = !!types?.length && selfFinding(types).length === 0;
  const [still, setStill] = useState<Still | null>(null);
  const stillRef = useRef<Still | null>(null);
  useEffect(() => {
    stillRef.current = still;
  }, [still]);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [source, setSource] = useState<Source | null>(null);
  /** The cameras have been listed (until then, "no camera" isn't known). */
  const [listed, setListed] = useState(false);
  /** The camera this desk uses isn't plugged in (#305). */
  // The desk's remembered camera when it isn't listed, or more than one like it is (#324).
  const [missing, setMissing] = useState<Extract<
    CameraFound,
    { kind: 'gone' | 'ambiguous' }
  > | null>(null);
  const loggedMissing = useRef<string | null>(null);
  const [flash, setFlash] = useState(0);
  const cameraSection = useRef<HTMLSelectElement>(null);
  // What happens is said at once; what each frame sees only once it has held (#233).
  const hold = useRef(new StatusHold());
  // Kept as a message key and values, and put into words when drawn (#310).
  const [status, setStatus] = useState<Said>(() => hold.current.say(said('scan.start')));
  const say = useCallback((message: Said) => setStatus(hold.current.say(message)), []);
  const sayHeld = useCallback((message: Said) => setStatus(hold.current.hold(message)), []);
  // The Manual entry hint follows the message shown, not each frame's (#328).
  const notFound = saysNotFound(status);
  const cutOffRun = useRef(new CutOffRun());
  // The outline on the picture (#233): searching, steadying (a card found, lying still), read.
  const [phase, setPhase] = useState<'searching' | 'steadying' | 'read'>('searching');
  // The frames, small, to tell a hand or a sliding card from a card lying still (#233), and a
  // frame damaged on its way from the camera from either (#393).
  const frameWatch = useRef(new FrameWatch());
  // Damaged frames counted for the log, and whether the camera's picture is breaking up (#393).
  const damagedFrames = useRef(new DamagedFrames());
  // The camera swaying in the wind, logged as each windy spell starts (#397).
  const swayLog = useRef(new SwayLog());
  const [breakingUp, setBreakingUp] = useState(false);
  // Frames running with no card, while waiting for a card taken to be lifted off (#233).
  const liftRun = useRef(0);
  // Whether that card still lies where it did, or another has taken its place.
  const lift = useRef(new LiftWatch());
  const goneAt = useRef<number | null>(null);
  // A card with no label is for the rider found here: picked from the list, or a whole number typed.
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  // A card read whose label didn't: its reading, while the desk is asked whose it is.
  const [whose, setWhose] = useState<TypedReading | null>(null);
  const whoseRef = useRef(false);
  // The rider box was asked for, or used for, the card on the mat: emptied once it's lifted off,
  // so the next card is never given this one's rider.
  const boxForCard = useRef(false);
  const emptyRun = useRef(0);
  // The lap chosen for a card that couldn't be read (#207), for the rider typed.
  const [unreadLap, setUnreadLap] = useState<{ number: number; lap: number } | null>(null);
  // A reading waiting for Enter or Esc: the desk says nothing else until it's dealt with (#233).
  const shownRef = useRef<Shown | null>(null);
  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);
  const [last, setLast] = useState<Last | null>(null);
  // The desk's recent actions change outside React (deskUndo): count them to show Undo afresh.
  const [, setActions] = useState(0);
  const undoing = useRef(false);
  const [error, setError] = useState<AppError | null>(null);
  const [sound, setSound] = useState(() => remembered(SOUND_KEY, true));
  const [showStats, setShowStats] = useState(() => remembered(STATS_KEY, false));
  // How the reading is shown (#234): the row, the card drawn, or both; kept on this laptop.
  const [view, setView] = useState<ReadingView>(savedView);
  const { ref: deskBox, width: deskWidth } = useElementSize();
  const cardBeside = view !== 'row' && deskWidth >= CARD_BESIDE_MIN;
  const [practiceFrame, setPracticeFrame] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const practice = useRef<RgbaImage | null>(null);
  const gate = useRef(new SteadyGate());
  // A card lying there that the reader can't place: its frame is kept once (#203).
  const unread = useRef(new UnreadWatch());
  // Whether a card-shaped area has lain still for the settle time, so is a card there (#272).
  const settle = useRef(new SettleWatch());
  // Such a card with no label read: offered to the Review queue for a rider typed (#207).
  const [unreadable, setUnreadable] = useState<Unreadable | null>(null);
  // A card is there but the desk can't find or read it (#158).
  const riderInput = useRef<HTMLInputElement>(null);
  // Frames running that showed a card no accepted type matches, and the offer to set it up.
  const unknownRun = useRef(0);
  const [unknownCard, setUnknownCard] = useState(false);
  /** Cards keep reading small in the picture: suggest moving the camera closer (#206). */
  const [smallCard, setSmallCard] = useState(false);
  const smallRun = useRef(0);
  const smallOffered = useRef(false);
  // The reading whose QR code is being looked for again while the desk is asked whose card it is,
  // and when it last was.
  const labelAgain = useRef<{ readonly for: Shown; at: number } | null>(null);
  // After a card is dealt with, wait for it to be lifted off before reading the next.
  const waitingForLift = useRef(false);
  const busy = useRef(false);
  // Whether the card is on the black mat (#205, #392), and whether to say so: with the sides of
  // the picture that show something else, when only some do (#271).
  const matWatch = useRef(new MatWatch());
  const [offMat, setOffMat] = useState<{ readonly sides: readonly ViewSide[] } | null>(null);
  // "One card at a time" has been said (and beeped) for the cards in view now (#202).
  const oneCardSaid = useRef(false);
  // Frames of the card on the mat its label's QR code was looked for in (#595), for the log.
  const labelTries = useRef(0);
  // Steady frames running in which a card read but no label was found (#299).
  const noLabelRun = useRef(0);
  // The rider the card's printed number suggested (#299), until the card is saved or lifted:
  // a rider typed for it instead is kept as the suggestion changed.
  const suggestedRef = useRef<number | null>(null);
  // What the label's print read as on the last frame: suggested once two running agree.
  const lastPrint = useRef<PrintedNumber | null>(null);
  // A save in flight: Enter pressed twice, or a second read, mustn't save the card again.
  const saving = useRef(false);
  const deskRef = useRef<CardDesk | null>(null);
  const typedRef = useRef('');
  const typed = picked !== null ? String(picked) : typedNumber(query, desk?.riders ?? []);
  useEffect(() => {
    deskRef.current = desk;
    typedRef.current = typed;
  }, [desk, typed]);

  useEffect(() => {
    void window.tscore.cardDesk().then((r) => (r.ok ? setDesk(r.value) : setError(r.error)));
    const media = navigator.mediaDevices;
    if (!media) return;
    // The cameras, again whenever one is plugged in or out: the desk's camera, unplugged, is
    // said at the top, and picked up again when it's back (#305).
    const list = () =>
      void media
        .enumerateDevices()
        .then((all) => {
          const cams = all.filter((d) => d.kind === 'videoinput');
          setCameras(cams);
          setListed(true);
          // Found by its deviceId, or by its USB id and name when that changed (#324).
          const store = localStore();
          const saved = savedCamera(store);
          const found = findSaved(saved, cams);
          const pick = found.kind === 'found' ? found.deviceId : null;
          if (found.kind === 'found' && found.moved && saved) {
            const now = cams.find((c) => c.deviceId === pick);
            if (now) rememberCamera(store, now);
            logFound('matched', saved, cams);
          }
          if (found.kind === 'gone' || found.kind === 'ambiguous') {
            setMissing(found);
            // Logged once each time it goes missing, with the cameras listed.
            const what = found.kind === 'gone' ? 'missing' : 'ambiguous';
            if (loggedMissing.current !== what) logFound(what, found.saved, cams);
            loggedMissing.current = what;
          } else {
            setMissing(null);
            loggedMissing.current = null;
          }
          setSource((s) => {
            if (s?.kind === 'practice') return s;
            if (s?.kind === 'camera' && cams.some((c) => c.deviceId === s.deviceId)) return s;
            return pick ? { kind: 'camera', deviceId: pick } : null;
          });
        })
        .catch(() => {
          setCameras([]);
          setListed(true);
        });
    list();
    media.addEventListener?.('devicechange', list);
    return () => media.removeEventListener?.('devicechange', list);
  }, [event]);

  // Start the camera, at its whole frame and turned as chosen for it (#237).
  const cam = useCamera(source?.kind === 'camera' ? source.deviceId : null, cameras, video, {
    live: () => say(said('scan.place')),
    failed: () => say(said('scan.noCamera')),
  });
  // The camera kept right for the light between cards (#326); a ref for the frame loop.
  const cameraName =
    source?.kind === 'camera'
      ? (cameras.find((c) => c.deviceId === source.deviceId)?.label ?? '')
      : '';
  const light = useLightAdjust(source?.kind === 'camera' ? cam : null, cameraName);
  const lightRef = useRef(light);
  lightRef.current = light;
  // The camera's exposure settings and how bright its picture is, logged now and then, so
  // flicker or exposure hunting shows in the problem report; started again for another camera.
  const lightLog = useRef(new LightLog());
  // How fast the desk goes (#413): each frame's time and each card's save, logged with the light.
  const pace = useRef(new DeskPace());
  // Resting while nothing happens on the mat, to save the laptop's battery; off reads every picture.
  const [restOn, setRestOn] = useSavedSwitch('tscore.scan.rest');
  const restOnRef = useRef(restOn);
  restOnRef.current = restOn;
  const rest = useRef(new DeskRest());
  // Nothing is read while the brightness reminder covers the desk.
  const reminder = useCameraReminder();
  const covered = useRef(false);
  covered.current = reminder.opened;
  const glance = useRef<ReturnType<typeof glancer> | null>(null);
  // Reads each frame off the screen's thread; closed with the desk.
  const reader = useRef<BackgroundReader | null>(null);
  useEffect(
    () => () => {
      reader.current?.close();
      reader.current = null;
    },
    [],
  );
  const camNow = useRef({ cam, name: cameraName });
  camNow.current = { cam, name: cameraName };
  useEffect(() => {
    lightLog.current = new LightLog();
  }, [cam.key]);

  /**
   * The current frame, scaled to READ_WIDTH, and (from a camera with more pixels) how it was made
   * from the camera's full-resolution picture (#206).
   */
  const grab = useCallback((): {
    frame: RgbaImage;
    canvas: HTMLCanvasElement;
    turned?: Turned;
  } | null => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    if (source?.kind === 'practice') {
      const p = practice.current;
      if (!p) return null;
      canvas.width = p.width;
      canvas.height = p.height;
      ctx.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
      return { frame: p, canvas };
    }
    return grabCamera(video.current, cam.rotation, READ_WIDTH);
  }, [source, cam.rotation]);

  const save = useCallback(
    /**
     * Save the card; `missed`: the empty sections the desk chose to score as missed (#291);
     * `toReview`: send a probable reading to the Review queue undecided instead (R).
     */
    async (s: Shown, missed: readonly number[] = [], toReview = false) => {
      if (s.verdict.kind === 'problem' || saving.current) return;
      // Whichever key or button asked: never on a lap nobody chose.
      if (lapToChoose(s, deskRef.current)) return;
      if (missed.length > 0 && s.verdict.kind !== 'review') return;
      if (toReview && !canSendProbable(s.verdict)) return;
      saving.current = true;
      const v =
        toReview && canSendProbable(s.verdict)
          ? probableToReview(s.verdict)
          : s.verdict.kind === 'review' && missed.length > 0
            ? {
                ...s.verdict,
                ...scoredMissed(
                  s.verdict,
                  missed,
                  missedSectionScore(deskRef.current?.sectionRule),
                ),
              }
            : s.verdict;
      let r: Awaited<ReturnType<typeof window.tscore.saveScan>>;
      try {
        const image = s.image ? new Uint8Array(await s.image.arrayBuffer()) : new Uint8Array();
        const saveStart = performance.now();
        r = await window.tscore.saveScan({
          number: s.id.number,
          day: s.id.day,
          lap: s.id.lap,
          scores: v.scores,
          confidence: v.confidence,
          reasons: v.kind === 'review' ? v.reasons : v.scores.map(() => null),
          image,
          cardType: s.type.profile.id,
          ...(s.labelLook && { labelLook: s.labelLook }),
          labelTries: labelTries.current,
          ...(s.paper && { paper: s.paper }),
          ...(s.framesDiffer && { framesDiffer: s.framesDiffer }),
          ...(s.view && { view: s.view }),
          ...(s.shadow && { shadow: true }),
          ...(toReview && { probableToReview: true }),
          rider: riderFound(s.id),
          ...(s.id.lapFrom && { lapFrom: s.id.lapFrom }),
          // A card holding two laps (#513): the rows of each lap the scores are for.
          ...(s.onCard &&
            (v.laps ?? 1) > 1 && { lapRows: s.onCard.slice(0, v.laps).map((l) => l.rows) }),
        });
        if (r.ok) pace.current.saved(performance.now() - saveStart);
      } finally {
        saving.current = false;
      }
      if (!r.ok) {
        setError(r.error);
        beep(false);
        return;
      }
      setDesk(r.value);
      const undecided = v.scores.filter((x) => x === null).length;
      const laps = v.laps ?? 1;
      const who = lastWho(r.value, s.id, laps);
      // With more than one card type, say which this card was read as.
      const readAs = r.value.cardTypes.length > 1 ? s.type.profile.name : null;
      const shadow = s.shadow === true;
      // Noted for Undo (#292): what the desk did, and the reading it chose for.
      noteAction(event.folder, {
        number: s.id.number,
        day: s.id.day,
        lap: s.id.lap,
        ...(laps > 1 && { laps }),
        action: missed.length > 0 ? 'missed' : undecided ? 'review' : 'saved',
        at: Date.now(),
        ...(missed.length > 0 && { missed }),
        ...(s.verdict.kind === 'review' && { shown: s }),
      });
      setActions((n) => n + 1);
      setLast(
        undecided
          ? { kind: 'review', ...who, count: undecided, readAs, shadow }
          : {
              kind: 'saved',
              ...who,
              scores: byLap(v.scores, laps),
              readAs,
              shadow,
              ...(missed.length > 0 && { missed }),
              ...(v.kind === 'review' && v.probable.length > 0 && { probable: v.probable }),
            },
      );
      beep(undecided === 0);
      setShown(null);
      setQuery('');
      setPicked(null);
      suggestedRef.current = null;
      waitingForLift.current = true;
      say(said('scan.lift'));
    },
    [say, event.folder],
  );

  /**
   * A card the desk couldn't read goes to the Review queue for this rider, day and lap (#207),
   * with its photo, flagged to be entered by hand. Results stay provisional until it is.
   */
  const sendUnread = useCallback(
    async (id: Identity, jpeg: Uint8Array) => {
      const current = deskRef.current;
      if (!current || saving.current) return;
      // A card holding two laps (#513): both go to the Review queue, to be entered by hand.
      const onCard = lapsOnThisCard(id, current.riders, cardLapsOf(current), current.cardRows);
      const problem = identityProblem(id, current.riders, current.cards, onCard);
      const perLap = current.riders.find((r) => r.number === id.number)?.rides[id.day]?.sections;
      const sections = perLap ? perLap * onCard.length : 0;
      if (problem !== null || !sections) {
        say(problem ?? SAY_NOTHING);
        beep(false);
        return;
      }
      saving.current = true;
      let r: Awaited<ReturnType<typeof window.tscore.saveScan>>;
      try {
        r = await window.tscore.saveScan({
          number: id.number,
          day: id.day,
          lap: id.lap,
          scores: Array.from({ length: sections }, () => null),
          confidence: Array.from({ length: sections }, () => null),
          reasons: Array.from({ length: sections }, () => UNREAD_REASON),
          image: jpeg,
          rider: riderFound(id),
          ...(id.lapFrom && { lapFrom: id.lapFrom }),
          ...(onCard.length > 1 && { lapRows: onCard.map((l) => l.rows) }),
        });
      } finally {
        saving.current = false;
      }
      if (!r.ok) {
        setError(r.error);
        beep(false);
        return;
      }
      setDesk(r.value);
      setUnreadable(null);
      setUnreadLap(null);
      setQuery('');
      setPicked(null);
      setLast({ kind: 'unread', ...lastWho(r.value, id, onCard.length) });
      beep(false);
    },
    [say],
  );

  /**
   * Open Manual entry (#158): for the rider typed, at their next lap, when one is; otherwise
   * Manual entry itself.
   */
  function enterByHand() {
    if (!onManualEntry) return;
    const current = deskRef.current;
    const n = Number(typedRef.current);
    const rider = current?.riders.find((x) => x.number === n);
    if (!current || !rider) return onManualEntry();
    const day = current.days.length > 1 ? dayToday(current.days) : 1;
    onManualEntry({ number: n, day, lap: nextLap(rider, day, current.cards), imagePath: null });
  }

  /** Who a card not read is for (#207): the rider typed, and the lap chosen or the next one due. */
  function unreadId(): Identity | null {
    const rider = typed ? desk?.riders.find((x) => x.number === Number(typed)) : undefined;
    if (!desk || !rider) return null;
    const day = desk.days.length > 1 ? dayToday(desk.days) : 1;
    const chosen = unreadLap?.number === rider.number ? unreadLap.lap : null;
    return {
      number: rider.number,
      day,
      lap: chosen ?? nextLap(rider, day, desk.cards, desk.lapsOnCard),
      lapFrom: chosen === null ? 'next' : 'chosen',
      from: 'typed',
    };
  }

  /** Empty the rider box, and stop asking whose card it is. */
  const forgetRider = useCallback(() => {
    boxForCard.current = false;
    emptyRun.current = 0;
    whoseRef.current = false;
    setWhose(null);
    setQuery('');
    setPicked(null);
  }, []);

  /**
   * Keep the frame of a card the desk couldn't read (#203), at the size it was read, with a
   * full-resolution frame from the camera when it's bigger, and what the desk knew about it.
   */
  const keepUnread = useCallback(
    (
      got: { frame: RgbaImage; canvas: HTMLCanvasElement; held: HeldPicture | null },
      reason: Unread,
      tried: Tried,
    ) => {
      let label = readLabel(got.frame);
      // What the camera showed (#275): its levels and sharpness, for checking its tones later.
      const measured = measureFrame(got.frame);
      // The whole picture as it was when the frame was taken, not the camera's now.
      const full = got.held && wholeCanvas(got.held.picture, got.held.turned.rotation);
      // No label in the frame: looked for in the full-size picture too, and noted (#299).
      let labelFullSize: boolean | undefined;
      const fullPixels =
        !label && full
          ? full.getContext('2d')?.getImageData(0, 0, full.width, full.height)
          : undefined;
      if (fullPixels) {
        label = readLabel(fullPixels);
        labelFullSize = label !== null;
      }
      const camera =
        source?.kind === 'camera'
          ? (cameras.find((c) => c.deviceId === source.deviceId)?.label ?? null)
          : null;
      const jpeg = (c: HTMLCanvasElement) =>
        new Promise<Uint8Array | null>((done) =>
          c.toBlob(
            (b) => (b ? void b.arrayBuffer().then((a) => done(new Uint8Array(a))) : done(null)),
            'image/jpeg',
            0.9,
          ),
        );
      void (async () => {
        const [small, big] = await Promise.all([jpeg(got.canvas), full ? jpeg(full) : null]);
        if (!small) return;
        await window.tscore.keepUnreadCard(small, big, {
          reason,
          tried,
          label,
          camera,
          resolution: { width: got.frame.width, height: got.frame.height },
          fullResolution: full && big ? { width: full.width, height: full.height } : null,
          measured,
          ...(labelFullSize !== undefined && { labelFullSize }),
        });
        // Its label read: it goes to the Review queue to be entered by hand (#207). If not,
        // the desk offers to send it for a rider typed.
        const id = fromLabel(label, event.setup.event.code, deskRef.current?.lapsOnCard);
        if (id) await sendUnread(id, small);
        else setUnreadable({ jpeg: small });
      })();
    },
    [source, cameras, event.setup.event.code, sendUnread],
  );

  /** A card read (found by itself, or from its corners): who it's for, then save or show it. */
  const take = useCallback(
    (
      { card, type }: TypedReading,
      got: {
        frame: RgbaImage;
        canvas: HTMLCanvasElement;
        full?: (box: FrameBox) => RgbaImage | null;
      },
    ) => {
      const current = deskRef.current;
      if (!current) return;
      setUnreadable(null);
      // One card at a time (#202): another card in view, two labels, or a label not on this
      // card, and nothing is read, so a reading never takes another card's identity.
      // A label the reading frame misses is looked for again in the camera's full-size
      // picture (#299).
      labelTries.current++;
      const framed = checkFrame(got.frame, card, type.profile, got.full);
      if (!framed.ok) {
        setShown(null);
        say(said('scan.oneCard'));
        setPhase('searching');
        gate.current.reset();
        if (!oneCardSaid.current) beep(false);
        oneCardSaid.current = true;
        return;
      }
      oneCardSaid.current = false;
      let id = fromLabel(framed.label, event.setup.event.code, current.lapsOnCard);
      if (id) {
        noLabelRun.current = 0;
        suggestedRef.current = null;
      }
      if (!id) {
        const day = current.days.length > 1 ? dayToday(current.days) : 1;
        const n = Number(typedRef.current);
        const rider = current.riders.find((x) => x.number === n);
        // No QR: the label's printed number suggests a rider (#299), and its printed lap the
        // lap (#408), confirmed before saving.
        const printed = rider
          ? null
          : readPrintedNumber(
              got.frame,
              card.pose,
              labelDigits(),
              new Set(current.riders.map((r) => r.number)),
              got.full,
            );
        const agreed = printAgreed(lastPrint.current, printed);
        lastPrint.current = printed;
        const suggested = current.riders.find((x) => x.number === agreed?.number);
        if (rider) {
          boxForCard.current = true;
          const was = suggestedRef.current;
          id = {
            number: n,
            day,
            lap: nextLap(rider, day, current.cards, current.lapsOnCard),
            lapFrom: 'next',
            ...(was !== null && was !== n
              ? { from: 'printed' as const, suggested: was }
              : { from: 'typed' as const }),
          };
        } else if (suggested) {
          suggestedRef.current = suggested.number;
          id = {
            number: suggested.number,
            day,
            ...lapFor(suggested, day, current.cards, agreed?.lap ?? null, current.lapsOnCard),
            from: 'printed',
            suggested: suggested.number,
          };
        } else {
          setShown(null);
          // Looked for again on the next few steady frames before saying so (#299).
          noLabelRun.current++;
          if (!whoseRef.current && noLabelRun.current < NO_LABEL_FRAMES) {
            say(said('scan.reading'));
            return;
          }
          say(said('scan.noLabel'));
          if (!whoseRef.current) {
            // Asked once, with a beep and the cursor in the rider box, ready for the number.
            whoseRef.current = true;
            boxForCard.current = true;
            setWhose({ card, type });
            beep(false);
            if (!typingIn(document.activeElement)) riderInput.current?.focus();
          }
          return;
        }
      }
      whoseRef.current = false;
      setWhose(null);
      // Saved by itself only with automatic saving on (#314), the desk's choice for every card
      // type. A rider suggested from the printed number (#299) is always confirmed by a person.
      // The laps on this card (#513): two on one card when the event says so.
      const onCard = lapsOnThisCard(id, current.riders, cardLapsOf(current), type.profile.rows);
      const others = couldAlsoBe(type, typesRef.current);
      const read = verdict(
        card,
        id,
        current.riders,
        current.cards,
        type.profile,
        // A gate trial's card is always confirmed by a person (ADR 0018): a hole misread changes
        // its sum without anything looking wrong.
        // So is a card another of the event's types could be (#658).
        current.autoSaving.on && current.sectionRule !== 'sum_of_gates' && others.length === 0,
        onCard,
      );
      const asSuggested = id.from === 'printed' && id.suggested === id.number;
      const whom = current.riders.find((x) => x.number === id.number);
      const v = asSuggested || lapIsGuess(id, whom, current.lapsOnCard) ? confirmed(read) : read;
      // A shadow on the card's paper (#271): said with the reading, and counted.
      const c = cornersFromPose(card.pose, type.profile);
      const outline = c && [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
      lift.current.taken(got.frame, outline, id);
      const shadow = !!outline && !cardLight(got.frame, outline, card.pose).even;
      const look = framed.byGrid
        ? 'grid'
        : framed.softened
          ? 'softened'
          : framed.fullSize
            ? 'fullSize'
            : null;
      const paper = paperLevel(got.frame, card.pose);
      const shownNow: Shown = {
        id,
        card,
        type,
        verdict: v,
        image: null,
        shadow,
        onCard,
        ...(others.length > 0 && { couldAlsoBe: others }),
        ...(look && { labelLook: look }),
        ...(paper && { paper }),
        ...(gate.current.differ && { framesDiffer: gate.current.differ }),
      };
      lightRef.current.add(card.measured);
      if (v.kind === 'problem') {
        setShown(shownNow);
        say(v.said);
        waitingForLift.current = true;
        liftRun.current = 0;
        setPhase('read');
        beep(savedCard(current.cards, id) ? 'already' : false);
        return;
      }
      // Taken: wait for lift-off now, not when the save finishes, or the next read (every
      // quarter second) sees the same card and saves it again.
      waitingForLift.current = true;
      liftRun.current = 0;
      setPhase('read');
      got.canvas.toBlob(
        (blob) => {
          const withImage = {
            ...shownNow,
            image: blob,
            view: photoView(card.pose, type.profile, got.frame, card.rows),
          };
          if (v.kind === 'save') {
            // After the desk's delay, counting down where Esc stops it (#314).
            if (current.autoSaving.delaySeconds === 0) void save(withImage);
            else {
              setShown(withImage);
              say(said('scan.autoSaving.counting'));
            }
          } else {
            setShown(withImage);
            say(
              askFor(
                id,
                v,
                current.riders,
                missedSectionScore(current.sectionRule),
                current.lapsOnCard,
              ),
            );
          }
        },
        'image/jpeg',
        0.85,
      );
    },
    [event.setup.event.code, save, say],
  );

  // The reading loop.
  useEffect(() => {
    if (!source) return;
    let alive = true;
    rest.current.wake();
    const pass = async () => {
      if (busy.current || covered.current) return;
      const started = performance.now();
      // The card dealt with has gone: ready for the next.
      const nextCard = () => {
        waitingForLift.current = false;
        liftRun.current = 0;
        goneAt.current = null;
        suggestedRef.current = null;
        lastPrint.current = null;
        labelTries.current = 0;
        gate.current.reset();
        unread.current.reset();
        settle.current.reset();
        setShown(null);
        if (boxForCard.current) forgetRider();
        setPhase('searching');
      };
      // Taken before the picture is read, so anything put down meanwhile differs from it.
      const small =
        restOnRef.current && source.kind === 'camera'
          ? (glance.current ??= glancer())(video.current)
          : null;
      if (!rest.current.next(small, waitingForLift.current, started)) return;
      let showed: RestView = 'other';
      let stirring = false;
      busy.current = true;
      let away = 0;
      let held: HeldPicture | null = null;
      try {
        const grabbed = grab();
        const current = deskRef.current;
        if (!current) return;
        if (!types) return;
        if (types.length === 0) {
          say(said('scan.cantReadCard'));
          return;
        }
        if (stillRef.current) return;
        if (cornersOnly && !DESK_CORNERS) {
          // Read only from corners marked on the desk, which is hidden (#158): Manual entry.
          say(said('scan.cantReadCard'));
          return;
        }
        if (cornersOnly || (source.kind === 'practice' && source.corners)) {
          if (!waitingForLift.current) say(said('scan.markCornersPrompt'));
          return;
        }
        // A frame damaged on its way from the camera (a jiggled cable, a USB problem) is skipped,
        // not read or taken for movement; counted for the log, and said when it keeps happening
        // (#393).
        const thumb = grabbed ? frameThumb(grabbed.frame) : null;
        const step = thumb ? frameWatch.current.push(thumb) : null;
        if (thumb && step && !step.damaged && source.kind === 'camera') {
          const track = camNow.current.cam.track();
          const reading = track
            ? lightLog.current.push(
                meanLevel(thumb.grey),
                step.moving,
                Date.now(),
                lightSettings((track.getSettings?.() ?? {}) as Record<string, unknown>),
              )
            : null;
          if (reading) {
            void window.tscore
              ?.deskLight?.({
                camera: camNow.current.name,
                adjusting: lightRef.current.on,
                ...reading,
                ...(reading.why === 'start' && {
                  can: lightRanges((track?.getCapabilities?.() ?? {}) as Record<string, unknown>),
                }),
                pace: { ...pace.current.take(), rest: rest.current.take() },
              })
              .catch(() => undefined);
          }
        }
        if (step) {
          const d = damagedFrames.current.push(step.damaged);
          setBreakingUp(d.warn);
          if (d.log) {
            void window.tscore
              ?.deskDamagedFrames?.({ damaged: d.total, frames: d.frames, breakingUp: d.warn })
              .catch(() => undefined);
          }
          const w = swayLog.current.push(step.sway);
          if (w.log) {
            void window.tscore
              ?.deskSway?.({
                swayed: w.swayed,
                frames: w.frames,
                most: w.most,
                blurred: gate.current.blurred,
              })
              .catch(() => undefined);
          }
          if (step.skip) return;
        }
        // Something moving in view: a hand, or a card being slid into place (#233).
        const moving = !!step?.moving;
        stirring = moving;
        const asking = shownRef.current?.verdict.kind === 'review';
        if (asking && moving) lift.current.stir();
        // Waiting for the card to be lifted off: only whether it still lies there, which is far
        // quicker than reading the picture, unless its label may be another card's.
        const lying =
          waitingForLift.current && !asking && grabbed
            ? lift.current.see(grabbed.frame, moving)
            : 'unknown';
        if (lying === 'gone') {
          goneAt.current ??= started;
          liftRun.current++;
          if (liftRun.current >= LIFT_FRAMES) {
            pace.current.lifted(performance.now() - goneAt.current);
            nextCard();
            say(said('scan.placeNext'));
            // The mat is clear: the moment to step the camera for the light (#326).
            lightRef.current.between();
          }
          return;
        }
        if (lying !== 'unknown') {
          goneAt.current = null;
          liftRun.current = 0;
          showed = 'lift';
          if (lying === 'there') return;
        }
        // Read off the screen's thread, so the desk answers keys and buttons meanwhile. The
        // camera's whole picture is held as it is now: a label or a small card is looked up in
        // the picture the card was read from, never in a later one with another card in it.
        let read: BackgroundRead | null = null;
        if (grabbed) {
          const sent = performance.now();
          held = await holdPicture(video.current, grabbed.turned);
          const wantView = !waitingForLift.current && shownRef.current?.verdict.kind !== 'review';
          read = await (reader.current ??= new BackgroundReader()).read(
            grabbed.frame,
            types,
            held,
            wantView,
          );
          held = read?.held ?? null;
          away = performance.now() - sent;
          // The desk moved on while the frame was away: another camera, paused, or closed.
          if (!read || !alive || stillRef.current) return;
        }
        const picture = held;
        const got = grabbed && {
          ...grabbed,
          held: picture,
          ...(picture && {
            full: (box: FrameBox) => cutFull(picture.picture, picture.turned, box),
          }),
        };
        const r = read?.result ?? ({ ok: false, reason: 'NO_CARD' } as const);
        const card = r.ok ? r.reading.card : null;
        // The area round the card must be the dark, even mat (#205), judged against the card's
        // paper (#392): raised and cleared after a few frames running, so a passing hand or a
        // mat close to the limit doesn't make it flicker.
        if (got) {
          const c = r.ok ? cornersFromPose(r.reading.card.pose, r.reading.type.profile) : null;
          const outline = c && [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
          const off = matWatch.current.push(got.frame, outline).warn;
          // Which sides of the picture show something else (#271): a 4:3 picture can show the
          // table below the mat.
          const sides = off ? offMatSides(got.frame, outline, { warned: true }) : [];
          setOffMat((was) =>
            !off ? null : was && was.sides.join() === sides.join() ? was : { sides },
          );
        }
        if (card) {
          smallRun.current = smallInFrame(card.pose) ? smallRun.current + 1 : 0;
          if (smallRun.current >= SMALL_FRAMES && !smallOffered.current) {
            smallOffered.current = true;
            setSmallCard(true);
          }
        }
        // A reading waits for Enter or Esc: nothing else is said until it's dealt with (#233).
        const asked = shownRef.current;
        if (asked?.verdict.kind === 'review') {
          // …except its label's QR code, when the rider is only suggested from the printed number:
          // the light changes and the card moves, and a QR code is surer than a person's Enter.
          // The card is read afresh from the frames with that code, so a card swapped meanwhile
          // never gets the last one's scores.
          if (asked.id.from !== 'printed' || asked.id.suggested !== asked.id.number) return;
          if (labelAgain.current?.for !== asked) {
            labelAgain.current = { for: asked, at: performance.now() };
            gate.current.reset();
          }
          const steady = r.ok ? gate.current.push(r.reading.card) : null;
          if (!steady || !r.ok || !got || saving.current) return;
          if (performance.now() - labelAgain.current.at < LABEL_AGAIN_MS) return;
          labelAgain.current.at = performance.now();
          const seen = checkFrame(got.frame, steady, r.reading.type.profile, got.full);
          const id = seen.ok && fromLabel(seen.label, event.setup.event.code, current.lapsOnCard);
          // (Taken, the same frame is looked at again: one try, counted there.)
          if (id) take({ ...r.reading, card: steady }, got);
          else labelTries.current++;
          return;
        }
        if (lying === 'look') {
          // Another card's QR code: the last one went without the desk seeing it go. This one is
          // read afresh, from its own frames.
          const seen =
            r.ok && got && checkFrame(got.frame, r.reading.card, r.reading.type.profile, got.full);
          const label = seen && seen.ok ? seen.label : null;
          if (lift.current.swapped(fromLabel(label, event.setup.event.code, current.lapsOnCard))) {
            pace.current.swapped();
            nextCard();
            say(said('scan.reading'));
          }
          return;
        }
        if (waitingForLift.current) {
          // Lifted off once no card has been seen for a few frames running, so one frame the
          // reader misses doesn't read the same card again (#233).
          liftRun.current = card ? 0 : liftRun.current + 1;
          if (card) showed = 'lift';
          if (liftRun.current >= LIFT_FRAMES) {
            nextCard();
            say(said('scan.placeNext'));
            // The mat is clear: the moment to step the camera for the light (#326).
            lightRef.current.between();
          }
          return;
        }
        // A card tScore doesn't recognise: a black column that no accepted type fits.
        unknownRun.current = !r.ok && r.reason === 'UNSURE' ? unknownRun.current + 1 : 0;
        if (unknownRun.current >= UNKNOWN_FRAMES && onSetUpCard && !unknownOffered) {
          unknownOffered = true;
          setUnknownCard(true);
        }
        // A card there that can't be read: keep its frame, once (#203). Only a card-shaped area
        // lying still, with no hand in view: not the empty mat's shadow or mesh, a card moving,
        // or a hand (#272).
        const onMat = read?.view ?? null;
        const settled = settle.current.push(onMat?.card ?? null, moving);
        const state = matState(r.ok, onMat, settled);
        if (card || onMat?.card) showed = 'card';
        else if (state === 'empty' && !r.ok && r.reason === 'NO_CARD') showed = 'empty';
        // The card the rider box was for is gone: the next one is asked about afresh.
        emptyRun.current = state === 'empty' ? emptyRun.current + 1 : card ? 0 : emptyRun.current;
        if (emptyRun.current >= LIFT_FRAMES) {
          labelTries.current = 0;
          if (boxForCard.current) forgetRider();
        }
        if (unread.current.push(state) && got && !r.ok) {
          keepUnread(got, r.reason, r.tried ?? []);
        }
        // Burnt out to white, it may be the light that stops it being read: no card read would
        // ever step the camera, so this one does.
        if (got && state === 'there') lightRef.current.unread(measureFrame(got.frame));
        else if (state === 'empty') lightRef.current.unreadOver();
        if (!r.ok) {
          oneCardSaid.current = false;
          noLabelRun.current = 0;
          lastPrint.current = null;
          gate.current.push(null);
          setPhase('searching');
          const says = notReadSays(r.reason, { moving, view: onMat, there: state === 'there' });
          if (says) sayHeld(said(says));
          // "Card cut off" for a long run with nothing on the mat: logged once, with the
          // picture's levels, so a light mat taken for a card's edge can be diagnosed (#328).
          if (got && cutOffRun.current.push(r.reason, state === 'there' || !!onMat?.card)) {
            const m = measureFrame(got.frame);
            void window.tscore
              ?.deskCutOffRun?.({
                frames: CUT_OFF_LOG_FRAMES,
                measures: { mat: m.mat, paper: m.paper, matShare: m.matShare },
              })
              .catch(() => undefined);
          }
          return;
        }
        cutOffRun.current.push(null, true);
        // The card's frames combined row by row once it has lain still (#209).
        const steady = gate.current.push(r.reading.card);
        if (!steady) {
          setPhase('steadying');
          // "Reading…" at once for a card lying still; while it moves, the calm message.
          if (moving) sayHeld(said('scan.settling'));
          else say(said('scan.reading'));
          return;
        }
        if (got) take({ ...r.reading, card: steady }, got);
      } finally {
        held?.picture.close();
        busy.current = false;
        const ended = performance.now();
        rest.current.saw(showed, stirring, small, ended);
        const ms = ended - started;
        pace.current.frame(ms, ms - away);
      }
    };
    const timer = setInterval(() => void pass(), EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [
    source,
    grab,
    take,
    types,
    cornersOnly,
    onSetUpCard,
    keepUnread,
    say,
    sayHeld,
    forgetRider,
    event.setup.event.code,
  ]);

  /** Esc while a clear card counts down (#314): it waits for a person, as with saving off. */
  const stopAutoSave = useCallback(
    (s: Shown) => {
      const current = deskRef.current;
      if (!current) return;
      const v = verdict(
        s.card,
        s.id,
        current.riders,
        current.cards,
        s.type.profile,
        false,
        s.onCard,
      );
      setShown({ ...s, verdict: v });
      say(said('scan.confirm'));
    },
    [say],
  );

  /**
   * The desk changes the lap of a card whose lap didn't come from its QR code (#408): the card is
   * judged again for that lap (a lap already in shows as already saved).
   */
  const changeLap = useCallback(
    (s: Shown, lap: number) => {
      const current = deskRef.current;
      if (!current || s.id.from === 'label') return;
      if (lap === s.id.lap && !lapToChoose(s, current)) return;
      const id: Identity = { ...s.id, lap, lapFrom: 'chosen' };
      const onCard = lapsOnThisCard(id, current.riders, cardLapsOf(current), s.type.profile.rows);
      const read = verdict(
        s.card,
        id,
        current.riders,
        current.cards,
        s.type.profile,
        false,
        onCard,
      );
      const v = id.from === 'printed' && id.suggested === id.number ? confirmed(read) : read;
      // A lap already in waits for the card to be lifted, as when it's first read, so the card
      // still on the mat isn't read again over the desk's choice.
      if (v.kind === 'problem') {
        waitingForLift.current = true;
        liftRun.current = 0;
      }
      setShown({ ...s, id, verdict: v, onCard });
      say(
        v.kind === 'problem'
          ? v.said
          : askFor(
              id,
              v,
              current.riders,
              missedSectionScore(current.sectionRule),
              current.lapsOnCard,
            ),
      );
    },
    [say],
  );

  // L steps the lap of a card whose lap didn't come from its QR code (#408), and while the lap is
  // still to be chosen, its number chooses it. Never while typing.
  useEffect(() => {
    if (!shown || shown.id.from === 'label' || shown.verdict.kind === 'save') return;
    const rider = deskRef.current?.riders.find((r) => r.number === shown.id.number);
    const perCard = deskRef.current?.lapsOnCard ?? 1;
    if (lapChoices(rider, shown.id.day, perCard).length < 2) return;
    const laps = rider?.rides[shown.id.day]?.laps ?? 0;
    const guess = lapIsGuess(shown.id, rider, perCard);
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'l' || e.key === 'L') {
        if (typingIn(e.target)) return;
        e.preventDefault();
        // The first L takes the next lap due; after that it steps on.
        changeLap(shown, guess ? shown.id.lap : stepLap(shown.id.lap, laps, perCard));
        return;
      }
      const chosen = guess ? lapForKey(e.key, rider, shown.id.day, perCard) : null;
      if (chosen === null || typingIn(e.target)) return;
      e.preventDefault();
      changeLap(shown, chosen);
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [shown, changeLap]);

  // The rider's number typed and only the lap left: out of the rider box, so the lap's number or L
  // chooses it at once, with no Enter first. With no lap to choose the box keeps the cursor, so an
  // Enter meant for the number never saves the card.
  useEffect(() => {
    const box = riderInput.current;
    if (!shown || !box || document.activeElement !== box) return;
    if (typedRef.current === String(shown.id.number) && lapToChoose(shown, deskRef.current)) {
      box.blur();
    }
  }, [shown]);

  // Enter sends a card that needs a look to review; Esc reads it again. A card already saved
  // can be read again with Esc, but Enter never replaces it (#235).
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (shown?.verdict.kind === 'problem' && e.key === 'Escape') {
        if (savedCard(deskRef.current?.cards ?? [], shown.id)) readAgain();
        return;
      }
      // Counting down to save by itself (#314): Enter saves now, Esc stops it for a person.
      if (shown?.verdict.kind === 'save') {
        if (e.key === 'Enter' && !typingIn(e.target)) {
          e.preventDefault();
          void save(shown);
        } else if (e.key === 'Escape') {
          stopAutoSave(shown);
        }
        return;
      }
      if (!shown || shown.verdict.kind !== 'review') return;
      // The lap comes first: until it's chosen only Esc does anything, and a number is a lap.
      if (e.key !== 'Escape' && lapToChoose(shown, deskRef.current)) return;
      if (e.key === 'Enter' && !typingIn(e.target)) {
        e.preventDefault();
        void save(shown);
      } else if (e.key === 'Escape') {
        readAgain();
      } else if (
        // R sends a probable reading to the Review queue, to keep the desk moving; never while
        // typing a rider.
        (e.key === 'r' || e.key === 'R') &&
        canSendProbable(shown.verdict) &&
        !typingIn(e.target) &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        void save(shown, [], true);
      } else if (
        // "5" scores the empty sections as missed (#291), "0" in a gate trial (ADR 0018), never
        // while typing a rider.
        e.key === String(missedSectionScore(deskRef.current?.sectionRule)) &&
        !typingIn(e.target) &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey
      ) {
        const missed = missedSections(shown.verdict);
        if (missed.length === 0) return;
        e.preventDefault();
        void save(shown, missed);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [shown, save, stopAutoSave]);

  // A clear card saving by itself (#314): counts down the desk's delay, then saves. Lifting the
  // card off (the reading cleared), Esc or Enter end it first.
  const [ticked, setTicked] = useState<{ for: Shown; left: number } | null>(null);
  const countdown =
    shown?.verdict.kind !== 'save'
      ? null
      : ticked?.for === shown
        ? ticked.left
        : (desk?.autoSaving.delaySeconds ?? 0);
  useEffect(() => {
    if (shown?.verdict.kind !== 'save') return;
    const total = deskRef.current?.autoSaving.delaySeconds ?? 0;
    const start = Date.now();
    const tick = setInterval(() => {
      const left = total - (Date.now() - start) / 1000;
      if (left > 0) {
        setTicked({ for: shown, left });
        return;
      }
      clearInterval(tick);
      void save(shown);
    }, 100);
    return () => clearInterval(tick);
  }, [shown, save]);

  // Another rider found for a card whose rider was typed or suggested from its printed number
  // (#299): the card is read again for them, and kept as the suggestion changed.
  useEffect(() => {
    if (!shown || shown.id.from === 'label' || typed === '' || Number(typed) === shown.id.number)
      return;
    readAgain();
  }, [typed, shown]);

  const changeAutoSaving = useCallback(async (next: AutoSavingSetting) => {
    const r = await window.tscore.setAutoSaving(next);
    if (r.ok) setDesk(r.value);
    else setError(r.error);
  }, []);

  /** Freeze the picture so the desk can mark the card's corners on it. */
  const markCorners = useCallback(() => {
    const got = grab();
    if (!got) return;
    setShown(null);
    setStill({ ...got, image: got.canvas.toDataURL('image/jpeg', 0.9) });
    say(said('scan.corner1'));
  }, [grab, say]);

  const cornerPlaced = useCallback(
    (count: number) => {
      const next = Math.min(count + 1, CORNER_ORDER.length);
      say(said(`scan.corner${next}` as 'scan.corner1'));
    },
    [say],
  );

  function cornersMarked(c: CardCorners) {
    const s = still;
    if (!s || !types) return;
    const r = readCornersAsAccepted(s.frame, c, types);
    if (!r.ok) {
      beep(false);
      say(said('scan.cornersDontFit'));
      return;
    }
    setStill(null);
    waitingForLift.current = false;
    gate.current.reset();
    take(r.reading, s);
  }

  function cancelCorners() {
    setStill(null);
    say(said('scan.place'));
  }

  // M marks the corners (when no box is being typed in).
  useEffect(() => {
    if (!corners || !source || still) return;
    const keys = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if ((e.key === 'm' || e.key === 'M') && tag !== 'INPUT' && tag !== 'SELECT') {
        e.preventDefault();
        markCorners();
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [corners, source, still, markCorners]);

  /**
   * Draw a practice card: every row clear; section 3 with two holes (unclear); or sections 6
   * and 7 with no punch (empty, #291). At an event with two laps on one card (#513) it holds both
   * laps: unclear has lap 2's section 3 punched on lap 1's row, and empty has lap 2 not punched.
   */
  function startPractice(
    kind: 'clear' | 'unclear' | 'empty' | 'printed' | 'unlabelled',
    byCorners = false,
  ) {
    const d = deskRef.current;
    // The first rider still owed a card on day 1, so practice cards go round the riders.
    // (Only automated tests draw practice cards, #232: they import riders first.)
    const riding = d?.riders.filter((r) => r.status !== 'dns' && r.rides[1]) ?? [];
    const rider =
      riding.find(
        (r) =>
          !d?.cards.some(
            (c) =>
              c.number === r.number &&
              c.day === 1 &&
              c.lap === nextLap(r, 1, d.cards, d.lapsOnCard),
          ),
      ) ?? riding[0];
    if (!d || !rider) return;
    const lap = nextLap(rider, 1, d.cards, d.lapsOnCard);
    const sections = rider.rides[1]?.sections ?? 10;
    const values = d.scoreValues;
    // Drawn as the event's default card type, when it has a black column as the drawn card does.
    const first = types?.[0];
    const reader = first?.profile.locator === 'black-column' ? first.reader : REGIONAL_16;
    // The laps on the card (#513), and the rows each is punched on.
    const onCard = lapsOnThisCard(
      { number: rider.number, day: 1, lap },
      d.riders,
      cardLapsOf(d),
      first?.profile.rows ?? reader.rows,
    );
    const lastLap = onCard[onCard.length - 1]?.lap ?? lap;
    // A gate trial's card (ADR 0018): rows with several gates punched (1+3, 2, 1+2+3+5, 5, none).
    const gateRows = [[1, 3], [2], [1, 2, 3, 5], [5], [0]];
    const lapPunches = (n: number) =>
      Array.from({ length: sections }, (_, i) =>
        d.sectionRule === 'sum_of_gates'
          ? (gateRows[(i + n) % gateRows.length] ?? [0])
          : [values[(i * 7 + n) % values.length] ?? 0],
      );
    const punches: number[][] = [];
    for (const l of onCard) {
      const these = lapPunches(l.lap);
      l.rows.forEach((row, i) => {
        while (punches.length < row) punches.push([]);
        punches[row] = these[i] ?? [];
      });
    }
    const two = onCard.length > 1;
    const lap2Row = onCard[1]?.rows[2];
    if (kind === 'unclear' && two && lap2Row !== undefined && punches[2] && punches[lap2Row]) {
      // Lap 2's section 3 punched on lap 1's row (#513).
      const lap1 = punches[2][0] ?? 0;
      const lap2 = values.find((x) => x !== lap1) ?? 0;
      punches[2] = [lap1, lap2];
      punches[lap2Row] = [];
    } else if (kind === 'unclear' && punches[2]) punches[2] = [values[0] ?? 0, values[1] ?? 1];
    if (kind === 'empty' && two) for (const row of onCard[1]?.rows ?? []) punches[row] = [];
    else if (kind === 'empty') for (const i of [5, 6]) if (punches[i]) punches[i] = [];
    const look = { width: 640, height: 900, columnWidth: 36, angle: 4 };
    const drawn = syntheticCard(
      {
        punches,
        // A label whose QR code doesn't read: only its printed number (#299).
        ...(kind === 'printed' && {
          label: qrMatrix('NO LABEL'),
          labelPlace: { v: -1.85, top: 2.5, size: 1.33 },
        }),
        ...(kind !== 'printed' &&
          kind !== 'unlabelled' && {
            label: qrMatrix(qrPayload(event.setup.event.code, rider.number, 1, lap, lastLap)),
          }),
        ...look,
      },
      reader,
    );
    const canvas = document.createElement('canvas');
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx?.putImageData(
      new ImageData(new Uint8ClampedArray(drawn.data), drawn.width, drawn.height),
      0,
      0,
    );
    if (ctx && kind === 'printed') {
      // The label's text as it's printed, in this computer's Arial: the number 17 pt bold, the
      // lap, and the name below, beside where the QR code would be.
      const a = (look.angle * Math.PI) / 180;
      const up = { x: Math.sin(a), y: -Math.cos(a) };
      const right = { x: -up.y, y: up.x };
      const top = (reader.rows + 1) * reader.pitch;
      const W = look.columnWidth;
      const mid = { x: look.width / 2, y: look.height * 0.55 };
      const at = (u: number, v: number) => ({
        x: mid.x + (up.x * (u - top / 2) + right.x * v) * W,
        y: mid.y + (up.y * (u - top / 2) + right.y * v) * W,
      });
      /** Text from (u, v), and how far across it reaches, in column widths. */
      const line = (text: string, u: number, v: number, px: number, bold: boolean) => {
        const p = at(u, v);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        ctx.fillStyle = '#222';
        ctx.font = `${bold ? 'bold ' : ''}${px}px Arial`;
        ctx.fillText(text, 0, 0);
        const width = ctx.measureText(text).width / W;
        ctx.restore();
        return v + width;
      };
      // 17 pt digits are 0.44 of the column's width high: Arial's digits are 0.716 of its size.
      const size = (0.44 * W) / 0.716;
      const after = line(`${rider.number}`, top + 1.62, -0.35, size, true);
      line(`LAP ${lap}`, top + 1.62, after + 0.2, size / 2, true);
      line('Practice Rider', top + 1.0, -0.35, size * 0.4, false);
    }
    const frame: RgbaImage = ctx
      ? { ...drawn, data: ctx.getImageData(0, 0, drawn.width, drawn.height).data }
      : drawn;
    practice.current = frame;
    setPracticeFrame(canvas.toDataURL('image/png'));
    gate.current.reset();
    waitingForLift.current = false;
    setStill(null);
    setSource(byCorners ? { kind: 'practice', corners: true } : { kind: 'practice' });
    if (byCorners) {
      // Mark the corners on it straight away.
      setShown(null);
      setStill({ frame, canvas, image: canvas.toDataURL('image/png') });
      say(said('scan.corner1'));
    }
  }

  function liftPractice() {
    practice.current = null;
    setPracticeFrame(null);
    setStill(null);
  }

  /** What Undo offers now (#292): the desk's newest action, if its card is still as saved. */
  const undo = desk ? undoOffer(deskActions(event.folder), desk.cards, Date.now()) : null;

  /**
   * Undo the desk's newest action (#292): the card is taken out, kept in its history. A card
   * sent to review or scored as missed comes back as the reading, to choose again.
   */
  async function undoLast() {
    const offer = deskRef.current
      ? undoOffer(deskActions(event.folder), deskRef.current.cards, Date.now())
      : null;
    if (offer?.kind !== 'undo' || undoing.current) return;
    const { number, day, lap, shown: again } = offer.entry;
    undoing.current = true;
    let r: Awaited<ReturnType<typeof window.tscore.undoScan>> | undefined;
    try {
      // A card holding two laps (#513): both laps come out, the last first.
      const laps = offer.entry.laps ?? 1;
      for (let k = laps - 1; k >= 0; k--) {
        r = await window.tscore.undoScan({ number, day, lap: lap + k });
        if (!r.ok) break;
      }
    } finally {
      undoing.current = false;
    }
    if (!r) return;
    if (!r.ok) {
      setError(r.error);
      beep(false);
      setActions((n) => n + 1);
      return;
    }
    dropNewest(event.folder);
    setActions((n) => n + 1);
    setDesk(r.value);
    if (again && !shownRef.current) {
      // Back to the reading, as before the choice.
      setShown(again);
      setLast({ kind: 'note', words: (t) => t('scan.undoneChoose', { number, lap }) });
      waitingForLift.current = true;
      liftRun.current = 0;
      setPhase('read');
      say(readingAsk(again.verdict, missedSectionScore(deskRef.current?.sectionRule)));
    } else {
      setLast({ kind: 'note', words: (t) => t('scan.undone', { number, lap }) });
    }
  }
  // Ctrl+Z undoes the desk's newest action (#292), unless typing in a box (its own undo).
  useUndoKey(() => void undoLast());

  /** Read a card shown again: the person didn't take the reading as it was. */
  function readAgain() {
    setShown(null);
    gate.current.reset();
    waitingForLift.current = false;
  }

  /** Replace a saved card's scores with the reading shown, as an amendment (#235). */
  async function replaceSaved(s: Shown, scores: number[]) {
    const { number, day, lap } = s.id;
    const r = await window.tscore.saveCard({
      number,
      day,
      lap,
      scores,
      receivedAt: new Date().toISOString(),
      editing: true,
    });
    if (!r.ok) {
      setError(r.error);
      beep(false);
      return;
    }
    setDesk(r.value);
    setLast({ kind: 'replaced', ...lastWho(r.value, s.id), scores: scores.join(' ') });
    beep(true);
    setShown(null);
    if (waitingForLift.current) setStatus(said('scan.lift'));
  }

  /** What the camera needs, said at the top of the desk; null: nothing (#305). */
  const attention: CameraAttention | null =
    source?.kind === 'practice'
      ? null
      : missing
        ? missing.kind
        : !listed
          ? null
          : cameras.length === 0
            ? 'none'
            : !source
              ? 'choose'
              : cam.noPicture
                ? 'noPicture'
                : null;
  // To the Camera section, drawing the eye even when it's already on screen (#324).
  const toCameraSection = () => {
    cameraSection.current?.scrollIntoView({ block: 'center' });
    cameraSection.current?.focus();
    // Off for a frame, then on: the flash starts again on a second press.
    setFlash(0);
    requestAnimationFrame(() => setFlash((n) => n + 1));
  };
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(0), 2000);
    return () => clearTimeout(timer);
  }, [flash]);

  const typedFor = unreadable ? unreadId() : null;
  const noUnreadLap =
    !!typedFor &&
    lapIsGuess(
      typedFor,
      desk?.riders.find((r) => r.number === typedFor.number),
      desk?.lapsOnCard,
    );
  // The card waits for its rider: the box says so.
  const asksRider = !shown && !typed && (!!whose || !!unreadable);

  return (
    <Stack gap="md" maw={1300} ref={deskBox}>
      <CameraReminder opened={reminder.opened} onClose={reminder.close} />
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="lg">
        {/* No intro line: the status line beside the picture says what to do, and F1 Help has
            the rest, leaving the height for the card drawn beside the picture. */}
        <Title order={2}>{t('scan.title')}</Title>
        {/* Toggled at the venue, so kept at the top; small (#305). */}
        <Group gap="md" wrap="nowrap" mt={8} style={{ flex: 'none' }}>
          <Switch
            label={t('scan.sound')}
            checked={sound}
            onChange={(e) => {
              const on = e.currentTarget.checked;
              setSound(on);
              remember(SOUND_KEY, on);
            }}
          />
          <Switch
            label={t('scan.showStats')}
            checked={showStats}
            onChange={(e) => {
              const on = e.currentTarget.checked;
              setShowStats(on);
              remember(STATS_KEY, on);
            }}
          />
        </Group>
      </Group>
      {attention && (
        <CameraAttentionAlert
          what={attention}
          camera={missing ? cameraWords(missing.saved) : ''}
          onCamera={toCameraSection}
        />
      )}
      {!attention && source?.kind === 'camera' && (
        <CameraSetupStatus
          show="offer"
          cameraKey={cam.key}
          cameraName={cameraName}
          tuned={cam.tuned}
          {...(onCameraSetup && { onCheck: () => onCameraSetup(source.deviceId) })}
        />
      )}
      <Group align="flex-start" gap="lg" wrap="nowrap">
        {still && (
          <CornerPicker
            image={still.image}
            width={still.frame.width}
            height={still.frame.height}
            onPlaced={cornerPlaced}
            onDone={cornersMarked}
            onCancel={cancelCorners}
          />
        )}
        <Paper
          radius="md"
          data-phase={phase}
          style={{
            // As tall as fits under the title (640 at most), so on a laptop screen the reading
            // stays in view beside it (#305); always the camera's 3:4. In a narrow window it
            // gives way, down to CAMERA_MIN wide, so the reading's buttons keep their one line
            // in a longer language (#310).
            width: `calc(${VIEW_HEIGHT} * 3 / 4)`,
            minWidth: CAMERA_MIN,
            aspectRatio: '3 / 4',
            overflow: 'hidden',
            // eslint-disable-next-line no-restricted-syntax -- the camera's black background
            background: '#000',
            flex: '0 1 auto',
            display: still ? 'none' : undefined,
            position: 'relative',
            // Grey while searching, amber while the card steadies, green once read (#233).
            border: `4px solid ${PHASE_COLOUR[phase]}`,
          }}
        >
          {source?.kind === 'camera' && (
            <CameraView ref={video} rotation={cam.rotation} label={t('scan.cameraView')} />
          )}
          {source?.kind === 'practice' && practiceFrame && (
            <img
              src={practiceFrame}
              alt={t('scan.practiceAlt')}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          )}
          {/* On the picture, so it never pushes the reading down (#233). */}
          {offMat && !shown && phase !== 'read' && (
            <MatWarning sides={offMat.sides} searching={phase === 'searching'} />
          )}
          {/* Frames damaged on their way from the camera, again and again (#393). */}
          {breakingUp && <PictureAlert at="top">{t('scan.breakingUp')}</PictureAlert>}
        </Paper>
        {/* The reading drawn as the card, as tall as the picture beside it, so the two can be
            held against each other without scrolling; its place kept while there's none. */}
        {cardBeside && !still && (
          <div style={{ flex: 'none' }} data-testid="card-beside">
            {shown ? (
              <ReadingCard shown={shown} desk={desk} canScoreMissed fitHeight={VIEW_HEIGHT} />
            ) : (
              <Paper
                withBorder
                radius="md"
                aria-hidden="true"
                style={{
                  height: VIEW_HEIGHT,
                  width: CARD_PLACE_W,
                  borderStyle: 'dashed',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text c="dimmed" ta="center" px="md">
                  {t('scan.cardPlace')}
                </Text>
              </Paper>
            )}
          </div>
        )}
        {/* Never narrower than its widest button or word: the camera narrows instead (#310). */}
        <Stack gap="md" style={{ flex: 1, minWidth: 'min-content' }}>
          {/* Room for two lines, so a longer message doesn't push the page down (#233). */}
          {/* A size smaller beside the drawn card, in the narrower column, so it wraps less. */}
          <Text role="status" fz={cardBeside ? 'lg' : 'xl'} fw={700} mih="4rem">
            {sayWords(status, (key, values) => t(key, values))}
          </Text>
          {/* Its line's room kept while hidden, so it never moves what's below while the desk
              looks for a card (#328); a reading shown takes the room instead (#305). */}
          {!corners && onManualEntry && source && !still && !shown && (
            <Group
              gap="xs"
              data-testid="not-found"
              style={{ visibility: notFound || unreadable ? 'visible' : 'hidden' }}
            >
              <Text size="sm">{t('scan.notFoundHint')}</Text>
              <Button size="compact-sm" variant="default" onClick={enterByHand}>
                {t('scan.manualEntry')}
              </Button>
            </Group>
          )}
          {corners && source && !still && (
            <Group>
              <Button
                variant="default"
                onClick={markCorners}
                aria-keyshortcuts="M"
                rightSection={<Kbd>M</Kbd>}
              >
                {t('scan.markCorners')}
              </Button>
              <Text size="sm" c="dimmed">
                {t(cornersOnly ? 'scan.cornersOnlyHint' : 'scan.cornersHint')}
              </Text>
            </Group>
          )}
          {/* The reading's place, kept while there is none, so nothing below it jumps (#233). */}
          {whose && !shown && !unreadable && <WhoseCard reading={whose} desk={desk} />}
          {!shown && !unreadable && !whose && (
            <div aria-hidden="true" style={{ minHeight: RESULT_SPACE }} />
          )}
          {/* One state at a time: a reading waiting is never shown beside "Card not read". */}
          {unreadable && !shown && (
            <Paper
              withBorder
              radius="md"
              p="md"
              component="section"
              aria-label={t('scan.unreadTitle')}
            >
              <Stack gap="xs" align="flex-start">
                <Text fw={700}>{t('scan.unreadTitle')}</Text>
                <Text size="sm">{t('scan.unreadBody')}</Text>
                {typedFor && (
                  <LapChoice
                    id={typedFor}
                    desk={desk}
                    onLap={(lap) => setUnreadLap({ number: typedFor.number, lap })}
                  />
                )}
                <Group gap="xs">
                  <Button
                    variant="default"
                    onClick={() => {
                      riderInput.current?.focus();
                    }}
                  >
                    {t('scan.typeRider')}
                  </Button>
                  <Button
                    disabled={!typedFor || noUnreadLap}
                    onClick={() => typedFor && void sendUnread(typedFor, unreadable.jpeg)}
                  >
                    {t('scan.sendUnread')}
                  </Button>
                  <Button variant="subtle" color="gray" onClick={() => setUnreadable(null)}>
                    {t('scan.notNow')}
                  </Button>
                </Group>
              </Stack>
            </Paper>
          )}
          {shown && (
            <ReadingBox
              shown={shown}
              desk={desk}
              manyTypes={manyTypes}
              onSave={() => void save(shown)}
              onScoreMissed={(missed) => void save(shown, missed)}
              onSendToReview={() => void save(shown, [], true)}
              onReadAgain={() => readAgain()}
              onReplace={(scores) => void replaceSaved(shown, scores)}
              onLap={(lap) => changeLap(shown, lap)}
              view={view}
              onView={(v) => {
                setView(v);
                keepView(v);
              }}
              cardBeside={cardBeside}
              {...(shown.verdict.kind === 'save' &&
                countdown !== null && {
                  countdown: {
                    left: countdown,
                    total: desk?.autoSaving.delaySeconds ?? 0,
                    onStop: () => stopAutoSave(shown),
                  },
                })}
              {...(onManualEntry && {
                onManualEntry: () =>
                  onManualEntry({
                    number: shown.id.number,
                    day: shown.id.day,
                    lap: shown.id.lap,
                    imagePath: null,
                  }),
              })}
            />
          )}
          {/* For a card with no label: under the reading, which every card has. */}
          <RiderPicker
            ref={riderInput}
            label={t('scan.noLabelRider')}
            placeholder={t('scan.riderPlaceholder')}
            riders={desk?.riders}
            query={query}
            picked={picked !== null}
            onQueryChange={(q) => {
              setQuery(q);
              setPicked(null);
            }}
            onPick={(r) => {
              setPicked(r.number);
              setQuery(pickedText(r));
              // Out of the box, so Enter, L and the lap's number work on the card at once.
              riderInput.current?.blur();
            }}
            {...(asksRider && { className: 'desk-ask', size: 'lg' })}
            maw={420}
          />
          {showStats && desk && <DeskStats desk={desk} />}
          {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
          {unknownCard && onSetUpCard && (
            <Alert
              color="blue"
              title={t('scan.unknownTitle')}
              withCloseButton
              closeButtonLabel={t('errorAlert.close')}
              onClose={() => setUnknownCard(false)}
            >
              <Stack gap="xs" align="flex-start">
                <Text size="sm">{t('scan.unknownBody')}</Text>
                <Group gap="xs">
                  <Button size="xs" onClick={onSetUpCard}>
                    {t('scan.unknownSetUp')}
                  </Button>
                  <Button size="xs" variant="default" onClick={() => setUnknownCard(false)}>
                    {t('scan.notNow')}
                  </Button>
                </Group>
              </Stack>
            </Alert>
          )}
          {smallCard && (
            <Alert
              color="blue"
              title={t('scan.smallTitle')}
              withCloseButton
              closeButtonLabel={t('errorAlert.close')}
              onClose={() => setSmallCard(false)}
            >
              <Text size="sm">{t('scan.smallBody')}</Text>
            </Alert>
          )}
        </Stack>
      </Group>
      {/* Useful now and then, so under the picture and the reading, full width (#316). */}
      {(last || undo) && (
        <LastCard
          last={last}
          event={event}
          undo={undo}
          oneDay={(desk?.days.length ?? 1) <= 1}
          onUndo={() => void undoLast()}
        />
      )}
      {/* Set for the event, so below what the desk watches all day (#314). */}
      {desk && types && (
        <AutoSaving
          key={desk.autoSaving.delaySeconds}
          setting={desk.autoSaving}
          onChange={(next) => void changeAutoSaving(next)}
          alike={alike}
          onEventSetup={onEventSetup}
        />
      )}
      {/* Chosen once an event, so below what the desk watches all day (#305). */}
      <Paper
        withBorder
        radius="md"
        p="md"
        component="section"
        id="scan-camera"
        className={flash ? 'camera-flash' : undefined}
      >
        <Stack gap="sm">
          <Title order={3} size="h4">
            {t('scan.cameraSection')}
          </Title>
          <Group align="flex-end" gap="sm">
            <NativeSelect
              ref={cameraSection}
              label={t('scan.camera')}
              value={source?.kind === 'camera' ? source.deviceId : ''}
              onChange={(e) => {
                const id = e.currentTarget.value;
                rememberCamera(localStore(), cameras.find((c) => c.deviceId === id) ?? null);
                liftPractice();
                setMissing(null);
                loggedMissing.current = null;
                setSource(id ? { kind: 'camera', deviceId: id } : null);
              }}
              data={[
                { value: '', label: cameras.length ? t('scan.chooseCamera') : t('scan.noneFound') },
                ...cameras.map((c, i) => ({
                  value: c.deviceId,
                  label: c.label || t('scan.cameraN', { n: i + 1 }),
                })),
              ]}
              w={320}
            />
            {source?.kind === 'camera' && <CameraRotate cam={cam} />}
            {PRACTICE && (
              <>
                <Button variant="default" onClick={() => startPractice('clear')}>
                  {t('scan.practice')}
                </Button>
                <Button variant="default" onClick={() => startPractice('unclear')}>
                  {t('scan.practiceUnclear')}
                </Button>
                <Button variant="default" onClick={() => startPractice('empty')}>
                  {t('scan.practiceEmpty')}
                </Button>
                <Button variant="default" onClick={() => startPractice('printed')}>
                  {t('scan.practicePrinted')}
                </Button>
                <Button variant="default" onClick={() => startPractice('unlabelled')}>
                  {t('scan.practiceUnlabelled')}
                </Button>
                {corners && (
                  <Button variant="default" onClick={() => startPractice('clear', true)}>
                    {t('scan.practiceCorners')}
                  </Button>
                )}
              </>
            )}
            {source?.kind === 'practice' && practiceFrame && (
              <Button variant="subtle" color="gray" onClick={liftPractice}>
                {t('scan.liftButton')}
              </Button>
            )}
          </Group>
          {source?.kind === 'camera' && <CameraDelivered cam={cam} noPictureShown />}
          {source?.kind === 'camera' && <LightAdjustControls light={light} />}
          {source?.kind === 'camera' && (
            <Switch
              label={t('scan.rest.switch')}
              description={t('scan.rest.help')}
              checked={restOn}
              onChange={(e) => setRestOn(e.currentTarget.checked)}
            />
          )}
          {source?.kind === 'camera' && (
            <CameraSetupStatus
              show="result"
              cameraKey={cam.key}
              cameraName={cameraName}
              tuned={cam.tuned}
              {...(onCameraSetup && { onCheck: () => onCameraSetup(source.deviceId) })}
            />
          )}
        </Stack>
      </Paper>
    </Stack>
  );
}

/** Whose card the last one was, for the line under the reading (#236). */
function lastWho(desk: CardDesk, id: Identity, laps = 1) {
  return {
    number: id.number,
    name: riderName(desk, id.number),
    day: desk.days.length > 1 ? id.day : null,
    // A card holding two laps (#513): "1–2".
    lap: laps > 1 ? `${id.lap}–${id.lap + laps - 1}` : id.lap,
  };
}

/** Scores, spaced; on a card holding two laps (#513), each lap's apart: "0 1 2 | 0 0 3". */
function byLap(scores: readonly (number | null)[], laps: number): string {
  const each = Math.ceil(scores.length / Math.max(1, laps));
  return Array.from({ length: Math.max(1, laps) }, (_, k) =>
    scores.slice(k * each, (k + 1) * each).join(' '),
  ).join(' | ');
}

/**
 * The mat warning on the picture (#205, #271). When some sides of the picture show something
 * other than the mat (the table below a small mat), it says which, and only while no card is being
 * read: the card itself is on the mat. Otherwise it asks for the card on the black mat.
 */
function MatWarning({ sides, searching }: { sides: readonly ViewSide[]; searching: boolean }) {
  const { t } = useTranslation();
  const some = sides.length > 0 && sides.length < 4;
  if (some && !searching) return null;
  return (
    <PictureAlert at="bottom">
      {some
        ? t('scan.offMatSide', {
            count: sides.length,
            sides: sides.map((side) => t(`scan.side.${side}`)).join(t('scan.sidesAnd')),
          })
        : t('scan.offMat')}
    </PictureAlert>
  );
}

/** A warning over the top or bottom of the camera's picture, so it never pushes the page down. */
function PictureAlert({ at, children }: { at: 'top' | 'bottom'; children: string }) {
  return (
    <Alert
      color="yellow"
      variant="filled"
      role="alert"
      style={{ position: 'absolute', left: 8, right: 8, [at]: 8 }}
    >
      <Text fz="lg" fw={700} c="black">
        {children}
      </Text>
    </Alert>
  );
}
