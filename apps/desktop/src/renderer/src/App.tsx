import {
  Alert,
  Anchor,
  AppShell,
  Button,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  isTestTrialEvent,
  newEventSetup,
  withTestTrialPeople,
  type EventSetup,
} from '@tscore/core';
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AppInfo,
  EntryListFile,
  EntryPlaceEvent,
  OpenEvent,
  Place,
  WelcomeState,
} from '../../shared/ipc';
import { CameraSetup } from './camera/CameraSetup';
import { CardTypes } from './cards/CardTypes';
import { CardTypesBroughtNote } from './cards/CardTypesBroughtNote';
import { CardFromPhoto } from './cards/CardFromPhoto';
import { DisplayMenu } from './DisplayMenu';
import { EventMain, EventNav, type EventPage } from './EventShell';
import { today } from './format';
import { HelpButton, HelpProvider, useHelp } from './help/Help';
import { HelpPanel } from './help/HelpPanel';
import { HELP_TOPICS } from './help/topics';
import { TestTrialReminder, Welcome } from './Welcome';
import type { HelpTopicName } from './help/topics';
import { Home } from './Home';
import { ManageEvents, type ManageAction } from './manage/ManageEvents';
import { serviceName } from './manage/MoveEvents';
import { ImportRiders } from './riders/ImportRiders';
import { Series } from './series/Series';
import { SetupForm } from './setup/SetupForm';
import { ReportProblem } from './ReportProblem';
import { SuggestFeature } from './SuggestFeature';
import { UnsavedProvider, useLeave } from './unsaved';
import { UpdateAbout, UpdatesByEmail } from './Updates';

type Screen =
  | { kind: 'home' }
  /** A new event; `setup` keeps what was entered when the desk comes back from the list. */
  | { kind: 'new'; setup?: EventSetup; entryPlace?: EntryPlaceEvent }
  /** A new event from its entry list (#379): the import screen, before the event is made. */
  | {
      kind: 'newFromList';
      setup: EventSetup;
      file: EntryListFile;
      entryPlace?: EntryPlaceEvent;
    }
  | { kind: 'series' }
  | { kind: 'cardTypes' }
  /** A card type from one photo (#186); back to Card types, or to the event it was offered from. */
  | { kind: 'cardFromPhoto'; back?: Screen }
  | { kind: 'manage'; preselect?: string[]; action?: ManageAction }
  /** Camera setup (#277): from Home, or offered by the desk or the pre-event check. */
  | { kind: 'cameraSetup'; camera?: string; back?: Screen }
  | { kind: 'event'; event: OpenEvent; page: EventPage };

export function App() {
  return (
    <HelpProvider>
      <UnsavedProvider>
        <Shell />
      </UnsavedProvider>
    </HelpProvider>
  );
}

/** The screen's name for a feature suggestion: never the event's name or anything in it. */
const SCREEN_NAMES: Record<EventPage['name'], string> = {
  setup: 'Event setup',
  riders: 'Riders',
  import: 'Import review',
  check: 'Pre-event check',
  labels: 'Card labels',
  scan: 'Scan desk',
  manual: 'Manual entry',
  review: 'Review queue',
  progress: 'Progress',
  course: 'Still on course',
  results: 'Results',
};
const screenName = (s: Screen) =>
  s.kind === 'home'
    ? 'Home'
    : s.kind === 'new'
      ? 'New event'
      : s.kind === 'newFromList'
        ? 'Import review'
        : s.kind === 'series'
          ? 'Series points'
          : s.kind === 'manage'
            ? 'Manage events'
            : s.kind === 'cardTypes'
              ? 'Card types'
              : s.kind === 'cardFromPhoto'
                ? 'Card type from a photo'
                : s.kind === 'cameraSetup'
                  ? 'Camera setup'
                  : SCREEN_NAMES[s.page.name];

/** The guide page for the screen in front of the desk. */
function topicFor(screen: Screen): HelpTopicName {
  if (screen.kind === 'home') return 'home';
  if (screen.kind === 'new') return 'newEvent';
  if (screen.kind === 'newFromList') return 'import';
  if (screen.kind === 'series') return 'series';
  if (screen.kind === 'manage') return 'home';
  if (screen.kind === 'cardTypes') return 'cardTypes';
  if (screen.kind === 'cardFromPhoto') return 'cardTypes';
  if (screen.kind === 'cameraSetup') return 'cameraSetup';
  return screen.page.name;
}

