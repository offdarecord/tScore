import { Alert, Paper, Stack, Text, Title } from '@mantine/core';
import { emptyMat, type RgbaImage } from '@tscore/vision';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CardCapture } from '../cards/CardCapture';

type Seen = { readonly ok: true } | { readonly ok: false; readonly words: string };

/**
 * The pre-event check's "Camera and mat" step (#205): a picture of the empty mat from the
 * document camera. tScore reads a hole as the mat showing through, so the dark mat must fill the
 * camera's whole view; if it doesn't, say where it falls short.
 */
export function CameraAndMat() {
  const { t } = useTranslation();
  const [seen, setSeen] = useState<Seen | null>(null);
  const [status, setStatus] = useState('');
  const say = useCallback((text: string) => setStatus(text), []);

  function picture(frame: RgbaImage) {
    setStatus('');
    const m = emptyMat(frame);
    if (m.onMat) return setSeen({ ok: true });
    const sides = m.short.map((s) => t(`check.mat.sides.${s}`)).join(t('check.mat.and'));
    setSeen({
      ok: false,
      words: m.light
        ? t('check.mat.light')
        : sides
          ? t('check.mat.short', { sides })
          : t('check.mat.clear'),
    });
  }

  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="camera-and-mat">
      <Stack gap="sm">
        <Title order={3} size="h4" id="camera-and-mat">
          {t('check.mat.title')}
        </Title>
        <Text>{t('check.mat.intro')}</Text>
        <CardCapture takeLabel={t('check.mat.look')} onPicture={picture} onStatus={say} />
        {status && <Text role="status">{status}</Text>}
        {seen &&
          (seen.ok ? (
            <Alert color="green" role="status">
              {t('check.mat.ok')}
            </Alert>
          ) : (
            <Alert color="yellow" role="alert">
              {seen.words}
            </Alert>
          ))}
      </Stack>
    </Paper>
  );
}
