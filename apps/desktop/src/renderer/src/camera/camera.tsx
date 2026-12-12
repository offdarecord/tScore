/**
 * The document camera, shared by the scan desk and Teach a card (#237): starts the camera at its
 * whole frame (or the largest size that gives a real picture, #273), turns the picture as the desk
 * chose for that camera, and grabs frames already turned, so reading, the preview and kept
 * pictures all see the card the same way up.
 */
import { Alert, Button, NativeSelect, Stack, Text } from '@mantine/core';
import type { FrameBox, RgbaImage } from '@tscore/vision';
import { useEffect, useRef, useState, type CSSProperties, type Ref, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
  cameraKey,
  cameraSizes,
  fullFrame,
  loadRotation,
  pictureShape,
  readScale,
  ROTATIONS,
  saveRotation,
  settleSize,
  sizeWords,
  turnedSize,
  waitForPicture,
  widescreen,
  type PictureShape,
  type Rotation,
  type Size,
} from './cameraLogic';
import { appliedSettings, loadSetup } from './setupStore';
import { sizeOf, toConstraints } from './tuning';

/** Set the canvas up so drawing the camera's picture at (0, 0, width, height) turns it. */
function turnContext(ctx: CanvasRenderingContext2D, size: Size, rotation: Rotation) {
  if (rotation === 90) {
    ctx.translate(size.height, 0);
    ctx.rotate(Math.PI / 2);
  } else if (rotation === 180) {
    ctx.translate(size.width, size.height);
    ctx.rotate(Math.PI);
  } else if (rotation === 270) {
    ctx.translate(0, size.width);
    ctx.rotate(-Math.PI / 2);
  }
}

function frameOf(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): RgbaImage {
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: d.width, height: d.height, data: d.data };
}

/**
 * The camera's current picture, turned, with its longer side at most `longSide`, and (from a
 * camera with more pixels) a way to cut part of it from the whole turned picture (#206). Null
 * while the camera isn't showing a picture yet.
 */
export function grabCamera(
  video: HTMLVideoElement | null,
  rotation: Rotation,
  longSide: number,
): {
  frame: RgbaImage;
  canvas: HTMLCanvasElement;
  full?: (box: FrameBox) => RgbaImage | null;
} | null {
  if (!video || video.readyState < 2 || !video.videoWidth) return null;
  const v = video;
  const native = { width: v.videoWidth, height: v.videoHeight };
  const scale = readScale(native, longSide);
  const scaled = {
    width: Math.round(native.width * scale),
    height: Math.round(native.height * scale),
  };
  const out = turnedSize(scaled, rotation);
  const canvas = document.createElement('canvas');
  canvas.width = out.width;
  canvas.height = out.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  turnContext(ctx, scaled, rotation);
  ctx.drawImage(v, 0, 0, scaled.width, scaled.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const frame = frameOf(ctx, canvas);
  if (scale >= 1) return { frame, canvas };
  const full = (box: FrameBox): RgbaImage | null => {
    const part = document.createElement('canvas');
    part.width = Math.round(box.width / scale);
    part.height = Math.round(box.height / scale);
    const c = part.getContext('2d', { willReadFrequently: true });
    if (!c || !part.width || !part.height) return null;
    c.translate(-box.x / scale, -box.y / scale);
    turnContext(c, native, rotation);
    c.drawImage(v, 0, 0, native.width, native.height);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return frameOf(c, part);
  };
  return { frame, canvas, full };
}

/** The camera's whole picture, turned, to keep (#203). */
export function wholeCanvas(video: HTMLVideoElement, rotation: Rotation): HTMLCanvasElement {
  const native = { width: video.videoWidth, height: video.videoHeight };
  const out = turnedSize(native, rotation);
  const canvas = document.createElement('canvas');
  canvas.width = out.width;
  canvas.height = out.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    turnContext(ctx, native, rotation);
    ctx.drawImage(video, 0, 0, native.width, native.height);
  }
  return canvas;
}

