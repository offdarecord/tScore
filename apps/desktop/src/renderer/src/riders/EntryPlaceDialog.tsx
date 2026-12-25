import { Alert, Button, Group, Loader, Modal, Radio, Skeleton, Stack, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AppError,
  EntryListFile,
  EntryPlaceEvent,
  EntryPlaceState,
} from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { formatDate } from '../format';

type Step =
  | { readonly kind: 'loading' }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'signedOut' }
  | { readonly kind: 'signingIn' }
  | { readonly kind: 'events'; readonly events: readonly EntryPlaceEvent[] }
  | { readonly kind: 'reading' };

/**
 * Import riders from Entry Place (ADR 0017, #58): sign in through the browser, pick the event,
 * and its riders go to the same Import riders screen as an entry list file would. For a new event
 * (#339), `onEvent` gets the event itself, whose details fill in the form.
 */
export function EntryPlaceDialog(
  props: { readonly onClose: () => void } & (
    | { readonly onImport: (file: EntryListFile) => void }
    | { readonly onEvent: (event: EntryPlaceEvent) => void }
  ),
) {
  const forNewEvent = 'onEvent' in props;
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>({ kind: 'loading' });
  const [chosen, setChosen] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  async function listEvents() {
    setStep({ kind: 'loading' });
    const r = await window.tscore.entryPlaceEvents();
    if (r.ok) {
      setStep({ kind: 'events', events: r.value });
      setChosen((c) => (r.value.some((e) => e.id === c) ? c : (r.value[0]?.id ?? null)));
    } else {
      setError(r.error);
      setStep(await stepFor(await window.tscore.entryPlaceState()));
    }
  }

  async function stepFor(state: EntryPlaceState): Promise<Step> {
    if (!state.available) return { kind: 'unavailable' };
    return state.signedIn ? { kind: 'loading' } : { kind: 'signedOut' };
  }

  useEffect(() => {
    void (async () => {
      const next = await stepFor(await window.tscore.entryPlaceState());
      if (next.kind === 'loading') await listEvents();
      else setStep(next);
    })();
    // Once, when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn() {
    setError(null);
    setStep({ kind: 'signingIn' });
    const r = await window.tscore.entryPlaceSignIn();
    if (!r.ok) {
      setError(r.error);
      setStep({ kind: 'signedOut' });
    } else if (r.value) await listEvents();
    else setStep({ kind: 'signedOut' });
  }

  async function signOut() {
    setError(null);
    const r = await window.tscore.entryPlaceSignOut();
    if (!r.ok) setError(r.error);
    setChosen(null);
    setStep({ kind: 'signedOut' });
  }

  async function choose() {
    if (!chosen || step.kind !== 'events') return;
    if ('onEvent' in props) {
      const event = step.events.find((e) => e.id === chosen);
      if (event) props.onEvent(event);
      return;
    }
    setError(null);
    setStep({ kind: 'reading' });
    const r = await window.tscore.entryPlaceEntrants(chosen);
    if (r.ok) props.onImport(r.value);
    else {
      setError(r.error);
      await listEvents();
    }
  }

  const close = () => {
    if (step.kind === 'signingIn') void window.tscore.entryPlaceCancelSignIn();
    props.onClose();
  };

  return (
    <Modal
      opened
      onClose={close}
      title={t(forNewEvent ? 'entryPlace.newTitle' : 'entryPlace.title')}
      size="lg"
      closeButtonProps={{ 'aria-label': t('riders.close') }}
    >
      <Stack gap="md">
        {error && <ErrorAlert error={error} withHelp={false} onClose={() => setError(null)} />}

        {step.kind === 'loading' && <EventsComing />}
        {step.kind === 'reading' && (
          <Group gap="sm" role="status">
            <Loader size="sm" />
            <Text>{t('entryPlace.reading')}</Text>
          </Group>
        )}

        {step.kind === 'unavailable' && (
          <Alert color="yellow" title={t('entryPlace.unavailableTitle')}>
            {t('entryPlace.unavailable')}
          </Alert>
        )}

        {(step.kind === 'signedOut' || step.kind === 'signingIn') && (
          <>
            <Text>{t('entryPlace.signInIntro')}</Text>
            {step.kind === 'signingIn' && (
              <Group gap="sm" role="status">
                <Loader size="sm" />
                <Text>{t('entryPlace.waiting')}</Text>
              </Group>
            )}
          </>
        )}

        {step.kind === 'events' &&
          (step.events.length === 0 ? (
            <Text>{t('entryPlace.noEvents')}</Text>
          ) : (
            <Radio.Group
              className="ts-appear"
              label={t('entryPlace.chooseEvent')}
              value={chosen}
              onChange={setChosen}
            >
              <Stack gap="sm" mt="xs">
                {step.events.map((e) => (
                  <Radio
                    key={e.id}
                    value={e.id}
                    label={e.name}
                    description={[
                      e.startDate === e.endDate
                        ? formatDate(e.startDate)
                        : t('entryPlace.dates', {
                            from: formatDate(e.startDate),
                            to: formatDate(e.endDate),
                          }),
                      e.organisation,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  />
                ))}
              </Stack>
            </Radio.Group>
          ))}

        <Group justify="space-between">
          <Group gap="sm">
            {step.kind === 'events' && (
              <Button variant="subtle" onClick={() => void signOut()}>
                {t('entryPlace.signOut')}
              </Button>
            )}
          </Group>
          <Group gap="sm">
            <Button variant="default" onClick={close}>
              {t('entryPlace.cancel')}
            </Button>
            {(step.kind === 'signedOut' || step.kind === 'signingIn') && (
              <Button loading={step.kind === 'signingIn'} onClick={() => void signIn()}>
                {t('entryPlace.signIn')}
              </Button>
            )}
            {step.kind === 'events' && step.events.length > 0 && (
              <Button disabled={!chosen} onClick={() => void choose()}>
                {t(forNewEvent ? 'entryPlace.useEvent' : 'entryPlace.import')}
              </Button>
            )}
          </Group>
        </Group>
        <Text size="sm" c="dimmed">
          {t('entryPlace.privacy')}
        </Text>
      </Stack>
    </Modal>
  );
}

/**
 * Waiting on the internet: grey shapes where the events will be, so nothing jumps when they come.
 * Only for waits like this one; tScore's own screens open too quickly to need it.
 */
function EventsComing() {
  const { t } = useTranslation();
  return (
    <div role="status">
      <Text>{t('entryPlace.loading')}</Text>
      <Stack gap="sm" mt="xs" className="ts-appear-late" aria-hidden>
        {['60%', '45%', '55%'].map((width) => (
          <Group key={width} gap="sm" wrap="nowrap" align="flex-start">
            <Skeleton circle height={20} />
            <Stack gap={8} flex={1} py={4}>
              <Skeleton height={16} width={width} />
              <Skeleton height={14} width="35%" />
            </Stack>
          </Group>
        ))}
      </Stack>
    </div>
  );
}
