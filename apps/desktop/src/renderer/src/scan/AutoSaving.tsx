import { NumberInput, Paper, Stack, Switch, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AutoSavingSetting } from '../../../shared/ipc';
import { LookAlikes, type LookAlike } from '../cards/LookAlikes';

/** The longest delay the desk can set (#314), as the store checks. */
export const MAX_DELAY = 10;

/**
 * Automatic saving at the scan desk (#314): off by default, so a person confirms every card.
 * Switched on, a clear card of any card type counts down for the delay and then saves itself:
 * the desk decides, not the card type. Keyed by the saved delay where it's used, so the box
 * starts again from it when it changes.
 */
export function AutoSaving({
  setting,
  onChange,
  alike,
  onEventSetup,
}: {
  setting: AutoSavingSetting;
  onChange: (next: AutoSavingSetting) => void;
  /** Card types of the event the camera could take for each other, in sets (#658). */
  alike: readonly (readonly LookAlike[])[];
  onEventSetup?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const on = setting.on;
  const [delay, setDelay] = useState<number | string>(setting.delaySeconds);

  return (
    <Paper withBorder radius="md" p="md" component="section" aria-labelledby="scan-auto-saving">
      <Stack gap="sm">
        <Title order={3} size="h4" id="scan-auto-saving">
          {t('scan.autoSaving.title')}
        </Title>
        <Switch
          label={t('scan.autoSaving.switch')}
          checked={on}
          onChange={(e) => onChange({ ...setting, on: e.currentTarget.checked })}
        />
        {/* Beside the switch it limits: why, and what to do about it. */}
        {alike.map((set) => (
          <LookAlikes key={set.map((x) => x.id).join()} types={set} onEventSetup={onEventSetup} />
        ))}
        <NumberInput
          label={t('scan.autoSaving.delay')}
          min={0}
          max={MAX_DELAY}
          step={1}
          allowDecimal={false}
          clampBehavior="strict"
          maw={220}
          disabled={!on}
          value={delay}
          onChange={setDelay}
          onBlur={() => {
            const n = Number(delay);
            if (!Number.isInteger(n) || n < 0 || n > MAX_DELAY) {
              setDelay(setting.delaySeconds);
              return;
            }
            if (n !== setting.delaySeconds) onChange({ ...setting, delaySeconds: n });
          }}
        />
        <Text size="sm" c="dimmed">
          {t('scan.autoSaving.help')}
        </Text>
      </Stack>
    </Paper>
  );
}
