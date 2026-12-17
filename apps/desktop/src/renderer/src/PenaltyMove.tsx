import { Radio, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { LapPenaltyInfo } from '../../shared/ipc';
import { PENALTY_SHORT } from './cards/ManualEntry';

/** A penalty on a lap that stops counting, with the laps left that day (0: none to move it to). */
export type StrandedPenalty = LapPenaltyInfo & { readonly day: number; readonly toLaps: number };
export type PenaltyChoice = 'move' | 'self';

/** Whether any of them has a lap left to move to. */
export const canMove = (penalties: readonly StrandedPenalty[]) =>
  penalties.some((p) => p.toLaps > 0);

/**
 * Penalties on laps that are about to stop counting still count themselves, so the desk chooses:
 * tScore moves them to the last lap left that day, or they do it on Manual entry. Shows nothing
 * when there are none.
 */
export function PenaltyMove(props: {
  readonly penalties: readonly StrandedPenalty[];
  readonly value: PenaltyChoice;
  readonly onChange: (value: PenaltyChoice) => void;
}) {
  const { t } = useTranslation();
  const { penalties } = props;
  if (penalties.length === 0) return null;
  const targets = new Map(penalties.filter((p) => p.toLaps > 0).map((p) => [p.day, p.toLaps]));
  return (
    <>
      <div>
        <Text>{t('shorten.penalties', { count: penalties.length })}</Text>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          {penalties.map((p) => (
            <li key={p.id}>
              {t('shorten.penalty', {
                number: p.number,
                points: p.points,
                reason: t(PENALTY_SHORT[p.reason]),
                day: p.day,
                lap: p.lap,
              })}
            </li>
          ))}
        </ul>
      </div>
      {targets.size > 0 ? (
        <Radio.Group
          label={t('shorten.penaltiesWhat')}
          value={props.value}
          onChange={(v) => props.onChange(v as PenaltyChoice)}
        >
          <Stack gap="xs" mt={6}>
            <Radio
              value="move"
              label={t('shorten.penaltiesMove')}
              description={[...targets]
                .map(([day, lap]) => t('shorten.penaltiesMoveHelp', { day, lap }))
                .join(' ')}
            />
            <Radio
              value="self"
              label={t('shorten.penaltiesSelf')}
              description={t('shorten.penaltiesSelfHelp')}
            />
          </Stack>
        </Radio.Group>
      ) : (
        <Text>{t('shorten.penaltiesSelfHelp')}</Text>
      )}
    </>
  );
}
