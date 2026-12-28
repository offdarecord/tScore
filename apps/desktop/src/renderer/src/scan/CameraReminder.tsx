import { Button, Kbd } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Reminder } from '../Reminder';
import { CameraPicture } from './CameraPicture';
import { CAMERA_TIPS } from './cameraTips';

/**
 * "Before you scan: shade the mat, then turn brightness down", the first time the scan desk opens
 * each time tScore is opened. Both tested cameras start too bright, and daylight on the mat washes
 * out the holes and the QR code (27 Dec 2026); tScore can't see or press the camera's own buttons.
 */

/** Closed since tScore opened, so it isn't shown again until next time. */
let closed = false;

/** Whether to show the reminder now, and closing it. */
export function useCameraReminder(): { readonly opened: boolean; readonly close: () => void } {
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (closed) return;
    let here = true;
    void window.tscore.welcomeState().then((w) => {
      if (here && w.cameraReminder) setOpened(true);
    });
    return () => {
      here = false;
    };
  }, []);
  return {
    opened,
    close: () => {
      closed = true;
      setOpened(false);
    },
  };
}

const TIPS = ['shade', 'brightness', 'light', 'check'] as const;

export function CameraReminder({
  opened,
  onClose,
}: {
  readonly opened: boolean;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Reminder
      opened={opened}
      onClose={onClose}
      title={t('scan.remind.title')}
      lead={t('scan.remind.lead')}
      picture={<CameraPicture playing={opened} />}
      tips={TIPS.map((tip) => ({
        icon: CAMERA_TIPS[tip],
        title: t(`scan.remind.${tip}`),
        text: t(`scan.remind.${tip}Help`),
      }))}
    >
      <Button data-autofocus onClick={onClose} rightSection={<Kbd>{t('keys.esc')}</Kbd>}>
        {t('scan.remind.start')}
      </Button>
    </Reminder>
  );
}