function storage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** The camera in use, its turn, and what it delivers. */
export interface CameraState {
  readonly rotation: Rotation;
  setRotation(r: Rotation): void;
  /** The camera's picture as it arrives, before turning; null until it shows one. */
  readonly delivered: Size | null;
  /**
   * The picture's shape against the size asked for (#298): turned (the picture is being rotated,
   * such as by Windows), or another shape (likely cut off: another app holding the camera).
   */
  readonly misshapen: PictureShape;
  /** The shape asked for (the whole frame, or the size kept): null when none was asked. */
  readonly asked: Size | null;
  /** Open the camera again, asking for its proper size ("Try again", #298). */
  retry(): void;
  /** The camera opened, but no size tried gave a real picture (#273). */
  readonly noPicture: boolean;
  /** The camera's key for what's remembered about it (its name, or its id): null for none. */
  readonly key: string | null;
  /** The camera's video track, once it shows a picture (for the Camera setup check, #277). */
  track(): MediaStreamTrack | null;
  /** The camera's whole frame, from its capabilities (null: it doesn't say). */
  readonly whole: Size | null;
  /** The size asked for that gave the picture (null: none asked). */
  readonly size: Size | null;
  /** The settings the Camera setup check chose for this camera were applied (#277). */
  readonly tuned: boolean;
  /** Look again at the picture's size, after its settings changed (#325: tuning's size). */
  remeasure(): void;
}

/**
 * Start the camera `deviceId` (none: no camera) at its whole frame, showing in `videoRef`, stepping
 * down to a smaller size if that gives no real picture (#273); `live` once a picture arrives. Its turn
 * is remembered by the camera's name.
 */
