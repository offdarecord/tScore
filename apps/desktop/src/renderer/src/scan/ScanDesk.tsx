import {
  Alert,
  Button,
  Group,
  NativeSelect,
  Paper,
  Stack,
  Switch,
  Text,
  Title,
  useMantineTheme,
} from '@mantine/core';
import { clearForTrust, qrMatrix, qrPayload, TRUST_RUN } from '@tscore/core';
import {
  checkFrame,
  cornersFromPose,
  CORNER_ORDER,
  matAround,
  readLabel,
  smallInFrame,
  syntheticCard,
  type CardCorners,
  type CardReading,
  type FrameBox,
  type RgbaImage,
} from '@tscore/vision';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18next from '../i18n';
import type { AppError, CardDesk, OpenEvent } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { pickedText, RiderPicker } from '../riders/RiderPicker';
import { CornerPicker } from './CornerPicker';
import { DeskStats } from './DeskStats';
import { ReviewCountBadge, useReviewCount } from './ReviewCount';
import {
  loadDeskReaders,
  readAsAccepted,
  readCornersAsAccepted,
  selfFinding,
  type DeskReader,
  type Tried,
  type TypedReading,
} from './deskCardTypes';
import {
  frameMoved,
  frameThumb,
  fromLabel,
  identityProblem,
  LIFT_FRAMES,
  nextLap,
  somethingOnMat,
  StatusHold,
  SteadyGate,
  UNREAD_REASON,
  UnreadWatch,
  verdict,
  type Identity,
  type Thumb,
  type Unread,
  type Verdict,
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
/** Frames are read at most this wide, which keeps each read well under the interval. */
const READ_WIDTH = 1280;
/**
 * Cards read small in the frame this many frames running (about three seconds) suggest moving
 * the camera closer (#206).
 */
const SMALL_FRAMES = 12;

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

/** A card the desk couldn't read and whose label didn't read: offered to the Review queue (#207). */
interface Unreadable {
  /** The frame, as a JPEG. */
  readonly jpeg: Uint8Array;
}

interface Shown {
  readonly id: Identity;
  readonly card: CardReading;
  /** The card type it was read as (#150). */
  readonly type: DeskReader;
  readonly verdict: Verdict;
  readonly image: Blob | null;
}

/**
 * A card of a type added on this laptop was saved: count its trust run (#186). It grows when a
 * person confirmed the reading as it was and every row read with a clear margin, and starts over
 * otherwise. After a full run, the desk is offered to trust the type; it is never trusted by
 * itself.
 */
function countTrustRun(s: Shown, offer: (type: DeskReader) => void) {
  const { type, verdict: v } = s;
  if (type.builtIn || type.profile.trust === 'trusted' || v.kind === 'problem') return;
  const margins = (v.confidence as readonly (number | null)[]).filter(
    (m): m is number => m !== null,
  );
  const clean =
    v.kind === 'review' &&
    v.confirm &&
    margins.length === v.confidence.length &&
    clearForTrust(margins, type.profile);
  void window.tscore.cardTypeRead(type.profile.id, clean).then((r) => {
    if (r.ok && r.value.offer) offer(type);
  });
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

/** A short tone: high for saved, low for "needs a look". Silent with the sound off (#231). */
function beep(ok: boolean) {
  if (!remembered(SOUND_KEY, true)) return;
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = ok ? 880 : 330;
    gain.gain.value = 0.15;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.12 : 0.3));
    osc.onended = () => void ctx.close();
  } catch {
    // No sound device: the screen still says what happened.
  }
}

const CAMERA_KEY = 'tscore.scan.camera';

/** The outline round the picture (#233): searching, the card steadying, read. */
const PHASE_COLOUR = {
  searching: '#868e96',
  steadying: '#f59f00',
  read: '#2f9e44',
} as const;
/** Room kept for the reading, so the lines below it stay put (#233). */
const RESULT_SPACE = 240;

/**
 * Scan desk: hold each card under the document camera. A card is read when the reading has
 * been steady for a moment, saved straight away when every section is clear, or sent to the
 * Review queue with its photo when a person needs to look. Then lift it off for the next.
 */
