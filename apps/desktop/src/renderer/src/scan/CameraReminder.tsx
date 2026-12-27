import { Button, Kbd } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Reminder } from '../Reminder';
import { CameraPicture } from './CameraPicture';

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

const ICONS = {
  shade: <path d="M12 3v18M2.500 13a9.500 9.500 0 0 1 19 0z" />,
  brightness: (
    <>
      <circle cx={12} cy={12} r={3.5} />
      <path d="M12 5.500v-1M12 19.500v-1M5.500 12h-1M19.500 12h-1M7.400 7.400l-.7-.7M17.300 17.300l-.7-.7M7.400 16.600l-.7.7M17.300 6.700l-.7.7" />
    </>
  ),
  light: (
    <path d="M9 18h6M10 21h4M8.500 14.500A6 6 0 1 1 15.500 14.500c-.6.500-.9 1-.9 1.500h-5.200c0-.5-.3-1-.9-1.500zM3 3l18 18" />
  ),
  check: (
    <>
      <path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z" />
      <circle cx={12} cy={12} r={3} />
    </>
  ),
} as const;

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
        icon: ICONS[tip],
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
