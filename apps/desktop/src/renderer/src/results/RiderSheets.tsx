import {
  Alert,
  Button,
  Group,
  Kbd,
  Modal,
  NumberInput,
  Radio,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, RiderSheetsPlan, RiderSheetsRequest } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';

type Mode = 'one' | 'every';

/**
 * Riders' score sheets: their scores and the scan desk's photo of each card, as a PDF to print
 * for a rider who asks (one rider), or for every rider at once.
 */
export function RiderSheets(props: {
  /** A rider chosen from their row on Results: the dialog opens on them. */
  readonly number: number | null;
  readonly classes: readonly string[];
  /** Junior surnames as an initial, as the desk chose for saved results. */
  readonly juniorInitials: boolean;
  readonly onClose: () => void;
  readonly onSaved: (path: string) => void;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('one');
  const [number, setNumber] = useState<number | ''>(props.number ?? '');
  const [scope, setScope] = useState<'all' | 'class'>('all');
  const [className, setClassName] = useState<string | null>(null);
  const [order, setOrder] = useState<'number' | 'class'>('number');
  // What the choice would print, kept with the choice it's for.
  const [planned, setPlanned] = useState<{ key: string; plan: RiderSheetsPlan | null } | null>(
    null,
  );
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  const juniorInitials = props.juniorInitials;
  const request: RiderSheetsRequest | null =
    mode === 'one'
      ? typeof number === 'number'
        ? { number, juniorInitials }
        : null
      : scope === 'class'
        ? className
          ? { className, order, juniorInitials }
          : null
        : { order, juniorInitials };

  // What the choice would print, as it changes.
  const key = JSON.stringify(request);
  const plan = planned?.key === key ? planned.plan : null;
  useEffect(() => {
    if (!request) return;
    let current = true;
    void window.tscore.riderSheetsPlan(request).then((r) => {
      if (!current) return;
      setPlanned({ key, plan: r.ok ? r.value : null });
      setError(r.ok ? null : r.error);
    });
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `request`
  }, [key]);

  async function save() {
    if (!request || !plan || busy) return;
    setBusy(true);
    setError(null);
    const r = await window.tscore.saveRiderSheets(request);
    setBusy(false);
    if (!r.ok) setError(r.error);
    else if (r.value) {
      props.onSaved(r.value);
      props.onClose();
    }
  }

  const rider = mode === 'one' ? plan?.rider : undefined;

  return (
    <Modal
      opened
      onClose={props.onClose}
      title={t('sheets.title')}
      size="lg"
      closeButtonProps={{ 'aria-label': t('sheets.close') }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Stack gap="md">
          <Text>{t('sheets.intro')}</Text>
          <SegmentedControl
            fullWidth
            value={mode}
            onChange={(v) => setMode(v as Mode)}
            data={[
              { value: 'one', label: t('sheets.one') },
              { value: 'every', label: t('sheets.every') },
            ]}
            aria-label={t('sheets.which')}
          />

          {mode === 'one' ? (
            <Stack gap="xs">
              <NumberInput
                label={t('sheets.number')}
                value={number}
                onChange={(v) => setNumber(typeof v === 'number' ? v : '')}
                min={1}
                allowDecimal={false}
                allowNegative={false}
                hideControls
                maw={200}
                size="md"
                data-autofocus
              />
              {rider && (
                <div>
                  <Text fw={700} fz="lg">
                    {rider.number} · {rider.name}
                  </Text>
                  <Text c="dimmed">
                    {[
                      rider.className,
                      rider.place && rider.placed > 0 && /\d/.test(rider.place)
                        ? t('sheets.placeOf', { place: rider.place, count: rider.placed })
                        : rider.place,
                      rider.total !== null ? t('sheets.points', { count: rider.total }) : '',
                      t('sheets.cardsIn', { count: rider.cards, expected: rider.expected }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </div>
              )}
              {rider?.nonCompetitive && (
                <Alert color="blue" role="status">
                  {t('sheets.nonCompetitive')}
                </Alert>
              )}
              {rider && rider.byHand.length > 0 && (
                <Alert color="blue" role="status">
                  {t('sheets.byHand', {
                    count: rider.byHand.length,
                    laps: rider.byHand
                      .map((l) =>
                        rider.multiDay
                          ? t('sheets.dayLap', { day: l.day, lap: l.lap })
                          : t('core.lap', { lap: l.lap }),
                      )
                      .join(', '),
                  })}
                </Alert>
              )}
            </Stack>
          ) : (
            <Stack gap="sm">
              <Radio.Group
                label={t('sheets.riders')}
                value={scope}
                onChange={(v) => setScope(v as 'all' | 'class')}
              >
                <Group mt={4}>
                  <Radio value="all" label={t('sheets.allClasses')} />
                  <Radio value="class" label={t('sheets.oneClass')} />
                </Group>
              </Radio.Group>
              {scope === 'class' && (
                <Select
                  label={t('sheets.class')}
                  data={[...props.classes]}
                  value={className}
                  onChange={setClassName}
                  allowDeselect={false}
                  maw={300}
                />
              )}
              <Radio.Group
                label={t('sheets.order')}
                value={order}
                onChange={(v) => setOrder(v as 'number' | 'class')}
              >
                <Group mt={4}>
                  <Radio value="number" label={t('sheets.byNumber')} />
                  <Radio value="class" label={t('sheets.byClass')} />
                </Group>
              </Radio.Group>
              {plan && (
                <Alert color="blue" role="status">
                  {plan.riders === 0
                    ? t('sheets.none')
                    : t('sheets.size', {
                        count: plan.riders,
                        pages: t('sheets.pages', { count: plan.pages }),
                        photos: t('sheets.photos', { count: plan.photos }),
                      })}
                </Alert>
              )}
            </Stack>
          )}

          {plan?.provisional && (
            <Alert color="orange" role="status">
              {mode === 'one' ? t('sheets.provisionalOne') : t('sheets.provisionalEvery')}
            </Alert>
          )}
          {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}

          <Group justify="flex-end" wrap="wrap" gap="sm">
            <Group gap="sm">
              <Button variant="default" onClick={props.onClose} rightSection={<Kbd>Esc</Kbd>}>
                {t('sheets.cancel')}
              </Button>
              <Button
                type="submit"
                loading={busy}
                disabled={!plan || plan.riders === 0}
                rightSection={<Kbd>Enter</Kbd>}
              >
                {t('sheets.save')}
              </Button>
            </Group>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
