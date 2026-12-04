/**
 * The document camera, shared by the scan desk and Teach a card (#237): starts the camera at its
 * whole frame, turns the picture as the desk chose for that camera, and grabs frames already
 * turned, so reading, the preview and kept pictures all see the card the same way up.
 */
import { Alert, NativeSelect, Text } from '@mantine/core';
import type { FrameBox, RgbaImage } from '@tscore/vision';
import { useEffect, useRef, useState, type CSSProperties, type Ref, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
  cameraKey,
  fullFrame,
  loadRotation,
  looksCropped,
  readScale,
  ROTATIONS,
  saveRotation,
  turnedSize,
  type Rotation,
  type Size,
} from './cameraLogic';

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
  /** The picture is a different shape from the camera's whole frame: likely cut off. */
  readonly cropped: boolean;
}

/**
 * Start the camera `deviceId` (none: no camera) at its whole frame, showing in `videoRef`. Its turn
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
  const [whole, setWhole] = useState<Size | null>(null);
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
    let logged = false;
    const v = videoRef.current;
    let wholeFrame: Size | null = null;
    const seen = () => {
      const el = videoRef.current;
      if (!el?.videoWidth) return;
      const size = { width: el.videoWidth, height: el.videoHeight };
      setDelivered(size);
      if (logged) return;
      logged = true;
      void window.tscore
        ?.cameraStarted?.({
          camera: name,
          delivered: size,
          whole: wholeFrame,
          rotation: rotationRef.current,
          cropped: looksCropped(size, wholeFrame),
        })
        .catch(() => undefined);
    };
    v?.addEventListener('resize', seen);
    v?.addEventListener('loadedmetadata', seen);
    void (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: deviceId } },
        });
        if (stop) {
          s.getTracks().forEach((tr) => tr.stop());
          return;
        }
        stream = s;
        // Ask for the camera's whole frame in its own shape: a fixed landscape size is cut out
        // of a turned camera's picture (#237).
        const track = s.getVideoTracks()[0];
        wholeFrame = fullFrame(track?.getCapabilities?.() as Parameters<typeof fullFrame>[0]);
        setWhole(wholeFrame);
        if (track && wholeFrame) {
          try {
            await track.applyConstraints({
              width: { ideal: wholeFrame.width },
              height: { ideal: wholeFrame.height },
            });
          } catch {
            // Kept at the size it started with.
          }
        }
        if (stop) return;
        const el = videoRef.current;
        if (el) {
          el.srcObject = s;
          void el.play();
        }
        onRef.current.live?.();
      } catch {
        if (!stop) onRef.current.failed?.();
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((tr) => tr.stop());
      v?.removeEventListener('resize', seen);
      v?.removeEventListener('loadedmetadata', seen);
      setDelivered(null);
      setWhole(null);
    };
  }, [deviceId, videoRef, name]);

  return {
    rotation,
    setRotation: (r) => {
      if (!key) return;
      setTurns((all) => ({ ...all, [key]: r }));
      if (store) saveRotation(store, key, r);
    },
    delivered,
    cropped: !!delivered && looksCropped(delivered, whole),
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

/** What the camera delivers, e.g. "3264 × 2448 · turned 90°", and a warning if it's cut off. */
export function CameraDelivered({ cam }: { readonly cam: CameraState }) {
  const { t } = useTranslation();
  if (!cam.delivered) return null;
  const windows = /Windows/i.test(navigator.userAgent);
  const { width, height } = cam.delivered;
  return (
    <>
      <Text size="sm" c="dimmed" data-testid="camera-delivered">
        {cam.rotation
          ? t('camera.deliveredTurned', { width, height, rotation: cam.rotation })
          : t('camera.delivered', { width, height })}
      </Text>
      {cam.cropped && (
        <Alert color="yellow" role="alert">
          <Text size="sm">{t(windows ? 'camera.croppedWindows' : 'camera.cropped')}</Text>
        </Alert>
      )}
    </>
  );
}