export function useCamera(
  deviceId: string | null,
  cameras: readonly MediaDeviceInfo[],
  videoRef: RefObject<HTMLVideoElement | null>,
  on: { readonly live?: () => void; readonly failed?: () => void } = {},
): CameraState {
  const device = cameras.find((c) => c.deviceId === deviceId);
  const key = deviceId ? (device ? cameraKey(device) : deviceId) : null;
  const [turns, setTurns] = useState<Record<string, Rotation>>({});
  const store = storage();
  const rotation: Rotation = key ? (turns[key] ?? (store ? loadRotation(store, key) : 0)) : 0;
  const [delivered, setDelivered] = useState<Size | null>(null);
  // The shape the picture should have: the size asked for and kept (none: no size asked).
  const [shape, setShape] = useState<Size | null>(null);
  const [noPicture, setNoPicture] = useState(false);
  const [whole, setWhole] = useState<Size | null>(null);
  const [tuned, setTuned] = useState(false);
  // Bumped by "Try again", to open the camera again (#298).
  const [attempt, setAttempt] = useState(0);
  // The camera has finished opening (its size settled, and asked again if need be): only then
  // is its picture's shape judged, so nothing is said before tScore has asked again (#298).
  const [opened, setOpened] = useState(false);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const onRef = useRef(on);
  useEffect(() => {
    onRef.current = on;
  });
  const rotationRef = useRef(rotation);
  useEffect(() => {
    rotationRef.current = rotation;
  }, [rotation]);
  const name = device?.label ?? '';

  useEffect(() => {
    if (!deviceId) return;
    let stream: MediaStream | null = null;
    let stop = false;
    const v = videoRef.current;
    const seen = () => {
      const el = videoRef.current;
      if (!el?.videoWidth) return;
      setDelivered({ width: el.videoWidth, height: el.videoHeight });
    };
    v?.addEventListener('resize', seen);
    v?.addEventListener('loadedmetadata', seen);
    const show = (s: MediaStream) => {
      const el = videoRef.current;
      if (!el) return null;
      el.srcObject = s;
      void el.play().catch(() => undefined);
      return el;
    };
    const open = (size: Size | null) =>
      navigator.mediaDevices.getUserMedia({
        video: size
          ? {
              deviceId: { exact: deviceId },
              width: { ideal: size.width },
              height: { ideal: size.height },
            }
          : { deviceId: { exact: deviceId } },
      });
    void (async () => {
      let first: MediaStream;
      try {
        first = await open(null);
      } catch {
        if (!stop) onRef.current.failed?.();
        return;
      }
      if (stop) {
        first.getTracks().forEach((tr) => tr.stop());
        return;
      }
      stream = first;
      const track = first.getVideoTracks()[0];
      const whole = fullFrame(track?.getCapabilities?.() as Parameters<typeof fullFrame>[0]);
      setShape(whole);
      setWhole(whole);
      // The settings the Camera setup check chose for this camera (#277), once its blank card step
      // passed with them (#296, #323):
      // its picture size is asked for first.
      const setup = appliedSettings(key && store ? loadSetup(store, key) : null);
      const chosen = sizeOf(setup);
      const same = (a: Size | null, b: Size | null) =>
        !!a && !!b && a.width === b.width && a.height === b.height;
      const sizes = chosen
        ? [chosen, ...cameraSizes(whole).filter((s) => !same(s, chosen))]
        : cameraSizes(whole);
      // Ask for the camera's whole frame in its own shape (a fixed landscape size is cut out of a
      // turned camera's picture, #237); if that gives no real picture, step down (#273).
      const settled = await settleSize(
        sizes,
        async (size, isFirst) => {
          if (stop) return false;
          if (isFirst) {
            if (size && track) {
              try {
                await track.applyConstraints({
                  width: { ideal: size.width },
                  height: { ideal: size.height },
                });
              } catch {
                // Kept at the size it started with.
              }
            }
          } else {
            // A fresh start at the smaller size: a camera stuck at one size may not change on
            // request.
            stream?.getTracks().forEach((tr) => tr.stop());
            stream = null;
            const s = await open(size);
            if (stop) {
              s.getTracks().forEach((tr) => tr.stop());
              return false;
            }
            stream = s;
          }
          if (stop || !stream) return false;
          const el = show(stream);
          return !!el && (await waitForPicture(el));
        },
        () => stop,
      );
      if (stop) return;
      trackRef.current = stream?.getVideoTracks()[0] ?? null;
      // The picture controls the check chose, at the size kept.
      const controls = Object.fromEntries(
        Object.entries(setup).filter(([k]) => k !== 'width' && k !== 'height'),
      );
      if (settled.picture && trackRef.current && Object.keys(controls).length) {
        try {
          await trackRef.current.applyConstraints(
            toConstraints({ ...controls, ...(settled.size ?? {}) }),
          );
          if (!stop) setTuned(true);
        } catch {
          // The camera refused them: it's used as it is.
        }
      }
      if (stop) return;
      const measure = () => {
        const el = videoRef.current;
        return el?.videoWidth ? { width: el.videoWidth, height: el.videoHeight } : null;
      };
      let size = measure();
      // Another shape, not a turn: likely another app holding the camera in its own format, or
      // the camera's nearest mode. Ask once more, afresh, for the size kept (#298).
      let retried = false;
      if (settled.picture && size && pictureShape(size, settled.size) === 'wrongShape') {
        retried = true;
        stream?.getTracks().forEach((tr) => tr.stop());
        stream = null;
        try {
          const s = await open(settled.size);
          if (stop) {
            s.getTracks().forEach((tr) => tr.stop());
            return;
          }
          stream = s;
          const el = show(s);
          if (el) await waitForPicture(el);
          if (stop) return;
          trackRef.current = s.getVideoTracks()[0] ?? null;
          if (trackRef.current && Object.keys(controls).length) {
            await trackRef.current
              .applyConstraints(toConstraints({ ...controls, ...(settled.size ?? {}) }))
              .catch(() => undefined);
          }
          size = measure() ?? size;
        } catch {
          if (!stop) onRef.current.failed?.();
          return;
        }
      }
      if (size) setDelivered(size);
      // The camera unplugged, or its picture stopping and starting again (#413), for the log.
      const live = trackRef.current;
      if (live) {
        const said = (what: 'ended' | 'muted' | 'unmuted') => () => {
          if (stop && what !== 'ended') return;
          void window.tscore?.cameraTrackEvent?.({ camera: name, what }).catch(() => undefined);
        };
        live.addEventListener('ended', said('ended'));
        live.addEventListener('mute', said('muted'));
        live.addEventListener('unmute', said('unmuted'));
      }
      const shapeNow = size ? pictureShape(size, settled.size) : 'ok';
      // A smaller size can be a different shape from the whole frame: judge the picture by the
      // size kept, and not at all when the camera chose (#273).
      setShape(settled.size);
      setOpened(true);
      setNoPicture(!settled.picture);
      void window.tscore
        ?.cameraStarted?.({
          camera: name,
          delivered: size ?? { width: 0, height: 0 },
          whole,
          rotation: rotationRef.current,
          cropped: settled.picture && shapeNow !== 'ok',
          shape: settled.picture ? shapeNow : 'ok',
          retried,
          picture: settled.picture,
          asked: sizeWords(settled.size),
          failed: settled.failed.map(sizeWords),
        })
        .catch(() => undefined);
      if (settled.picture) onRef.current.live?.();
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((tr) => tr.stop());
      v?.removeEventListener('resize', seen);
      v?.removeEventListener('loadedmetadata', seen);
      setDelivered(null);
      setShape(null);
      setNoPicture(false);
      setWhole(null);
      setTuned(false);
      setOpened(false);
      trackRef.current = null;
    };
    // `key` and `store` follow from the camera chosen and its name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, videoRef, name, attempt]);

  return {
    rotation,
    setRotation: (r) => {
      if (!key) return;
      setTurns((all) => ({ ...all, [key]: r }));
      if (store) saveRotation(store, key, r);
    },
    delivered,
    misshapen: opened && !noPicture && delivered ? pictureShape(delivered, shape) : 'ok',
    asked: shape,
    retry: () => setAttempt((n) => n + 1),
    remeasure: () => {
      // The size the camera says it sends now, else the picture's own.
      const s = trackRef.current?.getSettings?.();
      const el = videoRef.current;
      const width = s?.width ?? el?.videoWidth ?? 0;
      const height = s?.height ?? el?.videoHeight ?? 0;
      if (width > 0 && height > 0) setDelivered({ width, height });
    },
    noPicture,
    key,
    track: () => trackRef.current,
    whole,
    size: shape,
    tuned,
  };
}

/** The camera's live picture, turned as chosen, fitted inside its box. */
export function CameraView({
  ref,
  rotation,
  label,
  style,
}: {
  readonly ref: Ref<HTMLVideoElement>;
  readonly rotation: Rotation;
  readonly label: string;
  readonly style?: CSSProperties;
}) {
  const sideways = rotation === 90 || rotation === 270;
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        containerType: 'size',
        ...style,
      }}
    >
      <video
        ref={ref}
        muted
        playsInline
        aria-label={label}
        data-rotation={rotation}
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: sideways ? '100cqh' : '100cqw',
          height: sideways ? '100cqw' : '100cqh',
          objectFit: 'contain',
          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
        }}
      />
    </div>
  );
}

