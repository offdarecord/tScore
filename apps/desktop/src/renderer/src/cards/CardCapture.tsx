import { Button, FileButton, Group, NativeSelect, Paper, Stack } from '@mantine/core';
import type { RgbaImage } from '@tscore/vision';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PHOTO_TYPES, readPhotoFile } from './photoFile';
import { CameraDelivered, CameraRotate, CameraView, grabCamera, useCamera } from '../camera/camera';
import { turnedSize } from '../camera/cameraLogic';
import type { Words } from '../words';
import { findSaved, localStore, rememberCamera, savedCamera } from '../camera/savedCamera';

/** The camera picture is read at most this long, as before (#107). */
const READ_SIDE = 1600;
/** The picture shown is this wide, and at most this tall. */
const VIEW_WIDTH = 480;
const VIEW_MAX_HEIGHT = 400;

/** The camera the scan desk last used, so the wizard starts with it too. */

/**
 * Take a picture of a card for setting up a card type (#107): from the document camera, or a
 * card tScore draws, to practise with. Also the pre-event check's picture of the empty mat
 * (#205), with nothing drawn to practise with.
 */
export function CardCapture(props: {
  readonly takeLabel: string;
  readonly drawLabel?: string;
  /** Use a photo…: also take the picture from a photo file (#155), with or without a camera. */
  readonly photoLabel?: string;
  /**
   * `camera` is the camera's name, when the picture came from one; `photo`, that it came from a
   * photo file.
   */
  readonly onPicture: (
    frame: RgbaImage,
    drawn: boolean,
    camera: string | null,
    photo: boolean,
  ) => void;
  readonly draw?: () => RgbaImage;
  readonly onStatus: (words: Words) => void;
}) {
  const { t } = useTranslation();
  const { onStatus } = props;
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [camera, setCamera] = useState('');
  // The camera now showing a picture.
  const [liveFor, setLiveFor] = useState('');
  const live = !!camera && liveFor === camera;
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    void navigator.mediaDevices
      ?.enumerateDevices()
      .then((all) => {
        const cams = all.filter((d) => d.kind === 'videoinput');
        setCameras(cams);
        // The desk's camera, found by its USB id and name if its deviceId changed (#324).
        const found = findSaved(savedCamera(localStore()), cams);
        if (found.kind === 'found') setCamera(found.deviceId);
      })
      .catch(() => setCameras([]));
  }, []);

  // The camera at its whole frame, turned as chosen for it (#237).
  const cam = useCamera(camera || null, cameras, video, {
    live: () => setLiveFor(camera),
    failed: () => onStatus((t) => t('scan.noCamera')),
  });
  const shown = cam.delivered ? turnedSize(cam.delivered, cam.rotation) : null;
  const viewHeight = shown
    ? Math.min(VIEW_MAX_HEIGHT, Math.round((VIEW_WIDTH * shown.height) / shown.width))
    : Math.round((VIEW_WIDTH * 9) / 16);

  function take() {
    const frame = grabCamera(video.current, cam.rotation, READ_SIDE)?.frame ?? null;
    const i = cameras.findIndex((c) => c.deviceId === camera);
    const name = cameras[i]?.label || (i >= 0 ? t('scan.cameraN', { n: i + 1 }) : null);
    if (frame) props.onPicture(frame, false, name, false);
    else onStatus((t) => t('teach.cameraNotReady'));
  }

  async function pickPhoto(file: File | null) {
    if (!file) return;
    const frame = await readPhotoFile(file);
    if (frame) props.onPicture(frame, false, null, true);
    else onStatus((t) => t('teach.photoUnreadable'));
  }

  return (
    <Stack gap="sm">
      <Group align="flex-end">
        <NativeSelect
          label={t('scan.camera')}
          value={camera}
          onChange={(e) => {
            const id = e.currentTarget.value;
            setCamera(id);
            const c = cameras.find((x) => x.deviceId === id);
            if (c) rememberCamera(localStore(), c);
          }}
          data={[
            { value: '', label: cameras.length ? t('scan.chooseCamera') : t('scan.noneFound') },
            ...cameras.map((c, i) => ({
              value: c.deviceId,
              label: c.label || t('scan.cameraN', { n: i + 1 }),
            })),
          ]}
          w={280}
        />
        {camera && <CameraRotate cam={cam} w={150} />}
        <Button onClick={take} disabled={!live}>
          {props.takeLabel}
        </Button>
        {props.draw && props.drawLabel && (
          <Button
            variant="default"
            onClick={() => props.draw && props.onPicture(props.draw(), true, null, false)}
          >
            {props.drawLabel}
          </Button>
        )}
        {props.photoLabel && (
          <FileButton onChange={(f) => void pickPhoto(f)} accept={PHOTO_TYPES}>
            {(button) => (
              <Button variant="default" {...button}>
                {props.photoLabel}
              </Button>
            )}
          </FileButton>
        )}
      </Group>
      {camera && <CameraDelivered cam={cam} />}
      {camera && (
        <Paper
          withBorder
          radius="md"
          // eslint-disable-next-line no-restricted-syntax -- the camera's black background
          style={{ width: VIEW_WIDTH, height: viewHeight, overflow: 'hidden', background: '#000' }}
        >
          <CameraView ref={video} rotation={cam.rotation} label={t('scan.cameraView')} />
        </Paper>
      )}
    </Stack>
  );
}
