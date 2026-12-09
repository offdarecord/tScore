import { NumberInput, Paper, Stack, Switch, Text, Title } from '@mantine/core';
import { canAutoAccept } from '@tscore/core';
import type { DeskReader } from './deskCardTypes';
import { untrustedNotes } from './autoSavingNotes';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AutoSavingSetting } from '../../../shared/ipc';

/** The longest delay the desk can set (#314), as the store checks. */
export const MAX_DELAY = 10;

/**
 * Automatic saving at the scan desk (#314): off by default, so a person confirms every card.
 * Switched on, a clear card of a trusted card type counts down for the delay and then saves
 * itself. A card type that isn't trusted (not enough real cards, a wrong score in testing, or
 * added on this laptop and not yet trusted here) can never save by itself, and a line says why
 * (#338): with only those, the switch is off and can't be switched on. Keyed by the saved delay where it's used, so the
 * box starts again from it when it changes.
 */
export function AutoSaving({
  setting,
  types,
  onChange,
}: {
  setting: AutoSavingSetting;
  /** The card types the desk reads, as it reads them (a taught type not yet trusted: assisted). */
  types: readonly DeskReader[];
  onChange: (next: AutoSavingSetting) => void;
}) {
  const { t } = useTranslation();
  const untested = types.filter((x) => !canAutoAccept(x.profile));
  const can = types.length > untested.length;
  const on = setting.on && can;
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
          disabled={!can}
          onChange={(e) => onChange({ ...setting, on: e.currentTarget.checked })}
        />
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
        {untrustedNotes(types).map((n) => (
          <Text size="sm" key={n.id}>
            {t(`scan.autoSaving.${n.key}`, n.values)}
          </Text>
        ))}
      </Stack>
    </Paper>
  );
}