function Shell() {
  const help = useHelp();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const { t } = useTranslation();
  const [aboutOpen, about] = useDisclosure(false);
  const [suggestOpen, suggest] = useDisclosure(false);
  const [reportOpen, report] = useDisclosure(false);
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  /** Events whose "saved in a synced folder" warning the desk dismissed this session. */
  const [syncedSeen, setSyncedSeen] = useState<ReadonlySet<string>>(new Set());
  /** The first-run welcome and the test-trial reminder (#156). */
  const [welcome, setWelcome] = useState<WelcomeState | null>(null);

  useEffect(() => {
    void window.tscore.getAppInfo().then(setInfo);
    // After a window reload the event is still open in the main process: go back to it.
    void window.tscore.currentEvent().then((event) => {
      if (event) setScreen({ kind: 'event', event, page: { name: 'setup' } });
    });
  }, []);

  const eventName = screen.kind === 'event' ? screen.event.setup.event.name : null;
  const eventFolder = screen.kind === 'event' ? screen.event.folder : null;
  // Asked again as each event opens: a passed test trial stops the reminder (#156).
  useEffect(() => {
    void window.tscore.welcomeState().then(setWelcome);
  }, [eventFolder]);
  useEffect(() => {
    document.title = eventName ? t('app.windowTitle', { event: eventName }) : t('app.name');
  }, [eventName, t]);

  /** Show the event: a newly opened one at its setup, the same one on the page it's on. */
  const open = (event: OpenEvent) =>
    setScreen((s) => ({
      kind: 'event',
      event,
      page: s.kind === 'event' && s.event.folder === event.folder ? s.page : { name: 'setup' },
    }));
  // Leaving a screen with unsaved changes asks first (#152).
  const leave = useLeave();
  const navigate = (page: EventPage) => {
    const go = () => setScreen((s) => (s.kind === 'event' ? { ...s, page } : s));
    // The page already shown isn't left.
    if (screen.kind === 'event' && screen.page.name === page.name) go();
    else leave(go);
  };
  const toHome = () => void window.tscore.closeEvent().then(() => setScreen({ kind: 'home' }));
  const closeEvent = () => leave(toHome);

  return (
    <AppShell
      header={{ height: 60 }}
      {...(screen.kind === 'event' && { navbar: { width: 260, breakpoint: 0 } })}
      aside={{
        width: { base: 380, lg: 460 },
        breakpoint: 0,
        collapsed: { desktop: help.history.length === 0, mobile: help.history.length === 0 },
      }}
      padding="lg"
    >
      <AppShell.Header>
        <Group h="100%" px="lg" justify="space-between">
          <Title order={1} size="h3">
            {t('app.name')}
          </Title>
          <Group gap="xs">
            <DisplayMenu />
            <HelpButton topic={topicFor(screen)} />
            <Button variant="subtle" onClick={about.open}>
              {t('app.about')}
            </Button>
          </Group>
        </Group>
      </AppShell.Header>

      {/* The sidebar scrolls on a short screen, so Results is never out of reach. */}
      {screen.kind === 'event' && (
        <AppShell.Navbar p="sm" style={{ overflowY: 'auto' }}>
          <EventNav
            event={screen.event}
            page={screen.page}
            onClose={closeEvent}
            onNavigate={navigate}
          />
        </AppShell.Navbar>
      )}

      <AppShell.Main>
        {screen.kind === 'home' && (
          <Home
            info={info}
            onNew={() => setScreen({ kind: 'new' })}
            onSeries={() => setScreen({ kind: 'series' })}
            onCardTypes={() => setScreen({ kind: 'cardTypes' })}
            onCameraSetup={() => setScreen({ kind: 'cameraSetup' })}
            onManage={(preselect, action) =>
              setScreen({
                kind: 'manage',
                ...(preselect && { preselect }),
                ...(action && { action }),
              })
            }
            onOpened={open}
          />
        )}
        {screen.kind === 'series' && <Series onBack={() => setScreen({ kind: 'home' })} />}
        {screen.kind === 'cardTypes' && (
          <CardTypes
            onBack={() => setScreen({ kind: 'home' })}
            onPhoto={() => setScreen({ kind: 'cardFromPhoto' })}
          />
        )}
        {screen.kind === 'cardFromPhoto' && (
          <CardFromPhoto
            onBack={() => setScreen(screen.back ?? { kind: 'cardTypes' })}
            {...(screen.back?.kind === 'event' && {
              backTo: t(
                screen.back.page.name === 'setup' ? 'photo.backToSetup' : 'photo.backToScanDesk',
              ),
            })}
          />
        )}
        {screen.kind === 'cameraSetup' && (
          <CameraSetup
            onBack={() => setScreen(screen.back ?? { kind: 'home' })}
            backTo={t(
              screen.back?.kind === 'event'
                ? screen.back.page.name === 'scan'
                  ? 'cameraSetup.backDesk'
                  : 'cameraSetup.backCheck'
                : 'cameraSetup.backHome',
            )}
            {...(screen.camera && { camera: screen.camera })}
          />
        )}
        {screen.kind === 'manage' && (
          <ManageEvents
            {...(screen.preselect && { preselect: screen.preselect })}
            {...(screen.action && { action: screen.action })}
            onBack={() => setScreen({ kind: 'home' })}
          />
        )}
        {screen.kind === 'new' && (
          <SetupForm
            mode="new"
            setup={screen.setup ?? newEventSetup(today())}
            {...(screen.entryPlace && { entryPlace: screen.entryPlace })}
            onStartFromList={async (setup, entryPlace, from) => {
              const r =
                from === 'entryPlace' && entryPlace
                  ? await window.tscore.entryPlaceEntrants(entryPlace.id, true)
                  : await window.tscore.chooseEntryList(true);
              if (r.ok && r.value)
                setScreen({
                  kind: 'newFromList',
                  setup,
                  file: r.value,
                  ...(entryPlace && { entryPlace }),
                });
              return r;
            }}
            onSave={async (entered) => {
              // A Test trial comes with its observers and officials filled in (#166).
              const setup = isTestTrialEvent(entered.event.name)
                ? withTestTrialPeople(entered)
                : entered;
              const r = await window.tscore.createEvent(setup);
              if (r.ok) open(r.value);
              return r;
            }}
            // Saved from the question, the new event is created, then closed as asked.
            onCancel={() => leave(toHome)}
          />
        )}
        {screen.kind === 'newFromList' && (
          <ImportRiders
            newEvent
            setup={{ ...screen.setup, classes: [] }}
            file={screen.file}
            onImport={(choices) =>
              window.tscore.createEventFromList({ ...screen.setup, classes: [] }, choices)
            }
            onCancel={() =>
              setScreen({
                kind: 'new',
                setup: screen.setup,
                ...(screen.entryPlace && { entryPlace: screen.entryPlace }),
              })
            }
            // Made: on to Event setup, for the sections and laps of the list's classes.
            onImported={(event) => open(event)}
          />
        )}
        {screen.kind === 'event' &&
          screen.event.syncedBy &&
          !syncedSeen.has(screen.event.folder) && (
            <Alert
              color="orange"
              mb="lg"
              title={t('eventSynced.title', { service: serviceName(screen.event.syncedBy) })}
              withCloseButton
              closeButtonLabel={t('eventSynced.dismiss')}
              onClose={() => setSyncedSeen((s) => new Set([...s, screen.event.folder]))}
            >
              {t('eventSynced.body', { service: serviceName(screen.event.syncedBy) })}
            </Alert>
          )}
        {screen.kind === 'event' && screen.event.cardTypesBrought && (
          <CardTypesBroughtNote key={screen.event.folder} brought={screen.event.cardTypesBrought} />
        )}
        {screen.kind === 'event' &&
          screen.page.name === 'setup' &&
          welcome?.remindTestTrial &&
          !isTestTrialEvent(screen.event.setup.event.name) && (
            <TestTrialReminder
              onStop={() => setWelcome((w) => w && { ...w, remindTestTrial: false })}
            />
          )}
        {screen.kind === 'event' && (
          <EventMain
            event={screen.event}
            page={screen.page}
            onChange={open}
            onNavigate={navigate}
            onSetUpCard={() => leave(() => setScreen({ kind: 'cardFromPhoto', back: screen }))}
            onCameraSetup={(camera) =>
              leave(() =>
                setScreen({ kind: 'cameraSetup', back: screen, ...(camera && { camera }) }),
              )
            }
          />
        )}
      </AppShell.Main>

      <AppShell.Aside aria-label={t('app.helpPanel')}>
        <HelpPanel />
      </AppShell.Aside>

      <Modal
        opened={aboutOpen}
        onClose={about.close}
        title={t('app.aboutTitle')}
        closeButtonProps={{ 'aria-label': t('app.close') }}
        size="xl"
      >
        {/* Two columns, so About fits a 1366 × 768 laptop without scrolling (#388). */}
        <SimpleGrid cols={2} spacing="xl">
          <Stack gap="lg">
            <Stack gap={2}>
              <Title order={2} size="h3">
                {t('app.name')}
              </Title>
              <Text size="sm">{t('app.version', { version: info?.version ?? '…' })}</Text>
              <Text size="sm" fs="italic" c="dimmed">
                {t('app.tagline')}
              </Text>
            </Stack>

            <AboutSection title={t('app.aboutUpdates')}>
              <UpdateAbout />
              <UpdatesByEmail />
            </AboutSection>

            <AboutSection title={t('app.aboutHelp')}>
              <Group gap="sm">
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    about.close();
                    help.show(HELP_TOPICS.testTrial);
                  }}
                >
                  {t('app.runTestTrial')}
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    about.close();
                    suggest.open();
                  }}
                >
                  {t('app.suggest')}
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    about.close();
                    report.open();
                  }}
                >
                  {t('report.open')}
                </Button>
              </Group>
              <Anchor size="sm" href="https://github.com/offdarecord/tScore" target="_blank">
                {t('app.source')}
              </Anchor>
            </AboutSection>

            <Group gap="sm">
              <Text size="xs" c="dimmed">
                {t('app.licence')}
              </Text>
              <Button
                variant="default"
                size="compact-xs"
                onClick={() => void window.tscore.openLicences()}
              >
                {t('app.libraryLicences')}
              </Button>
            </Group>
          </Stack>

          <Stack gap="lg">
            <AboutSection title={t('app.places')}>
              <PlaceList places={info?.places ?? []} />
            </AboutSection>

            <AboutSection title={t('app.aboutDetails')}>
              <Text size="xs" c="dimmed">
                {t('app.runtime', {
                  electron: info?.electron ?? '',
                  platform: info?.platform ?? '',
                  arch: info?.arch ?? '',
                })}
              </Text>
            </AboutSection>
          </Stack>
        </SimpleGrid>
      </Modal>

      <ReportProblem opened={reportOpen} onClose={report.close} />

      <Welcome
        opened={welcome?.welcome === true && screen.kind === 'home'}
        onClosed={() => setWelcome((w) => w && { ...w, welcome: false })}
      />

      <SuggestFeature
        opened={suggestOpen}
        onClose={suggest.close}
        context={{
          version: info?.version ?? 'unknown',
          windows: info?.os ?? 'unknown',
          screen: screenName(screen),
        }}
      />
    </AppShell>
  );
}

