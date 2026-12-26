import { Alert, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { emptyMat, matLight, type PictureBox, type RgbaImage } from '@tscore/vision';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CardCapture } from '../cards/CardCapture';
import { useWords, type Words } from '../words';

type Shadow = NonNullable<ReturnType<typeof matLight>['where']>;

type Seen =
  | { readonly ok: true }
  | { readonly ok: false; readonly words: Words }
  /** A shadow on the mat (#271): where it's darkest, and the picture to outline it on. */
  | {
      readonly ok: false;
      readonly where: Shadow;
      readonly frame: RgbaImage;
      readonly dark: PictureBox;
    };

/** The picture of the mat with its shadow outlined is this wide. */
const SHADOW_WIDTH = 320;

/**
 * The pre-event check's "Camera and mat" step (#205): a picture of the empty mat from the
 * document camera. tScore reads a hole as the mat showing through, so the dark mat must fill the
 * camera's whole view; if it doesn't, say where it falls short. Then the mat must be evenly lit
 * (#271): a shadow on it falls on the cards too, so say so, and show where.
 */
export function CameraAndMat({ onCameraSetup }: { readonly onCameraSetup?: () => void } = {}) {
  const { t } = useTranslation();
  const [seen, setSeen] = useState<Seen | null>(null);
  const [status, say] = useWords();

  function picture(frame: RgbaImage) {
    say(null);
    const m = emptyMat(frame);
    if (m.onMat) {
      const light = matLight(frame);
      if (light.even || !light.dark || !light.where) return setSeen({ ok: true });
      return setSeen({
        ok: false,
        where: light.where,
        frame,
        dark: light.dark,
      });
    }
    setSeen({
      ok: false,
      words: (t) => {
        if (m.light) return t('check.mat.light');
        const sides = m.short.map((s) => t(`check.mat.sides.${s}`)).join(t('check.mat.and'));
        return sides ? t('check.mat.short', { sides }) : t('check.mat.clear');
      },
    });
  }

  return (
    <Paper withBorder radius="md" p="lg" component="section" aria-labelledby="camera-and-mat">
      <Stack gap="sm">
        <Title order={3} size="h4" id="camera-and-mat">
          {t('check.mat.title')}
        </Title>
        <Text>{t('check.mat.intro')}</Text>
        {onCameraSetup && (
          <Group gap="sm">
            <Text size="sm">{t('check.mat.cameraSetup')}</Text>
            <Button size="compact-sm" variant="default" onClick={onCameraSetup}>
              {t('check.mat.openCameraSetup')}
            </Button>
          </Group>
        )}
        <CardCapture takeLabel={t('check.mat.look')} onPicture={picture} onStatus={say} />
        {status && <Text role="status">{status}</Text>}
        {seen &&
          (seen.ok ? (
            <Alert color="green" role="status">
              {t('check.mat.ok')}
            </Alert>
          ) : (
            <Alert color="yellow" role="alert">
              <Text>{'where' in seen ? t('check.mat.shadow') : seen.words(t)}</Text>
              {'where' in seen && (
                <Text mt={4}>
                  {t('check.mat.shadowWhere', { where: t(`check.mat.where.${seen.where}`) })}
                </Text>
              )}
            </Alert>
          ))}
        {seen && 'dark' in seen && (
          <ShadowPicture frame={seen.frame} dark={seen.dark} label={t('check.mat.shadowPicture')} />
        )}
      </Stack>
    </Paper>
  );
}

/** The mat as the camera saw it, small and brightened, with the darker part outlined (#271). */
function ShadowPicture({
  frame,
  dark,
  label,
}: {
  frame: RgbaImage;
  dark: PictureBox;
  label: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const height = Math.round((SHADOW_WIDTH * frame.height) / frame.width);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const whole = document.createElement('canvas');
    whole.width = frame.width;
    whole.height = frame.height;
    whole
      .getContext('2d')
      ?.putImageData(
        new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height),
        0,
        0,
      );
    ctx.drawImage(whole, 0, 0, c.width, c.height);
    // A dark mat shows little: brighten it, so the shadow can be seen.
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 2; i++) ctx.drawImage(c, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#fab005';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(
      dark.x0 * c.width + 2,
      dark.y0 * c.height + 2,
      (dark.x1 - dark.x0) * c.width - 4,
      (dark.y1 - dark.y0) * c.height - 4,
    );
  }, [frame, dark]);
  return (
    <canvas
      ref={canvas}
      width={SHADOW_WIDTH}
      height={height}
      role="img"
      aria-label={label}
      style={{ borderRadius: 4, alignSelf: 'flex-start' }}
    />
  );
}
