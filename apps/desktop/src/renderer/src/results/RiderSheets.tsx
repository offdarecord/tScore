import { Alert, Button, Group, Kbd, Modal, NumberInput, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, RiderSheetsPlan, RiderSheetsRequest } from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';

/**
 * A rider's score sheet: their scores and the scan desk's photo of each card, as a PDF to print
 * for a rider who asks. Every rider's sheets are saved with Save results… (#551).
 */
export function RiderSheets(props: {
  /** A rider chosen from their row on Results: the dialog opens on them. */
  readonly number: number | null;
  /** Junior surnames as an initial, as the desk chose for saved results. */
  readonly juniorInitials: boolean;
  readonly onClose: () => void;
  readonly onSaved: (path: string) => void;
}) {
  const { t } = useTranslation();
  const [number, setNumber] = useState<number | ''>(props.number ?? '');
  // What the choice would print, kept with the choice it's for.
  const [planned, setPlanned] = useState<{ key: string; plan: RiderSheetsPlan | null } | null>(
    null,
  );
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  const juniorInitials = props.juniorInitials;
  const request: RiderSheetsRequest | null =
    typeof number === 'number' ? { number, juniorInitials } : null;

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

  const rider = plan?.rider;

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
          {plan?.provisional && (
            <Alert color="orange" role="status">
              {t('sheets.provisionalOne')}
            </Alert>
          )}
          {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}

          <Group justify="flex-end" wrap="wrap" gap="sm">
            <Group gap="sm">
              <Button
                variant="default"
                onClick={props.onClose}
                rightSection={<Kbd>{t('keys.esc')}</Kbd>}
              >
                {t('sheets.cancel')}
              </Button>
              <Button
                type="submit"
                loading={busy}
                disabled={!plan || plan.riders === 0}
                rightSection={<Kbd>{t('keys.enter')}</Kbd>}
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