/** A titled group in the About box (#177). */
function AboutSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Stack gap="xs" component="section" aria-labelledby={id}>
      <Title order={3} size="h5" id={id}>
        {title}
      </Title>
      {children}
    </Stack>
  );
}

/**
 * Where tScore keeps things on this laptop (#388): one line per place, with its real path and
 * an Open folder button. The cloud-backups line comes from main only when that folder is in use.
 */
function PlaceList({ places }: { places: readonly Place[] }) {
  const { t } = useTranslation();
  return (
    <Stack gap="sm" data-testid="about-places">
      {places.map((place) => {
        const name = t(`app.place.${place.id}`);
        return (
          <Stack key={place.id} gap={2} data-testid={`about-place-${place.id}`}>
            <Group justify="space-between" align="center" wrap="nowrap" gap="md">
              <Text size="sm" fw={500}>
                {name}
              </Text>
              <Button
                variant="default"
                size="compact-xs"
                style={{ flexShrink: 0 }}
                aria-label={t('app.openPlace', { place: name })}
                onClick={() => void window.tscore.openPlace(place.id)}
              >
                {t('backup.openFolder')}
              </Button>
            </Group>
            <Text size="xs" c="dimmed">
              {t(`app.placeAbout.${place.id}`)}
            </Text>
            <Text size="xs" c="dimmed" data-testid={`about-${place.id}-path`}>
              <PathText path={place.path} />
            </Text>
          </Stack>
        );
      })}
    </Stack>
  );
}

/**
 * A file path that wraps only after a folder separator, never in the middle of a name (#177).
 */
function PathText({ path }: { path: string }) {
  const parts = path.split(/(?<=[\\/])/);
  return (
    <span style={{ wordBreak: 'normal', overflowWrap: 'normal' }}>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && <wbr />}
        </Fragment>
      ))}
    </span>
  );
}
