/**
 * The photos read when setting up a card type from one photo (#193): each is kept, with what was
 * found on it, so a reading that failed can be looked at without taking the photo again.
 */
import { Button, Stack, Text } from '@mantine/core';
import { publicErrorCode } from '@tscore/core';
import { CORNER_ORDER, type CardSetupResult, type RgbaImage } from '@tscore/vision';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, CardSetupReadingInfo } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { rgbaPng } from './teachPictures';

/** What was found on the photo, for the JSON kept beside it. */
export function setupReading(
  { frame, read, setup, turned }: CardSetupResult,
  drawn: boolean,
  camera: string | null,
): CardSetupReadingInfo {
  const found = read.ok ? read.layout : read.found;
  const corners = found.corners;
  const tenth = (n: number) => Math.round(n * 10) / 10;
  return {
    result: read.ok ? 'ok' : read.problem,
    drawn,
    camera: drawn ? null : camera,
    resolution: { width: frame.width, height: frame.height },
    found: {
      ...(found.rows !== undefined && { rows: found.rows }),
      ...(corners && {
        corners: CORNER_ORDER.map((c) => ({ x: tenth(corners[c].x), y: tenth(corners[c].y) })),
      }),
      ...(found.card && { card: found.card }),
      ...(found.columns && { columns: found.columns.length }),
      ...(found.pattern !== undefined && { pattern: found.pattern }),
      ...(setup && {
        scores: setup.columns.map((c) => c.score),
        guessed: setup.guessed,
        upside_down: turned,
      }),
    },
  };
}

/**
 * Keep the photo and what was found on it, in the app's data folder. The photo's name, or null
 * if it couldn't be kept: the setup carries on regardless.
 */
export async function keepSetupPhoto(
  frame: RgbaImage,
  reading: CardSetupReadingInfo,
): Promise<string | null> {
  try {
    const r = await window.tscore.keepSetupPhoto(await rgbaPng(frame), reading);
    return r.ok ? r.value : null;
  } catch {
    return null;
  }
}

/** Save this photo…: writes the kept photo's PNG where the person chooses. */
export function SaveSetupPhoto({ name }: { name: string }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const r = await window.tscore.saveSetupPhoto(name);
      if (!r.ok) setError(r.error);
      else if (r.value) setSaved(r.value);
    } catch {
      setError({
        code: publicErrorCode('APP_UNEXPECTED'),
        message: t('errors.APP_UNEXPECTED', { what: 'save a card setup photo' }),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack gap={4} mt="xs" align="flex-start">
      <Button variant="default" size="xs" loading={busy} onClick={() => void save()}>
        {t('setupPhoto.save')}
      </Button>
      {saved && (
        <Text size="sm" role="status">
          {t('setupPhoto.saved', { file: saved })}
        </Text>
      )}
      {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}
    </Stack>
  );
}
