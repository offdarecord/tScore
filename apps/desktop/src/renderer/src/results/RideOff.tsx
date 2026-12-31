import {
  Badge,
  Button,
  Group,
  Kbd,
  Modal,
  Paper,
  Radio,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { ordinal, type RideOffTie } from '@tscore/core';
import { useState, type FormEvent } from 'react';
import type { AppError, ResultsView, RideOffDecided } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import i18next, { coreT, dateLocaleNow } from '../i18n';

/**
 * Ride-offs (#437). Once every card is in, a podium place still level after every count-back
 * (the same total and the same number of 0s, 1s, 2s, 3s and 5s) needs a ride-off. A red banner
 * lists each one; the desk records who won, or leaves the place shared, with a reason. Mark
 * final waits until each is decided. Riders split by count-back never need one.
 */

/** What the dialog is deciding: a tie, recorded or left shared. */
export type RideOffAsk = { readonly tie: RideOffTie; readonly mode: 'record' | 'share' };

/** "2nd", in the results' own words. */
const place = (n: number) => coreT('core.place', ordinal(n), { count: n, ordinal: true });
const numberList = (numbers: readonly number[]) =>
  new Intl.ListFormat(dateLocaleNow(), { type: 'conjunction' }).format(numbers.map(String));

/** The red banner: one line per tie, each with Record ride-off and Leave place shared. */
export function RideOffBanner(props: {
  needed: readonly RideOffTie[];
  onAsk: (ask: RideOffAsk) => void;
}) {
  const { needed } = props;
  const first = needed[0];
  useHotkeys([['r', () => first && props.onAsk({ tie: first, mode: 'record' })]]);
  return (
    <Paper
      radius="md"
      p="md"
      component="section"
      aria-label={i18next.t('results.rideOffRegion')}
      style={{
        background: 'var(--ts-error-bg)',
        color: 'var(--ts-error-fg)',
        border: '2px solid var(--ts-error-ring)',
      }}
    >
      <Text fw={800} fz="xl">
        {i18next.t('results.rideOffTitle')}
      </Text>
      <Text>{i18next.t('results.rideOffHelp', { count: needed.length })}</Text>
      <Stack gap={0} mt="xs">
        {needed.map((tie, i) => (
          <Group
            key={`${tie.className}:${tie.numbers.join(',')}`}
            justify="space-between"
            wrap="wrap"
            gap="sm"
            py={8}
            style={{ borderTop: '1px solid var(--ts-error-line)' }}
          >
            <Text>
              <Text span fw={700}>
                {i18next.t('results.rideOffWhere', {
                  class: tie.className,
                  place: place(tie.place),
                })}
              </Text>{' '}
              {i18next.t('results.rideOffWho', {
                numbers: numberList(tie.numbers),
                total: tie.total,
              })}
            </Text>
            <Group gap="sm">
              <Button variant="default" onClick={() => props.onAsk({ tie, mode: 'share' })}>
                {i18next.t('results.rideOffShare')}
              </Button>
              <Button
                color="red"
                onClick={() => props.onAsk({ tie, mode: 'record' })}
                rightSection={i === 0 ? <Kbd>R</Kbd> : undefined}
              >
                {i18next.t('results.rideOffRecord')}
              </Button>
            </Group>
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}

/**
 * Record a ride-off (who won, or the finishing order for three or more) or leave the place
 * shared. Either way the desk says why: it is kept with the change in the event's history.
 */
export function RideOffDialog(props: {
  ask: RideOffAsk;
  /** The decision already recorded, when changing it. */
  was?: RideOffDecided | undefined;
  /** Each tied rider's name, by number, as the results show it. */
  names: ReadonlyMap<number, string>;
  onClose: () => void;
  onSaved: (view: ResultsView) => void;
}) {
  const { tie, mode } = props.ask;
  const [order, setOrder] = useState<number[]>(() =>
    props.was?.order ? [...props.was.order] : [...tie.numbers],
  );
  const [reason, setReason] = useState(props.was?.reason ?? '');
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);
  const two = tie.numbers.length === 2;
  /** A rider by name, as the desk knows them; their number if the name isn't to hand. */
  const who = (n: number) =>
    props.names.get(n) ?? i18next.t('results.rideOffNumber', { number: n });
  const nameList = (numbers: readonly number[]) =>
    new Intl.ListFormat(dateLocaleNow(), { type: 'conjunction' }).format(numbers.map(who));
  const sharing = mode === 'share';

  const pick = (winner: number) => setOrder([winner, ...tie.numbers.filter((n) => n !== winner)]);
  useHotkeys(
    two && !sharing ? tie.numbers.map((n, i) => [String(i + 1), () => pick(n)] as const) : [],
  );

  const move = (i: number, by: -1 | 1) =>
    setOrder((o) => {
      const next = [...o];
      const [n] = next.splice(i, 1);
      if (n !== undefined) next.splice(i + by, 0, n);
      return next;
    });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!reason.trim() || busy) return;
    setBusy(true);
    setError(null);
    const r = await window.tscore.recordRideOff({
      className: tie.className,
      numbers: tie.numbers,
      order: sharing ? null : order,
      reason,
    });
    setBusy(false);
    if (r.ok) props.onSaved(r.value);
    else setError(r.error);
  }

  const where = { class: tie.className, place: place(tie.place) };
  return (
    <Modal
      opened
      onClose={props.onClose}
      size="lg"
      title={
        <Text fw={700} fz="lg">
          {i18next.t(sharing ? 'results.rideOffShareTitle' : 'results.rideOffRecordTitle', where)}
        </Text>
      }
      closeButtonProps={{ 'aria-label': i18next.t('results.close') }}
    >
      <form onSubmit={(e) => void save(e)}>
        <Stack gap="md">
          <Text>
            {i18next.t(
              sharing
                ? 'results.rideOffShareHelp'
                : two
                  ? 'results.rideOffAsk'
                  : 'results.rideOffAskOrder',
              {
                names: nameList(tie.numbers),
                total: tie.total,
                count: tie.numbers.length,
                place: place(tie.place),
              },
            )}
          </Text>
          {!sharing && two && (
            <Radio.Group
              value={String(order[0])}
              onChange={(v) => pick(Number(v))}
              label={i18next.t('results.rideOffWinner')}
            >
              <Stack gap="xs" mt={4}>
                {tie.numbers.map((n, i) => (
                  <Radio.Card
                    key={n}
                    value={String(n)}
                    radius="md"
                    p="sm"
                    style={{
                      borderWidth: order[0] === n ? 2 : 1,
                      borderColor:
                        order[0] === n ? 'var(--ts-selected-outline)' : 'var(--ts-off-bg)',
                      background: order[0] === n ? 'var(--ts-selected-bg)' : undefined,
                    }}
                  >
                    <Group wrap="nowrap" gap="sm">
                      <Radio.Indicator />
                      <RiderWords number={n} name={props.names.get(n)} />
                      <Kbd>{i + 1}</Kbd>
                    </Group>
                  </Radio.Card>
                ))}
              </Stack>
            </Radio.Group>
          )}
          {!sharing && !two && (
            <Stack gap={6} role="group" aria-label={i18next.t('results.rideOffOrder')}>
              <Text fw={600} size="sm">
                {i18next.t('results.rideOffOrder')}
              </Text>
              {order.map((n, i) => (
                <Group key={n} wrap="nowrap" gap="sm">
                  <Text fw={700} w={56}>
                    {place(i + 1)}
                  </Text>
                  <RiderWords number={n} name={props.names.get(n)} />
                  <Button
                    size="compact-sm"
                    variant="default"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    aria-label={i18next.t('results.rideOffUpFor', { number: n })}
                  >
                    {i18next.t('results.rideOffUp')}
                  </Button>
                  <Button
                    size="compact-sm"
                    variant="default"
                    disabled={i === order.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={i18next.t('results.rideOffDownFor', { number: n })}
                  >
                    {i18next.t('results.rideOffDown')}
                  </Button>
                </Group>
              ))}
            </Stack>
          )}
          <TextInput
            label={i18next.t(sharing ? 'results.rideOffWhyShared' : 'results.rideOffHow')}
            description={i18next.t('results.rideOffKept')}
            placeholder={i18next.t(
              sharing ? 'results.rideOffWhySharedPlaceholder' : 'results.rideOffHowPlaceholder',
            )}
            required
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            data-autofocus={sharing || undefined}
          />
          <Text
            p="sm"
            style={{
              background: 'var(--ts-info-bg)',
              color: 'var(--ts-info-fg)',
              borderRadius: 'var(--mantine-radius-sm)',
            }}
          >
            {sharing
              ? i18next.t('results.rideOffSharedPreview', { place: place(tie.place) })
              : i18next.t('results.rideOffPreview', {
                  places: order
                    .map((n, i) =>
                      i18next.t('results.rideOffBecomes', {
                        name: who(n),
                        place: `${place(tie.place + i)}*`,
                      }),
                    )
                    .join(', '),
                })}
          </Text>
          {error && <ErrorAlert error={error} withHelp={false} />}
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={props.onClose}
              rightSection={<Kbd>{i18next.t('keys.esc')}</Kbd>}
            >
              {i18next.t('results.cancel')}
            </Button>
            <Button
              type="submit"
              loading={busy}
              disabled={!reason.trim()}
              rightSection={<Kbd>{i18next.t('keys.enter')}</Kbd>}
            >
              {i18next.t(sharing ? 'results.rideOffSaveShared' : 'results.rideOffSave')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** A rider in the dialog: number, then name (as on the results table). */
function RiderWords(props: { number: number; name: string | undefined }) {
  return (
    <Text style={{ flex: 1 }}>
      <Text span fw={700} mr={12}>
        {props.number}
      </Text>
      {props.name ?? ''}
    </Text>
  );
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocaleNow(), { hour: 'numeric', minute: '2-digit' });

/**
 * Under a class's table: each ride-off recorded (or place left shared), with its reason, and
 * Change and Undo. Undo makes the riders level again, so the banner asks once more.
 */
export function RideOffDecisions(props: {
  decided: readonly RideOffDecided[];
  /** Results are final: nothing can change. */
  locked: boolean;
  onChange: (ask: RideOffAsk, was: RideOffDecided) => void;
  onUndone: (view: ResultsView) => void;
  onError: (error: AppError) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  if (props.decided.length === 0) return null;

  async function undo(d: RideOffDecided) {
    const key = d.numbers.join(',');
    setBusy(key);
    const r = await window.tscore.clearRideOff(d.className, d.numbers);
    setBusy(null);
    if (r.ok) props.onUndone(r.value);
    else props.onError(r.error);
  }

  return (
    <Stack gap={6} mt="sm">
      {props.decided.map((d) => {
        const tie: RideOffTie = {
          className: d.className,
          numbers: d.numbers,
          place: d.place,
          total: d.total,
        };
        const words = i18next.t(
          d.order === null ? 'results.rideOffSharedAt' : 'results.rideOffRecordedAt',
          {
            time: time(d.at),
            reason: d.reason,
            numbers: numberList(d.numbers),
          },
        );
        return (
          <Group
            key={d.numbers.join(',')}
            wrap="wrap"
            gap="sm"
            p="xs"
            bg="var(--ts-muted-bg)"
            style={{ borderRadius: 'var(--mantine-radius-sm)' }}
          >
            <Text size="sm" style={{ flex: 1, minWidth: 240 }}>
              {words}
            </Text>
            {!props.locked && (
              <>
                <Button
                  size="compact-md"
                  variant="default"
                  onClick={() =>
                    props.onChange({ tie, mode: d.order === null ? 'share' : 'record' }, d)
                  }
                >
                  {i18next.t('results.rideOffChange')}
                </Button>
                <Button
                  size="compact-md"
                  variant="default"
                  loading={busy === d.numbers.join(',')}
                  onClick={() => void undo(d)}
                >
                  {i18next.t('results.rideOffUndo')}
                </Button>
              </>
            )}
          </Group>
        );
      })}
    </Stack>
  );
}

/** A tied rider's row: a red edge on the left, as well as the tint, so it isn't colour alone. */
export const TIED_ROW = { boxShadow: 'inset 4px 0 var(--ts-error-ring)' } as const;

/** The small red tag beside a tied rider's place, and on the class's tab. */
export function RideOffTag() {
  return (
    <Badge color="red" variant="filled" size="sm" ml={6} radius="sm">
      {i18next.t('results.rideOffTag')}
    </Badge>
  );
}
