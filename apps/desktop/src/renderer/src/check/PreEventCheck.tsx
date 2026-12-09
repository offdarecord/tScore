import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useCallback, useEffect, useState } from 'react';
import type { AppError, CheckItem, OpenEvent, PreEventCheck as Check } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { CameraAndMat } from './CameraAndMat';
import i18next, { dateLocaleNow } from '../i18n';

const LOOK = {
  ok: {
    icon: '✓',
    bg: 'light-dark(#e3f4e6, #1c3b22)',
    fg: 'light-dark(#1f5f26, #8ce99a)',
    words: 'check.ok',
  },
  warning: {
    icon: '!',
    bg: 'light-dark(#fff0de, #3f2a10)',
    fg: 'light-dark(#7a3500, #ffc078)',
    words: 'check.warning',
  },
  problem: {
    icon: '✗',
    bg: 'light-dark(#fdeaea, #431c1c)',
    fg: 'light-dark(#a51111, #ffa8a8)',
    words: 'check.problem',
  },
  info: {
    icon: '–',
    bg: 'light-dark(#e9ecef, #2e3236)',
    fg: 'light-dark(#343a40, #dee2e6)',
    words: 'check.info',
  },
} as const satisfies Record<
  CheckItem['state'],
  { icon: string; bg: string; fg: string; words: string }
>;

const FIX_WORDS = {
  setup: 'check.goSetup',
  riders: 'check.goRiders',
  labels: 'check.goLabels',
  backup: 'check.goBackup',
} as const satisfies Record<NonNullable<CheckItem['fix']>, string>;

const clockWords = (iso: string) =>
  new Date(iso).toLocaleString(dateLocaleNow(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** Run on arrival at the venue, before the first card comes in. */
export function PreEventCheck(props: {
  event: OpenEvent;
  onFix: (page: NonNullable<CheckItem['fix']>) => void;
  /** Camera setup (#277), for a full check of a camera. */
  onCameraSetup?: () => void;
}) {
  const [check, setCheck] = useState<Check | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const apply = useCallback((r: Awaited<ReturnType<typeof window.tscore.preEventCheck>>) => {
    if (r.ok) {
      setCheck(r.value);
      setError(null);
    } else setError(r.error);
  }, []);

  useEffect(() => {
    void window.tscore.preEventCheck().then(apply);
  }, [apply, props.event]);

  return (
    <Stack gap="lg" maw={900}>
      <div>
        <Title order={2}>{i18next.t('check.title')}</Title>
        <Text c="dimmed">{i18next.t('check.intro')}</Text>
      </div>

      {error && <ErrorAlert error={error} />}

      {check && (
        <Paper
          withBorder
          radius="md"
          p="lg"
          component="section"
          aria-label={i18next.t('check.checks')}
        >
          <Stack gap="md">
            <Text fw={700} fz="lg" role="status">
              {check.summary}
            </Text>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {check.items.map((item) => {
                const look = LOOK[item.state];
                return (
                  <li
                    key={item.id}
                    style={{
                      borderTop: '1px solid light-dark(#e9ecef, #2e3236)',
                      padding: '12px 0',
                    }}
                  >
                    <Group align="flex-start" wrap="nowrap" gap="md">
                      <span
                        aria-hidden="true"
                        style={{
                          flex: '0 0 auto',
                          width: 32,
                          height: 32,
                          borderRadius: 999,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          background: look.bg,
                          color: look.fg,
                        }}
                      >
                        {look.icon}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Text fw={700}>
                          {item.title}{' '}
                          <Text span size="sm" fw={600} c={look.fg}>
                            {i18next.t('check.state', { words: i18next.t(look.words) })}
                          </Text>
                        </Text>
                        {item.clock && (
                          <Text fz="lg" fw={600}>
                            {clockWords(item.clock)}
                          </Text>
                        )}
                        <Text>{item.detail}</Text>
                      </div>
                      {item.fix && (
                        <Button variant="default" onClick={() => item.fix && props.onFix(item.fix)}>
                          {i18next.t(FIX_WORDS[item.fix])}
                        </Button>
                      )}
                    </Group>
                  </li>
                );
              })}
            </ul>
            <Group>
              <Button
                variant="default"
                onClick={() => void window.tscore.preEventCheck().then(apply)}
              >
                {i18next.t('check.again')}
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}
      {check && (
        <CameraAndMat {...(props.onCameraSetup && { onCameraSetup: props.onCameraSetup })} />
      )}
    </Stack>
  );
}
