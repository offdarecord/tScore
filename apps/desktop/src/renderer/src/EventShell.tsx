import { Box, Button, Stack, Text, VisuallyHidden } from '@mantine/core';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { EntryListFile, OpenEvent } from '../../shared/ipc';
import { ManualEntry, type CardToEnter } from './cards/ManualEntry';
import { MissingCardTypes } from './cards/MissingCardTypes';
import { PreEventCheck } from './check/PreEventCheck';
import { useBeforeEvent } from './check/useBeforeEvent';
import { OnCourse } from './course/OnCourse';
import { Progress } from './course/Progress';
import { CardLabels } from './labels/CardLabels';
import { Results } from './results/Results';
import { ReviewQueue } from './scan/ReviewQueue';
import { ReviewCountBadge, useReviewCount } from './scan/ReviewCount';
import { ScanDesk } from './scan/ScanDesk';
import { formatDate } from './format';
import { ImportRiders } from './riders/ImportRiders';
import { Riders } from './riders/Riders';
import { BackupCard } from './setup/BackupCard';
import { LogosCard } from './setup/LogosCard';
import { SetupForm } from './setup/SetupForm';
import { BackButton } from './BackButton';

/** The event screens that exist so far. */
export type EventPage =
  | { readonly name: 'setup' }
  | { readonly name: 'riders'; readonly justImported?: number }
  | { readonly name: 'import'; readonly file: EntryListFile }
  | { readonly name: 'check' }
  | { readonly name: 'labels' }
  | { readonly name: 'scan' }
  /** card: open one on Manual entry, as the Review queue does for a card not read (#207). */
  | { readonly name: 'manual'; readonly card?: CardToEnter }
  /** reviewed: open on the cards already reviewed, as Results does (#634). */
  | { readonly name: 'review'; readonly reviewed?: true }
  | { readonly name: 'progress' }
  | { readonly name: 'course' }
  | { readonly name: 'results' };

interface Props {
  readonly event: OpenEvent;
  readonly page: EventPage;
  readonly onChange: (event: OpenEvent) => void;
  readonly onNavigate: (page: EventPage) => void;
  /** Set up a new card type from one photo (#186), offered by the scan desk. */
  readonly onSetUpCard?: () => void;
  /** Camera setup (#277), for this camera (its device id) or none chosen yet. */
  readonly onCameraSetup?: (camera?: string) => void;
}

/** The event's side navigation, for the AppShell navbar. */
export function EventNav(props: {
  event: OpenEvent;
  page: EventPage;
  onClose: () => void;
  onNavigate: (page: EventPage) => void;
}) {
  const { event, page, onClose, onNavigate } = props;
  const { setup } = event;
  const { t } = useTranslation();
  const date = setup.days[0]?.date;
  const waiting = useReviewCount(event);
  const before = useBeforeEvent(event);
  return (
    <Stack gap={2} component="nav" aria-label={t('nav.label')}>
      <BackButton onBack={onClose} />
      <Box pt="xs" px="sm" pb={4}>
        <Text fw={700} size="lg">
          {setup.event.name}
        </Text>
        <Text size="sm" c="dimmed">
          {setup.event.code}
          {date ? ` · ${formatDate(date)}` : ''}
        </Text>
      </Box>
      <NavHeading>{t('nav.before')}</NavHeading>
      <NavGroup>
        <NavLink
          label={t('nav.setup')}
          done={before.setup}
          current={page.name === 'setup'}
          onClick={() => onNavigate({ name: 'setup' })}
        />
        <NavLink
          label={t('nav.riders')}
          note={event.riders ? String(event.riders) : undefined}
          done={before.riders}
          current={page.name === 'riders' || page.name === 'import'}
          onClick={() => onNavigate({ name: 'riders' })}
        />
        <NavLink
          label={t('nav.labels')}
          below={before.toPrint > 0 ? t('nav.toPrint', { count: before.toPrint }) : undefined}
          done={before.labels}
          current={page.name === 'labels'}
          onClick={() => onNavigate({ name: 'labels' })}
        />
        <NavLink
          label={t('nav.check')}
          current={page.name === 'check'}
          onClick={() => onNavigate({ name: 'check' })}
        />
      </NavGroup>
      <NavHeading>{t('nav.onTheDay')}</NavHeading>
      <NavGroup>
        <NavLink
          label={t('nav.scan')}
          current={page.name === 'scan'}
          onClick={() => onNavigate({ name: 'scan' })}
        />
        <NavLink
          label={t('nav.manual')}
          current={page.name === 'manual'}
          onClick={() => onNavigate({ name: 'manual' })}
        />
        <NavLink
          label={t('nav.review')}
          {...(waiting > 0 && {
            name: t('nav.reviewWaiting', { count: waiting }),
            badge: <ReviewCountBadge count={waiting} />,
          })}
          current={page.name === 'review'}
          onClick={() => onNavigate({ name: 'review' })}
        />
        <NavLink
          label={t('nav.progress')}
          current={page.name === 'progress'}
          onClick={() => onNavigate({ name: 'progress' })}
        />
        <NavLink
          label={t('nav.course')}
          current={page.name === 'course'}
          onClick={() => onNavigate({ name: 'course' })}
        />
        <NavLink
          label={t('nav.results')}
          current={page.name === 'results'}
          onClick={() => onNavigate({ name: 'results' })}
        />
      </NavGroup>
    </Stack>
  );
}

