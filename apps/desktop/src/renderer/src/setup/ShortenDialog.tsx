import { Button, Group, Modal, Radio, Stack, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import type { LapChangeInfo, ShortenChoice } from '../../../shared/ipc';
import { PENALTY_SHORT } from '../cards/ManualEntry';
import i18next from '../i18n';

/** "1", "1 and 49", "1, 2 and 49". */
export function andList(items: readonly (string | number)[]): string {
  const xs = items.map(String);
  if (xs.length <= 1) return xs.join('');
  return i18next.t('shorten.and', { first: xs.slice(0, -1).join(', '), last: xs.at(-1) ?? '' });
}

/** The changes Event setup needs to ask about: laps lowered where cards are already in. */
export function needsAsking(changes: readonly LapChangeInfo[]): LapChangeInfo[] {
  return changes.filter((c) => c.cardsIn || c.setAside.length > 0 || c.penalties.length > 0);
}

/**
 * Before saving a setup that lowers laps after cards are in (#164): which classes and days,
 * which riders' cards are kept but not counted, and (once a class and day has a card) whether
 * the event was called early or the setup was wrong. A penalty on a lap taken away still counts, so
 * the desk chooses: tScore moves it to the last lap left, or they do it themselves. Resolves with the choice, or null on Cancel.
 */
export function ShortenDialog(props: {
  readonly changes: readonly LapChangeInfo[];
  readonly onDone: (choice: ShortenChoice | null) => void;
}) {
  const { changes } = props;
  const [why, setWhy] = useState<'early' | 'mistake' | null>(null);
  const [reason, setReason] = useState('');
  const [penalties, setPenalties] = useState<'move' | 'self'>('move');
  const shortened = changes.filter((c) => c.toLaps > 0);
  const ask = shortened.some((c) => c.cardsIn);

  // One title when every class goes to the same laps on the same day.
  const first = shortened[0];
  const same =
    first !== undefined &&
    shortened.every((c) => c.day === first.day && c.toLaps === first.toLaps) &&
    shortened.length === changes.length;
  const title = same
    ? i18next.t('shorten.title', {
        classes: andList([...new Set(shortened.map((c) => c.className))]),
        count: first.toLaps,
        day: first.day,
      })
    : i18next.t('shorten.titleMany');

  const setAside = changes.flatMap((c) => c.setAside);
  const riders = [...new Set(setAside.map((s) => s.number))].sort((a, b) => a - b);
  const laps = [...new Set(setAside.map((s) => s.lap))].sort((a, b) => a - b);
  const onCutLaps = changes.flatMap((c) => c.penalties.map((p) => ({ ...p, ...c, id: p.id })));
  const movable = onCutLaps.filter((p) => p.toLaps > 0);
  const button = same
    ? i18next.t('shorten.confirm', { count: first.toLaps })
    : i18next.t('shorten.confirmMany');

  return (
    <Modal
      opened
      onClose={() => props.onDone(null)}
      title={title}
      size="lg"
      closeButtonProps={{ 'aria-label': i18next.t('shorten.close') }}
    >
      <Stack gap="md">
        {!same && (
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {changes.map((c) => (
              <li key={`${c.className}-${c.day}`}>
                {c.toLaps > 0
                  ? i18next.t('shorten.line', {
                      name: c.className,
                      day: c.day,
                      from: c.fromLaps,
                      count: c.toLaps,
                    })
                  : i18next.t('shorten.lineDay', { name: c.className, day: c.day })}
              </li>
            ))}
          </ul>
        )}
        {riders.length > 0 && (
          <Text>
            {i18next.t('shorten.setAside', {
              count: riders.length,
              riders: andList(riders),
              laps:
                laps.length === 1
                  ? i18next.t('shorten.lap', { lap: laps[0] })
                  : i18next.t('shorten.laps', { laps: andList(laps) }),
            })}{' '}
            <strong>{i18next.t('shorten.keptNotCounted')}</strong> {i18next.t('shorten.undo')}
          </Text>
        )}
        {ask && (
          <Radio.Group
            label={i18next.t('shorten.why')}
            value={why}
            onChange={(v) => setWhy(v as 'early' | 'mistake')}
            required
          >
            <Stack gap="xs" mt={6}>
              <Radio
                value="early"
                label={i18next.t('shorten.early')}
                description={i18next.t('shorten.earlyHelp')}
              />
              <Radio
                value="mistake"
                label={i18next.t('shorten.mistake')}
                description={i18next.t('shorten.mistakeHelp')}
              />
            </Stack>
          </Radio.Group>
        )}
        {why === 'early' && (
          <TextInput
            label={i18next.t('shorten.reason')}
            placeholder={i18next.t('shorten.reasonPlaceholder')}
            maxLength={120}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
        )}
        {onCutLaps.length > 0 && (
          <div>
            <Text>{i18next.t('shorten.penalties', { count: onCutLaps.length })}</Text>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {onCutLaps.map((p) => (
                <li key={p.id}>
                  {i18next.t('shorten.penalty', {
                    number: p.number,
                    points: p.points,
                    reason: i18next.t(PENALTY_SHORT[p.reason]),
                    day: p.day,
                    lap: p.lap,
                  })}
                </li>
              ))}
            </ul>
          </div>
        )}
        {movable.length > 0 ? (
          <Radio.Group
            label={i18next.t('shorten.penaltiesWhat')}
            value={penalties}
            onChange={(v) => setPenalties(v as 'move' | 'self')}
          >
            <Stack gap="xs" mt={6}>
              <Radio
                value="move"
                label={i18next.t('shorten.penaltiesMove')}
                description={[...new Set(movable.map((p) => `${p.day}/${p.toLaps}`))]
                  .map((k) => k.split('/'))
                  .map(([day, lap]) => i18next.t('shorten.penaltiesMoveHelp', { day, lap }))
                  .join(' ')}
              />
              <Radio
                value="self"
                label={i18next.t('shorten.penaltiesSelf')}
                description={i18next.t('shorten.penaltiesSelfHelp')}
              />
            </Stack>
          </Radio.Group>
        ) : (
          onCutLaps.length > 0 && <Text>{i18next.t('shorten.penaltiesSelfHelp')}</Text>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={() => props.onDone(null)}>
            {i18next.t('shorten.cancel')}
          </Button>
          <Button
            disabled={ask && why === null}
            onClick={() =>
              props.onDone({
                calledEarly: why === 'early',
                ...(why === 'early' && reason.trim() && { reason: reason.trim() }),
                ...(movable.length > 0 && penalties === 'move' && { movePenalties: true }),
              })
            }
          >
            {button}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