/** Rotate: turn the camera's picture, beside the camera's name. */
export function CameraRotate({ cam, w = 170 }: { readonly cam: CameraState; readonly w?: number }) {
  const { t } = useTranslation();
  return (
    <NativeSelect
      label={t('camera.rotate')}
      value={String(cam.rotation)}
      onChange={(e) => cam.setRotation(Number(e.currentTarget.value) as Rotation)}
      data={ROTATIONS.map((r) => ({ value: String(r), label: t(`camera.turn${r}`) }))}
      w={w}
    />
  );
}

/**
 * What the camera delivers, e.g. "3264 × 2448 · turned 90°", and a warning if it's cut off or
 * sends no picture at all.
 */
export function CameraDelivered({
  cam,
  noPictureShown = false,
}: {
  readonly cam: CameraState;
  /** The "no picture" warning is shown elsewhere (at the top of the scan desk, #305). */
  readonly noPictureShown?: boolean;
}) {
  const { t } = useTranslation();
  const noPicture = cam.noPicture && !noPictureShown && (
    <Alert color="red" role="alert">
      <Text size="sm">{t('camera.noPicture')}</Text>
    </Alert>
  );
  if (!cam.delivered) return noPicture || null;
  const windows = /Windows/i.test(navigator.userAgent);
  const { width, height } = cam.delivered;
  return (
    <>
      <Text size="sm" c="dimmed" data-testid="camera-delivered">
        {cam.rotation
          ? t('camera.deliveredTurned', { width, height, rotation: cam.rotation })
          : t('camera.delivered', { width, height })}
      </Text>
      {noPicture}
      {cam.misshapen === 'turned' && (
        <Alert color="yellow" role="alert">
          <Text size="sm">{t(windows ? 'camera.croppedWindows' : 'camera.cropped')}</Text>
        </Alert>
      )}
      {cam.misshapen === 'wrongShape' && (
        <Alert color="yellow" role="alert">
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              {t(widescreen(cam.delivered) ? 'camera.wrongShapeWide' : 'camera.wrongShape', {
                width,
                height,
              })}{' '}
              {t(windows ? 'camera.wrongShapeFixWindows' : 'camera.wrongShapeFix')}
            </Text>
            <Button size="compact-sm" variant="default" onClick={cam.retry}>
              {t('camera.tryAgain')}
            </Button>
          </Stack>
        </Alert>
      )}
    </>
  );
}