/**
 * A section heading: structure, not a page. It sits further left than its pages, with wider
 * letter spacing and a divider above, so it doesn't read as one more menu item.
 */
function NavHeading({ children }: { children: string }) {
  return (
    <Text
      size="xs"
      fw={700}
      c="dimmed"
      tt="uppercase"
      lts="0.08em"
      mt="md"
      mb={4}
      px={4}
      pt="sm"
      style={{
        borderTop: '1px solid light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))',
      }}
    >
      {children}
    </Text>
  );
}

/** A section's pages, set in from its heading. */
function NavGroup({ children }: { children: React.ReactNode }) {
  return (
    <Stack gap={2} pl={10}>
      {children}
    </Stack>
  );
}

function NavLink(props: {
  label: string;
  current: boolean;
  /** Said at the link's right: how many riders. */
  note?: string | undefined;
  /** Said under the link's words, where there's room in every language: "12 to print". */
  below?: string | undefined;
  /** This step before the event is done: a tick. */
  done?: boolean;
  /** The link's full name for a screen reader, when it shows a badge. */
  name?: string;
  /** Drawn at the link's right instead of the note, e.g. the Review queue's red count. */
  badge?: React.ReactNode;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const done = props.done && <VisuallyHidden> {t('nav.done')}</VisuallyHidden>;
  const button = (
    <Button
      variant={props.current ? 'light' : 'subtle'}
      {...(!props.current && { color: 'dark' })}
      justify="space-between"
      fullWidth
      {...(props.below && { h: 'auto', py: 'xs' })}
      {...(props.current && { 'aria-current': 'page' as const })}
      {...(props.name && { 'aria-label': props.name })}
      rightSection={
        props.note ? (
          <Text size="sm" c="dimmed" mr={8}>
            {props.note}
            {done}
          </Text>
        ) : undefined
      }
      onClick={props.onClick}
    >
      {props.below ? (
        <Box component="span" ta="left">
          {props.label}{' '}
          <Text span display="block" size="xs" c="dimmed">
            {props.below}
          </Text>
        </Box>
      ) : (
        <>
          {props.label}
          {!props.note && done}
        </>
      )}
    </Button>
  );
  // The badge sits over the link, not inside it: the link's name ("Review queue, 21 waiting")
  // then holds all its visible words, and a click on the badge still reaches the link. The
  // wrapper is always there, so the link isn't rebuilt (and loses focus) when the count shows.
  return (
    <Box pos="relative">
      {button}
      {props.done && (
        // In the button's own padding, so a long name (French) keeps its room.
        <Text
          aria-hidden
          c="var(--ts-ok-fg)"
          size="sm"
          fw={700}
          pos="absolute"
          right={2}
          top="50%"
          style={{ transform: 'translateY(-50%)', pointerEvents: 'none' }}
        >
          ✓
        </Text>
      )}
      {props.badge && (
        <Box
          aria-hidden
          pos="absolute"
          right={10}
          top="50%"
          style={{ transform: 'translateY(-50%)', pointerEvents: 'none' }}
        >
          {props.badge}
        </Box>
      )}
    </Box>
  );
}

/** Pages that say when a card type the event accepts isn't on this laptop (#150). */
const CARD_PAGES: readonly EventPage['name'][] = ['setup', 'check', 'scan', 'manual', 'review'];

/** The open event's main area. */
export function EventMain(props: Props) {
  const { event, page, onNavigate } = props;
  // A card type imported from the notice: the page below loads the card types again.
  const [imported, setImported] = useState(0);
  if (!CARD_PAGES.includes(page.name)) return <EventPageMain {...props} />;
  return (
    <>
      {/* Keyed by page, so a note about an import stays on the page it was made on (#229). */}
      <MissingCardTypes
        key={page.name}
        event={event}
        onImported={() => setImported((n) => n + 1)}
        {...(page.name !== 'manual' && { onManualEntry: () => onNavigate({ name: 'manual' }) })}
      />
      <Fragment key={imported}>
        <EventPageMain {...props} />
      </Fragment>
    </>
  );
}

function EventPageMain({ event, page, onChange, onNavigate, onSetUpCard, onCameraSetup }: Props) {
  if (page.name === 'manual') {
    return <ManualEntry event={event} {...(page.card && { open: page.card })} />;
  }
  if (page.name === 'scan') {
    return (
      <ScanDesk
        event={event}
        {...(onSetUpCard && { onSetUpCard })}
        {...(onCameraSetup && { onCameraSetup })}
        onEventSetup={() => onNavigate({ name: 'setup' })}
        onManualEntry={(card) => onNavigate(card ? { name: 'manual', card } : { name: 'manual' })}
      />
    );
  }
  if (page.name === 'review') {
    return (
      <ReviewQueue
        event={event}
        showReviewed={page.reviewed === true}
        onManualEntry={(card) => onNavigate(card ? { name: 'manual', card } : { name: 'manual' })}
      />
    );
  }
  if (page.name === 'labels') {
    // A new object, so the side menu's count of labels left to print is worked out again.
    return <CardLabels event={event} onPrinted={() => onChange({ ...event })} />;
  }
  if (page.name === 'check') {
    return (
      <PreEventCheck
        event={event}
        onFix={(fix) =>
          onNavigate({ name: fix === 'backup' ? 'setup' : fix === 'labels' ? 'labels' : fix })
        }
        {...(onCameraSetup && { onCameraSetup: () => onCameraSetup() })}
      />
    );
  }
  if (page.name === 'progress') {
    return <Progress event={event} onStillOnCourse={() => onNavigate({ name: 'course' })} />;
  }
  if (page.name === 'course') {
    return <OnCourse event={event} onCloseEvent={() => onNavigate({ name: 'results' })} />;
  }
  if (page.name === 'results') {
    return (
      <Results event={event} onReviewed={() => onNavigate({ name: 'review', reviewed: true })} />
    );
  }
  if (page.name === 'riders') {
    return (
      <Riders
        event={event}
        justImported={page.justImported}
        onImport={(file) => onNavigate({ name: 'import', file })}
        onLabels={() => onNavigate({ name: 'labels' })}
        onEventChange={onChange}
      />
    );
  }
  if (page.name === 'import') {
    return (
      <ImportRiders
        setup={event.setup}
        onImport={(choices) => window.tscore.importRiders(choices)}
        file={page.file}
        onCancel={() => onNavigate({ name: 'riders' })}
        onImported={(next, count) => {
          onChange(next);
          onNavigate({ name: 'riders', justImported: count });
        }}
      />
    );
  }
  return (
    <Stack gap="lg">
      <SetupForm
        key={event.folder}
        mode="edit"
        setup={event.setup}
        ridersByClass={event.ridersByClass}
        onSave={async (setup, shorten) => {
          const r = await window.tscore.updateSetup(setup, shorten);
          if (r.ok) onChange(r.value);
          return r;
        }}
        {...(onSetUpCard && { onSetUpCard })}
      />
      <LogosCard event={event} />
      <BackupCard event={event} />
    </Stack>
  );
}