export function ScanDesk({
  event,
  onSetUpCard,
}: {
  event: OpenEvent;
  /** Set up a new card type from one photo (#186): offered once for a card not recognised. */
  onSetUpCard?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useMantineTheme();
  const big = theme.other['scanDeskFontSize'] as string;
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
  useEffect(() => {
    if (accepted === undefined) return;
    let stop = false;
    void loadDeskReaders(accepted ? accepted.split(',') : []).then((t) => {
      if (!stop) setTypes(t);
    });
    return () => {
      stop = true;
    };
  }, [accepted]);
  // Cards found by the desk clicking their corners (#106): always for a manual-corners card,
  // and as the fallback for any card whose profile says where its grid sits.
  const corners = !!types?.some((t) => t.profile.grid.on_card !== undefined);
  const cornersOnly = !!types?.length && selfFinding(types).length === 0;
  const [still, setStill] = useState<Still | null>(null);
  const stillRef = useRef<Still | null>(null);
  useEffect(() => {
    stillRef.current = still;
  }, [still]);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [source, setSource] = useState<Source | null>(null);
  // What happens is said at once; what each frame sees only once it has held (#233).
  const hold = useRef(new StatusHold());
  const [status, setStatus] = useState(() => hold.current.say(i18next.t('scan.start')));
  const say = useCallback((text: string) => setStatus(hold.current.say(text)), []);
  const sayHeld = useCallback((text: string) => setStatus(hold.current.hold(text)), []);
  // The outline on the picture (#233): searching, steadying (a card found, lying still), read.
  const [phase, setPhase] = useState<'searching' | 'steadying' | 'read'>('searching');
  // The last frame, small, to tell a hand or a sliding card from a card lying still (#233).
  const lastThumb = useRef<Thumb | null>(null);
  // Frames running with no card, while waiting for a card taken to be lifted off (#233).
  const liftRun = useRef(0);
  // A card with no label is for the rider found here: picked from the list, or a whole number typed.
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  // A reading waiting for Enter or Esc: the desk says nothing else until it's dealt with (#233).
  const shownRef = useRef<Shown | null>(null);
  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);
  const [last, setLast] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [sound, setSound] = useState(() => remembered(SOUND_KEY, true));
  const [showStats, setShowStats] = useState(() => remembered(STATS_KEY, false));
  const [practiceFrame, setPracticeFrame] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const practice = useRef<RgbaImage | null>(null);
  const gate = useRef(new SteadyGate());
  // A card lying there that the reader can't place: its frame is kept once (#203).
  const unread = useRef(new UnreadWatch());
  // Such a card with no label read: offered to the Review queue for a rider typed (#207).
  const [unreadable, setUnreadable] = useState<Unreadable | null>(null);
  const riderInput = useRef<HTMLInputElement>(null);
  // Frames running that showed a card no accepted type matches, and the offer to set it up.
  const unknownRun = useRef(0);
  const [unknownCard, setUnknownCard] = useState(false);
  // A card type added on this laptop whose run of confirmed cards earned the offer to trust it.
  const [trustOffer, setTrustOffer] = useState<DeskReader | null>(null);
  /** Cards keep reading small in the picture: suggest moving the camera closer (#206). */
  const [smallCard, setSmallCard] = useState(false);
  const smallRun = useRef(0);
  const smallOffered = useRef(false);
  // After a card is dealt with, wait for it to be lifted off before reading the next.
  const waitingForLift = useRef(false);
  const busy = useRef(false);
  // Frames running whose card wasn't on the black mat (#205), and whether to say so.
  const offMatRun = useRef(0);
  const [offMat, setOffMat] = useState(false);
  // "One card at a time" has been said (and beeped) for the cards in view now (#202).
  const oneCardSaid = useRef(false);
  // A save in flight: Enter pressed twice, or a second read, mustn't save the card again.
  const saving = useRef(false);
  const deskRef = useRef<CardDesk | null>(null);
  const typedRef = useRef('');
  const typed =
    picked !== null
      ? String(picked)
      : desk?.riders.some((r) => String(r.number) === query.trim())
        ? query.trim()
        : '';
  useEffect(() => {
    deskRef.current = desk;
    typedRef.current = typed;
  }, [desk, typed]);

  useEffect(() => {
    void window.tscore.cardDesk().then((r) => (r.ok ? setDesk(r.value) : setError(r.error)));
    void navigator.mediaDevices
      ?.enumerateDevices()
      .then((all) => {
        const cams = all.filter((d) => d.kind === 'videoinput');
        setCameras(cams);
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(CAMERA_KEY);
        } catch {
          // Storage unavailable: just don't remember the camera.
        }
        const pick = cams.find((c) => c.deviceId === saved);
        if (pick) setSource({ kind: 'camera', deviceId: pick.deviceId });
      })
      .catch(() => setCameras([]));
  }, [event]);

  // Start the camera.
  useEffect(() => {
    if (source?.kind !== 'camera') return;
    let stream: MediaStream | null = null;
    let stop = false;
    void navigator.mediaDevices
      .getUserMedia({
        video: {
          deviceId: { exact: source.deviceId },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
      .then((s) => {
        if (stop) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
        say(i18next.t('scan.place'));
      })
      .catch(() => say(i18next.t('scan.noCamera')));
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [source, say]);

  /**
   * The current frame, scaled to READ_WIDTH, and (from a camera with more pixels) a way to cut
   * part of it from the camera's full-resolution picture (#206).
   */
  const grab = useCallback((): {
    frame: RgbaImage;
    canvas: HTMLCanvasElement;
    full?: (box: FrameBox) => RgbaImage | null;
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
    const v = video.current;
    if (!v || v.readyState < 2 || !v.videoWidth) return null;
    const scale = Math.min(1, READ_WIDTH / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const frame = { width: data.width, height: data.height, data: data.data };
    if (scale >= 1) return { frame, canvas };
    const full = (box: FrameBox): RgbaImage | null => {
      const part = document.createElement('canvas');
      part.width = Math.round(box.width / scale);
      part.height = Math.round(box.height / scale);
      const c = part.getContext('2d', { willReadFrequently: true });
      if (!c || !part.width || !part.height) return null;
      c.drawImage(
        v,
        box.x / scale,
        box.y / scale,
        part.width,
        part.height,
        0,
        0,
        part.width,
        part.height,
      );
      const d = c.getImageData(0, 0, part.width, part.height);
      return { width: d.width, height: d.height, data: d.data };
    };
    return { frame, canvas, full };
  }, [source]);

  const save = useCallback(
    async (s: Shown) => {
      if (s.verdict.kind === 'problem' || saving.current) return;
      saving.current = true;
      const v = s.verdict;
      let r: Awaited<ReturnType<typeof window.tscore.saveScan>>;
      try {
        const image = s.image ? new Uint8Array(await s.image.arrayBuffer()) : new Uint8Array();
        r = await window.tscore.saveScan({
          number: s.id.number,
          day: s.id.day,
          lap: s.id.lap,
          scores: v.scores,
          confidence: v.confidence,
          reasons: v.kind === 'review' ? v.reasons : v.scores.map(() => null),
          image,
          cardType: s.type.profile.id,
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
      countTrustRun(s, setTrustOffer);
      const undecided = v.scores.filter((x) => x === null).length;
      const words = undecided
        ? i18next.t('scan.toReview', { number: s.id.number, lap: s.id.lap, count: undecided })
        : i18next.t('scan.saved', {
            number: s.id.number,
            lap: s.id.lap,
            scores: v.scores.join(' '),
          });
      // With more than one card type, say which this card was read as.
      setLast(
        r.value.cardTypes.length > 1
          ? `${words} ${i18next.t('scan.readAs', { name: s.type.profile.name })}`
          : words,
      );
      beep(undecided === 0);
      setShown(null);
      setQuery('');
      setPicked(null);
      waitingForLift.current = true;
      say(i18next.t('scan.lift'));
    },
    [say],
  );

  /**
   * A card the desk couldn't read goes to the Review queue for this rider, day and lap (#207),
   * with its photo, flagged to be entered by hand. Results stay provisional until it is.
   */
  const sendUnread = useCallback(
    async (id: Identity, jpeg: Uint8Array) => {
      const current = deskRef.current;
      if (!current || saving.current) return;
      const problem = identityProblem(id, current.riders, current.cards);
      const sections = current.riders.find((r) => r.number === id.number)?.rides[id.day]?.sections;
      if (problem !== null || !sections) {
        say(problem ?? '');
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
      setQuery('');
      setPicked(null);
      setLast(i18next.t('scan.sentUnread', { number: id.number, lap: id.lap }));
      beep(false);
    },
    [say],
  );

  /** Send the card not read to the Review queue for the rider typed (#207). */
  function sendTyped() {
    const current = deskRef.current;
    const n = Number(typedRef.current);
    const rider = current?.riders.find((x) => x.number === n);
    if (!current || !rider || !unreadable) return;
    const day = current.days.length > 1 ? todayDay(current) : 1;
    void sendUnread(
      { number: n, day, lap: nextLap(rider, day, current.cards), from: 'typed' },
      unreadable.jpeg,
    );
  }

  /**
   * Keep the frame of a card the desk couldn't read (#203), at the size it was read, with a
   * full-resolution frame from the camera when it's bigger, and what the desk knew about it.
   */
  const keepUnread = useCallback(
    (got: { frame: RgbaImage; canvas: HTMLCanvasElement }, reason: Unread, tried: Tried) => {
      const label = readLabel(got.frame);
      let full: HTMLCanvasElement | null = null;
      const v = video.current;
      if (source?.kind === 'camera' && v && v.videoWidth > got.frame.width) {
        full = document.createElement('canvas');
        full.width = v.videoWidth;
        full.height = v.videoHeight;
        full.getContext('2d')?.drawImage(v, 0, 0);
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
        });
        // Its label read: it goes to the Review queue to be entered by hand (#207). If not,
        // the desk offers to send it for a rider typed.
        const id = fromLabel(label, event.setup.event.code);
        if (id) await sendUnread(id, small);
        else setUnreadable({ jpeg: small });
      })();
    },
    [source, cameras, event.setup.event.code, sendUnread],
  );

  /** A card read (found by itself, or from its corners): who it's for, then save or show it. */
  const take = useCallback(
    ({ card, type }: TypedReading, got: { frame: RgbaImage; canvas: HTMLCanvasElement }) => {
      const current = deskRef.current;
      if (!current) return;
      setUnreadable(null);
      // One card at a time (#202): another card in view, two labels, or a label not on this
      // card, and nothing is read, so a reading never takes another card's identity.
      const framed = checkFrame(got.frame, card, type.profile);
      if (!framed.ok) {
        setShown(null);
        say(i18next.t('scan.oneCard'));
        setPhase('searching');
        gate.current.reset();
        if (!oneCardSaid.current) beep(false);
        oneCardSaid.current = true;
        return;
      }
      oneCardSaid.current = false;
      let id = fromLabel(framed.label, event.setup.event.code);
      if (!id) {
        const n = Number(typedRef.current);
        const rider = current.riders.find((x) => x.number === n);
        if (!rider) {
          sayHeld(i18next.t('scan.noLabel'));
          setShown(null);
          return;
        }
        const day = current.days.length > 1 ? todayDay(current) : 1;
        id = { number: n, day, lap: nextLap(rider, day, current.cards), from: 'typed' };
      }
      // A taught or imported card type's readings are always confirmed by a person.
      const v = verdict(card, id, current.riders, current.cards, type.profile);
      const shownNow: Shown = { id, card, type, verdict: v, image: null };
      if (v.kind === 'problem') {
        setShown(shownNow);
        say(v.message);
        waitingForLift.current = true;
        liftRun.current = 0;
        setPhase('read');
        beep(false);
        return;
      }
      // Taken: wait for lift-off now, not when the save finishes, or the next read (every
      // quarter second) sees the same card and saves it again.
      waitingForLift.current = true;
      liftRun.current = 0;
      setPhase('read');
      got.canvas.toBlob(
        (blob) => {
          const withImage = { ...shownNow, image: blob };
          if (v.kind === 'save') void save(withImage);
          else {
            setShown(withImage);
            say(i18next.t(v.confirm ? 'scan.confirm' : 'scan.needsLook'));
          }
        },
        'image/jpeg',
        0.85,
      );
    },
    [event.setup.event.code, save, say, sayHeld],
  );

  // The reading loop.
  useEffect(() => {
    if (!source) return;
    const timer = setInterval(() => {
      if (busy.current) return;
      busy.current = true;
      try {
        const got = grab();
        const current = deskRef.current;
        if (!current) return;
        if (!types) return;
        if (types.length === 0) {
          say(i18next.t('scan.cantReadCard'));
          return;
        }
        if (stillRef.current) return;
        if (cornersOnly || (source.kind === 'practice' && source.corners)) {
          if (!waitingForLift.current) say(i18next.t('scan.markCornersPrompt'));
          return;
        }
        const r = got
          ? readAsAccepted(got.frame, types, got.full ? { fullResolution: got.full } : {})
          : ({ ok: false, reason: 'NO_CARD' } as const);
        const card = r.ok ? r.reading.card : null;
        // The area round the card must be the dark, even mat (#205): said after a few frames
        // running, so a passing hand doesn't make it flicker.
        if (got) {
          const c = r.ok ? cornersFromPose(r.reading.card.pose, r.reading.type.profile) : null;
          const mat = matAround(
            got.frame,
            c && [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft],
          );
          offMatRun.current = mat.onMat ? 0 : offMatRun.current + 1;
          setOffMat(offMatRun.current >= 3);
        }
        if (card) {
          smallRun.current = smallInFrame(card.pose) ? smallRun.current + 1 : 0;
          if (smallRun.current >= SMALL_FRAMES && !smallOffered.current) {
            smallOffered.current = true;
            setSmallCard(true);
          }
        }
        // Something moving in view: a hand, or a card being slid into place (#233).
        const thumb = got ? frameThumb(got.frame) : null;
        const moving = !!thumb && frameMoved(lastThumb.current, thumb);
        lastThumb.current = thumb;
        // A reading waits for Enter or Esc: nothing else is said until it's dealt with (#233).
        if (shownRef.current?.verdict.kind === 'review') return;
        if (waitingForLift.current) {
          // Lifted off once no card has been seen for a few frames running, so one frame the
          // reader misses doesn't read the same card again (#233).
          liftRun.current = card ? 0 : liftRun.current + 1;
          if (liftRun.current >= LIFT_FRAMES) {
            waitingForLift.current = false;
            liftRun.current = 0;
            gate.current.reset();
            unread.current.reset();
            setShown(null);
            setPhase('searching');
            say(i18next.t('scan.placeNext'));
          }
          return;
        }
        // A card tScore doesn't recognise: a black column that no accepted type fits.
        unknownRun.current = !r.ok && r.reason === 'UNSURE' ? unknownRun.current + 1 : 0;
        if (unknownRun.current >= UNKNOWN_FRAMES && onSetUpCard && !unknownOffered) {
          unknownOffered = true;
          setUnknownCard(true);
        }
        // A card there that can't be read: keep its frame, once (#203).
        const there = !r.ok && (r.reason !== 'NO_CARD' || (!!got && somethingOnMat(got.frame)));
        if (unread.current.push(r.ok || there, r.ok) && got && !r.ok) {
          keepUnread(got, r.reason, r.tried ?? []);
        }
        if (!r.ok) {
          oneCardSaid.current = false;
          gate.current.push(null);
          setPhase('searching');
          // While something moves, one calm message, not the reader's reasons (#233).
          sayHeld(
            moving && there
              ? i18next.t('scan.settling')
              : r.reason === 'CARD_CUT_OFF'
                ? i18next.t('scan.cutOff')
                : r.reason === 'TILTED'
                  ? i18next.t('scan.tilted')
                  : r.reason === 'TOO_SMALL'
                    ? i18next.t('scan.tooSmall')
                    : r.reason === 'UNSURE'
                      ? i18next.t('scan.unsure')
                      : // Something on the mat the reader can't place (#211): not an empty mat.
                        there
                        ? i18next.t('scan.cardThere')
                        : i18next.t('scan.place'),
          );
          return;
        }
        // The card's frames combined row by row once it has lain still (#209).
        const steady = gate.current.push(r.reading.card);
        if (!steady) {
          setPhase('steadying');
          // "Reading…" at once for a card lying still; while it moves, the calm message.
          if (moving) sayHeld(i18next.t('scan.settling'));
          else say(i18next.t('scan.reading'));
          return;
        }
        if (got) take({ ...r.reading, card: steady }, got);
      } finally {
        busy.current = false;
      }
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [source, grab, take, types, cornersOnly, onSetUpCard, keepUnread, say, sayHeld]);

  // Enter sends a card that needs a look to review; Esc reads it again.
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!shown || shown.verdict.kind !== 'review') return;
      if (e.key === 'Enter' && (e.target as HTMLElement | null)?.tagName !== 'INPUT') {
        e.preventDefault();
        void save(shown);
      } else if (e.key === 'Escape') {
        readAgain(shown);
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [shown, save]);

  /** Freeze the picture so the desk can mark the card's corners on it. */
  const markCorners = useCallback(() => {
    const got = grab();
    if (!got) return;
    setShown(null);
    setStill({ ...got, image: got.canvas.toDataURL('image/jpeg', 0.9) });
    say(i18next.t('scan.corner1'));
  }, [grab, say]);

  const cornerPlaced = useCallback(
    (count: number) => {
      const next = Math.min(count + 1, CORNER_ORDER.length);
      say(i18next.t(`scan.corner${next}` as 'scan.corner1'));
    },
    [say],
  );

  function cornersMarked(c: CardCorners) {
    const s = still;
    if (!s || !types) return;
    const r = readCornersAsAccepted(s.frame, c, types);
    if (!r.ok) {
      beep(false);
      say(i18next.t('scan.cornersDontFit'));
      return;
    }
    setStill(null);
    waitingForLift.current = false;
    gate.current.reset();
    take(r.reading, s);
  }

  function cancelCorners() {
    setStill(null);
    say(i18next.t('scan.place'));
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

  function startPractice(unclear: boolean, byCorners = false) {
    const d = deskRef.current;
    // The first rider still owed a card on day 1, so practice cards go round the riders.
    // (Only automated tests draw practice cards, #232: they import riders first.)
    const riding = d?.riders.filter((r) => r.status !== 'dns' && r.rides[1]) ?? [];
    const rider =
      riding.find(
        (r) =>
          !d?.cards.some(
            (c) => c.number === r.number && c.day === 1 && c.lap === nextLap(r, 1, d.cards),
          ),
      ) ?? riding[0];
    if (!d || !rider) return;
    const lap = nextLap(rider, 1, d.cards);
    const sections = rider.rides[1]?.sections ?? 10;
    const values = d.scoreValues;
    const punches = Array.from({ length: sections }, (_, i) => [
      values[(i * 7 + lap) % values.length] ?? 0,
    ]);
    if (unclear && punches[2]) punches[2] = [values[0] ?? 0, values[1] ?? 1];
    // Drawn as the event's default card type, when it has a black column as the drawn card does.
    const first = types?.[0];
    const frame = syntheticCard(
      {
        punches,
        label: qrMatrix(qrPayload(event.setup.event.code, rider.number, 1, lap)),
        width: 640,
        height: 900,
        columnWidth: 36,
        angle: 4,
      },
      ...(first?.profile.locator === 'black-column' ? [first.reader] : []),
    );
    practice.current = frame;
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas
      .getContext('2d')
      ?.putImageData(
        new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height),
        0,
        0,
      );
    setPracticeFrame(canvas.toDataURL('image/png'));
    gate.current.reset();
    waitingForLift.current = false;
    setStill(null);
    setSource(byCorners ? { kind: 'practice', corners: true } : { kind: 'practice' });
    if (byCorners) {
      // Mark the corners on it straight away.
      setShown(null);
      setStill({ frame, canvas, image: canvas.toDataURL('image/png') });
      say(i18next.t('scan.corner1'));
    }
  }

  function liftPractice() {
    practice.current = null;
    setPracticeFrame(null);
    setStill(null);
  }

  /** Read a card shown again: the person didn't take the reading as it was. */
  function readAgain(s: Shown) {
    if (!s.type.builtIn && s.type.profile.trust !== 'trusted') {
      void window.tscore.cardTypeRead(s.type.profile.id, false);
    }
    setShown(null);
    gate.current.reset();
    waitingForLift.current = false;
  }

  async function trustIt(type: DeskReader) {
    const r = await window.tscore.trustCardType(type.profile.id);
    setTrustOffer(null);
    if (!r.ok) return setError(r.error);
    setLast(t('scan.trusted', { name: type.profile.name }));
    if (accepted !== undefined)
      setTypes(await loadDeskReaders(accepted ? accepted.split(',') : []));
  }

  async function notNow(type: DeskReader) {
    setTrustOffer(null);
    const r = await window.tscore.notNowTrust(type.profile.id);
    if (!r.ok) setError(r.error);
  }

  return (
    <Stack gap="lg" maw={1300}>
      <div>
        <Title order={2}>{t('scan.title')}</Title>
        <Text c="dimmed">{t('scan.intro')}</Text>
      </div>
      <Group align="flex-end" gap="sm">
        <NativeSelect
          label={t('scan.camera')}
          value={source?.kind === 'camera' ? source.deviceId : ''}
          onChange={(e) => {
            const id = e.currentTarget.value;
            try {
              localStorage.setItem(CAMERA_KEY, id);
            } catch {
              // Not remembered: fine.
            }
            liftPractice();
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
        {PRACTICE && (
          <>
            <Button variant="default" onClick={() => startPractice(false)}>
              {t('scan.practice')}
            </Button>
            <Button variant="default" onClick={() => startPractice(true)}>
              {t('scan.practiceUnclear')}
            </Button>
            {corners && (
              <Button variant="default" onClick={() => startPractice(false, true)}>
                {t('scan.practiceCorners')}
              </Button>
            )}
          </>
        )}
        <Switch
          label={t('scan.sound')}
          checked={sound}
          onChange={(e) => {
            const on = e.currentTarget.checked;
            setSound(on);
            remember(SOUND_KEY, on);
          }}
          mb={8}
        />
        <Switch
          label={t('scan.showStats')}
          checked={showStats}
          onChange={(e) => {
            const on = e.currentTarget.checked;
            setShowStats(on);
            remember(STATS_KEY, on);
          }}
          mb={8}
        />
        {source?.kind === 'practice' && practiceFrame && (
          <Button variant="subtle" color="gray" onClick={liftPractice}>
            {t('scan.liftButton')}
          </Button>
        )}
      </Group>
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
            width: 480,
            height: 640,
            overflow: 'hidden',
            background: '#000',
            flex: 'none',
            display: still ? 'none' : undefined,
            position: 'relative',
            // Grey while searching, amber while the card steadies, green once read (#233).
            border: `4px solid ${PHASE_COLOUR[phase]}`,
          }}
        >
          {source?.kind === 'camera' && (
            <video
              ref={video}
              muted
              playsInline
              aria-label={t('scan.cameraView')}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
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
            <Alert
              color="yellow"
              variant="filled"
              role="alert"
              style={{ position: 'absolute', left: 8, right: 8, bottom: 8 }}
            >
              <Text fz="lg" fw={700} c="black">
                {t('scan.offMat')}
              </Text>
            </Alert>
          )}
        </Paper>
        <Stack gap="md" style={{ flex: 1, minWidth: 0 }}>
          {/* Room for two lines, so a longer message doesn't push the page down (#233). */}
          <Text role="status" fz="xl" fw={700} mih="4rem">
            {status}
          </Text>
          {corners && source && !still && (
            <Group>
              <Button variant="default" onClick={markCorners}>
                {t('scan.markCorners')}
              </Button>
              <Text size="sm" c="dimmed">
                {t(cornersOnly ? 'scan.cornersOnlyHint' : 'scan.cornersHint')}
              </Text>
            </Group>
          )}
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
            }}
            maw={420}
          />
          {/* The reading's place, kept while there is none, so nothing below it jumps (#233). */}
          {!shown && !unreadable && <div aria-hidden="true" style={{ minHeight: RESULT_SPACE }} />}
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
                <Group gap="xs">
                  <Button
                    variant="default"
                    onClick={() => {
                      riderInput.current?.focus();
                    }}
                  >
                    {t('scan.typeRider')}
                  </Button>
                  <Button disabled={!typed} onClick={sendTyped}>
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
            <Paper
              withBorder
              radius="md"
              p="md"
              component="section"
              aria-label={t('scan.cardRead')}
            >
              <Text fz={big} fw={800} lh={1.1}>
                {shown.id.number}
              </Text>
              <Text fz="lg">
                {t('scan.lapLine', { name: riderName(desk, shown.id.number), lap: shown.id.lap })}
                {shown.id.from === 'typed' ? t('scan.typed') : ''}
              </Text>
              {manyTypes && <Text>{t('scan.readAs', { name: shown.type.profile.name })}</Text>}
              <Group gap={6} mt="sm">
                {shown.card.rows
                  .slice(
                    0,
                    desk?.riders.find((r) => r.number === shown.id.number)?.rides[shown.id.day]
                      ?.sections ?? 0,
                  )
                  .map((r) => (
                    <Text
                      key={r.section}
                      span
                      fz={28}
                      fw={800}
                      px={8}
                      style={{
                        borderRadius: 6,
                        border: '2px solid',
                        borderColor: r.flag ? '#c92a2a' : 'var(--mantine-color-default-border)',
                        color: r.flag ? '#a51111' : undefined,
                      }}
                      title={r.flag ?? ''}
                    >
                      {r.value ?? '?'}
                    </Text>
                  ))}
              </Group>
              {shown.verdict.kind === 'review' && (
                <Group mt="md">
                  <Button onClick={() => void save(shown)}>
                    {shown.verdict.confirm ? t('scan.saveReading') : t('scan.sendToReview')}
                  </Button>
                  <Button
                    variant="default"
                    onClick={() => {
                      readAgain(shown);
                    }}
                  >
                    {t('scan.readAgain')}
                  </Button>
                </Group>
              )}
              {shown.verdict.kind === 'review' && shown.verdict.extraRows.length > 0 && (
                <Text mt="sm" c="light-dark(#a51111, #ffa8a8)">
                  {t('scan.extraRows', { rows: shown.verdict.extraRows.join(', ') })}
                </Text>
              )}
            </Paper>
          )}
          {last && (
            <Alert color="gray" role="log" aria-label={t('scan.lastCard')}>
              <Text fz="lg" fw={700}>
                {last}
              </Text>
              <ReviewWaiting event={event} />
            </Alert>
          )}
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
          {trustOffer && (
            <Alert color="green" title={t('scan.trustTitle', { name: trustOffer.profile.name })}>
              <Stack gap="xs" align="flex-start">
                <Text size="sm">{t('scan.trustBody', { count: TRUST_RUN })}</Text>
                <Group gap="xs">
                  <Button size="xs" onClick={() => void trustIt(trustOffer)}>
                    {t('scan.trustIt')}
                  </Button>
                  <Button size="xs" variant="default" onClick={() => void notNow(trustOffer)}>
                    {t('scan.notNow')}
                  </Button>
                </Group>
              </Stack>
            </Alert>
          )}
        </Stack>
      </Group>
    </Stack>
  );
}

function riderName(desk: CardDesk | null, number: number): string {
  const r = desk?.riders.find((x) => x.number === number);
  return r ? r.riders.map((p) => `${p.givenName} ${p.familyName}`).join(' & ') : '';
}

/** On a multi-day event, today's day if it's one of them, else day 1. */
function todayDay(desk: CardDesk): number {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return desk.days.find((x) => x.date === today)?.day ?? 1;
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
