import {
  Alert,
  Box,
  Button,
  Group,
  Kbd,
  Modal,
  Paper,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import {
  classSummary,
  dnfDays,
  dnfWords,
  entryName,
  gapWords,
  isTestTrialEvent,
  lapColumns,
  lapTotal,
  penaltyPoints,
  placeLabels,
  tieBreakWords,
  type ResultsTypes,
  type SectionRule,
  countedScores,
} from '@tscore/core';
import { useHotkeys } from '@mantine/hooks';
import { useEffect, useState, type ReactNode } from 'react';
import type {
  AppError,
  OpenEvent,
  ResultsGapInfo,
  ResultsView,
  RideOffDecided,
  SaveResultsDone,
} from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { GlidingTabsList } from '../GlidingTabsList';
import { LiveScreenButton } from '../live/LiveScreenButton';
import i18next, { coreT, dateLocaleNow, isMac } from '../i18n';
import { ClassNoteDialog, ClassNoteShown, NoteButton } from './ClassNote';
import {
  RideOffBanner,
  RideOffDecisions,
  RideOffDialog,
  RideOffTag,
  TIED_ROW,
  type RideOffAsk,
} from './RideOff';
import { RiderSheets } from './RiderSheets';
import { SaveResults, savedWords } from './SaveResults';
import { TestTrialCheckButton } from './TestTrialCheck';

type ClassResults = ResultsTypes.ClassResults;

/**
 * Results: every class, worked out from the cards in so far. "Provisional" until every expected
 * card is in. Non-competitive riders show counts only (their scores aren't in the results at
 * all). Save results… saves the PDFs, rider sheets and CSVs into one folder to print, email or
 * upload.
 */
export function Results({
  event,
  onReviewed,
}: {
  readonly event: OpenEvent;
  /** Look over the cards that went through the Review queue (#634). */
  readonly onReviewed: () => void;
}) {
  const [view, setView] = useState<ResultsView | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [tab, setTab] = useState<string | null>(null);
  const [showGaps, setShowGaps] = useState(false);
  const [initials, setInitials] = useState(true);
  // What was saved last: one rider's sheet (a file), or the results folder (#551).
  const [saved, setSaved] = useState<
    { file: string; folder?: undefined } | { folder: SaveResultsDone; file?: undefined } | null
  >(null);
  const [saving, setSaving] = useState(false);
  /** The class whose note is open to edit. */
  const [noteFor, setNoteFor] = useState<string | null>(null);
  // Riders' score sheets: closed, open, or open on one rider chosen from their row.
  const [sheets, setSheets] = useState<{ number: number | null } | null>(null);
  // The ride-off being recorded or left shared (#437), and the decision it changes, if any.
  const [rideOff, setRideOff] = useState<{
    ask: RideOffAsk;
    was?: RideOffDecided;
  } | null>(null);
  const canSave =
    (view?.results.classes.some((c) => c.entries.length > 0) ?? false) && !sheets && !saving;
  useHotkeys([['mod+s', () => canSave && setSaving(true)]]);

  useEffect(() => {
    void window.tscore.results().then((r) => {
      if (r.ok) setView(r.value);
      else setError(r.error);
    });
  }, [event]);

  async function open() {
    const r = saved?.folder
      ? await window.tscore.openResultsFolder()
      : await window.tscore.openExport();
    if (!r.ok) setError(r.error);
  }

  if (!view) return error ? <ErrorAlert error={error} /> : null;

  const classes = view.results.classes.filter((c) => c.entries.length > 0);
  // Tabs are keyed by position: class names can have spaces, which aren't valid in ids.
  const current = classes.find((_, i) => `class-${i}` === tab) ? tab : 'class-0';
  const gaps = view.gaps;
  const hasJuniors = view.juniorClasses.some((j) => classes.some((c) => c.name === j));
  const locked = view.final !== undefined && !view.final.reopened;
  const noteOf = (className: string) => view.notes.find((n) => n.className === className);
  const editing = locked || noteFor === null ? undefined : noteOf(noteFor);
  const needed = locked ? [] : view.rideOffs.needed;
  // Riders who need a ride-off, by class: their rows are marked.
  const tied = (className: string) =>
    new Set(needed.filter((t) => t.className === className).flatMap((t) => t.numbers));

  // Every card in, not final yet: marking them final (or the ride-off) comes before saving.
  const saveLater = !locked && classes.length > 0 && gaps.length === 0;

  return (
    <Stack gap="lg" maw={1300}>
      <Group justify="space-between" wrap="wrap" align="flex-start">
        <div>
          <Title order={2}>{i18next.t('results.title')}</Title>
          <Text c="dimmed">{i18next.t('results.intro')}</Text>
        </div>
        <Group gap="sm" align="flex-start">
          {isTestTrialEvent(event.setup.event.name) && <TestTrialCheckButton onError={setError} />}
          <LiveScreenButton />
          {/* Everything for sharing results, into one folder (#551). */}
          <Button
            variant={saveLater ? 'default' : 'filled'}
            onClick={() => setSaving(true)}
            disabled={classes.length === 0}
            rightSection={<Kbd>{i18next.t(isMac ? 'saveResults.keyMac' : 'saveResults.key')}</Kbd>}
            aria-keyshortcuts={isMac ? 'Meta+S' : 'Control+S'}
          >
            {i18next.t('saveResults.button')}
          </Button>
        </Group>
      </Group>

      {sheets && (
        <RiderSheets
          number={sheets.number}
          juniorInitials={initials && hasJuniors}
          onClose={() => setSheets(null)}
          onSaved={(file) => setSaved({ file })}
        />
      )}
      {saving && (
        <SaveResults
          juniorInitials={initials && hasJuniors}
          onClose={() => setSaving(false)}
          onSaved={(folder) => setSaved({ folder })}
        />
      )}
      {editing && (
        <ClassNoteDialog
          // A fresh draft for each class, and whenever the saved note changes.
          key={`${editing.className}:${editing.text}`}
          note={editing}
          onChange={setView}
          onClose={() => setNoteFor(null)}
        />
      )}
      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}
      {saved && (
        <Alert
          color="green"
          role="status"
          withCloseButton
          closeButtonLabel={i18next.t('errorAlert.close')}
          onClose={() => setSaved(null)}
        >
          <Group wrap="wrap" gap="sm" pe="lg">
            <span>
              {saved.folder
                ? i18next.t(
                    saved.folder.stopped ? 'saveResults.stopped' : 'saveResults.saved',
                    savedWords(saved.folder),
                  )
                : i18next.t('results.saved', { file: saved.file })}
            </span>
            <Button variant="default" size="xs" onClick={() => void open()}>
              {i18next.t(saved.folder ? 'saveResults.openFolder' : 'results.open')}
            </Button>
          </Group>
        </Alert>
      )}

      {classes.length === 0 ? (
        <Paper withBorder radius="md" p="lg">
          <Text c="dimmed">{i18next.t('results.none')}</Text>
        </Paper>
      ) : (
        <>
          {!locked &&
            (needed.length > 0 ? (
              <RideOffBanner needed={needed} onAsk={(ask) => setRideOff({ ask })} />
            ) : (
              <Status gaps={gaps} open={showGaps} onToggle={() => setShowGaps((s) => !s)} />
            ))}
          {rideOff && (
            <RideOffDialog
              // A fresh dialog for each tie.
              key={`${rideOff.ask.tie.className}:${rideOff.ask.tie.numbers.join(',')}:${rideOff.ask.mode}`}
              ask={rideOff.ask}
              was={rideOff.was}
              names={
                new Map(
                  (classes.find((c) => c.name === rideOff.ask.tie.className)?.entries ?? []).map(
                    (e) => [e.number, entryName(e)],
                  ),
                )
              }
              onClose={() => setRideOff(null)}
              onSaved={(v) => {
                setView(v);
                setRideOff(null);
              }}
            />
          )}
          <FinalPanel view={view} onChange={setView} onReviewed={onReviewed} />

          <Paper
            withBorder
            radius="md"
            p="md"
            component="section"
            aria-label={i18next.t('results.classResults')}
          >
            <Tabs value={current} onChange={setTab}>
              <GlidingTabsList value={current}>
                {classes.map((c, i) => (
                  <Tabs.Tab
                    key={c.name}
                    value={`class-${i}`}
                    {...(tied(c.name).size > 0 && { rightSection: <RideOffTag /> })}
                  >
                    {c.name}{' '}
                    <Text span c="dimmed" size="sm">
                      ({c.entries.length})
                    </Text>
                  </Tabs.Tab>
                ))}
              </GlidingTabsList>
              {classes.map((c, i) => (
                <Tabs.Panel key={c.name} value={`class-${i}`} pt="sm">
                  <ClassTable
                    cls={c}
                    // The counts the tie-breaks use: 11s down to 1s in a gate trial (ADR 0018).
                    scoreValues={countedScores(view.results.event.scoring)}
                    sectionRule={view.results.event.scoring.section_rule}
                    gaps={gaps}
                    rideOff={tied(c.name)}
                    onSheet={(number) => setSheets({ number })}
                    action={
                      !locked && (
                        <NoteButton note={noteOf(c.name)} onClick={() => setNoteFor(c.name)} />
                      )
                    }
                  />
                  <ClassNoteShown note={noteOf(c.name)} locked={locked} />
                  <RideOffDecisions
                    decided={view.rideOffs.decided.filter((d) => d.className === c.name)}
                    locked={locked}
                    onChange={(ask, was) => setRideOff({ ask, was })}
                    onUndone={setView}
                    onError={setError}
                  />
                </Tabs.Panel>
              ))}
            </Tabs>
            <Text size="sm" c="dimmed" mt="sm">
              {tieBreakWords(view.results, coreT)} {i18next.t('results.key')}
            </Text>
          </Paper>

          <Paper
            withBorder
            radius="md"
            p="md"
            component="section"
            aria-label={i18next.t('results.savingRegion')}
          >
            <Stack gap={6}>
              <Title order={3} size="h4">
                {i18next.t('results.saving')}
              </Title>
              {hasJuniors ? (
                <>
                  <Switch
                    label={i18next.t('results.initials')}
                    checked={initials}
                    onChange={(e) => setInitials(e.currentTarget.checked)}
                  />
                  <Text size="sm" c="dimmed">
                    {i18next.t('results.juniorClasses', { classes: view.juniorClasses.join(', ') })}
                  </Text>
                </>
              ) : (
                <Text size="sm" c="dimmed">
                  {i18next.t('results.noJuniors')}
                </Text>
              )}
            </Stack>
          </Paper>
        </>
      )}
    </Stack>
  );
}

function Status(props: { gaps: readonly ResultsGapInfo[]; open: boolean; onToggle: () => void }) {
  const { gaps } = props;
  // Every card in: FinalPanel says so, with what to do next.
  if (gaps.length === 0) return null;
  // One line per card (a rider in two classes appears once).
  const lines = [
    ...new Map(
      gaps.map((g) => [
        `${g.number}:${g.day}:${g.lap}:${g.kind}:${g.section ?? 0}`,
        g.kind === 'missing_card'
          ? i18next.t('results.missingLap', {
              number: g.number,
              class: g.className,
              lap: g.lap,
              day: g.day > 1 ? i18next.t('results.ofDay', { day: g.day }) : '',
            })
          : i18next.t('results.undecided', {
              number: g.number,
              class: g.className,
              lap: g.lap,
              section: g.section ?? '?',
            }),
      ]),
    ).values(),
  ];
  return (
    <Paper
      radius="md"
      px="md"
      py="xs"
      component="section"
      aria-label={i18next.t('results.provisionalRegion')}
      style={{
        background: 'var(--ts-warn-bg)',
        color: 'var(--ts-warn-fg)',
        border: '2px solid var(--ts-warn-border)',
      }}
    >
      {/* One line, so the results themselves start high on the screen. */}
      <Group justify="space-between" gap="sm">
        <Group gap="md" align="baseline">
          <Text fw={800} fz="xl">
            {i18next.t('results.provisional')}
          </Text>
          <Text>{i18next.t('results.mayChange', { gaps: gapWords(gaps, coreT) })}</Text>
        </Group>
        <Button variant="default" onClick={props.onToggle} aria-expanded={props.open}>
          {props.open ? i18next.t('results.hideMissing') : i18next.t('results.seeMissing')}
        </Button>
      </Group>
      {props.open && (
        <Box component="ul" m={0} mt="xs" pl="lg" style={{ columns: '2 320px' }}>
          {lines.slice(0, 200).map((l) => (
            <li key={l}>{l}</li>
          ))}
          {lines.length > 200 && (
            <li>{i18next.t('results.more', { count: lines.length - 200 })}</li>
          )}
        </Box>
      )}
    </Paper>
  );
}

function ClassTable(props: {
  cls: ClassResults;
  scoreValues: readonly number[];
  /** A gate trial's penalties take points off, so its Pen. column shows them as negative. */
  sectionRule: SectionRule | undefined;
  gaps: readonly ResultsGapInfo[];
  /** Riders who need a ride-off (#437): their rows are marked. */
  rideOff: ReadonlySet<number>;
  /** Open the rider's score sheet. */
  onSheet: (number: number) => void;
  /** A button for the whole class, beside its summary. */
  action?: ReactNode;
}) {
  const { cls, scoreValues } = props;
  const cols = lapColumns(cls, coreT);
  const places = placeLabels(cls.entries, coreT);
  const waiting = new Map<number, number[]>();
  for (const g of props.gaps) {
    if (g.className === cls.name && g.kind === 'missing_card') {
      waiting.set(g.number, [...(waiting.get(g.number) ?? []), g.lap]);
    }
  }
  return (
    <Stack gap={4}>
      <Group justify="space-between" gap="sm">
        <Text>
          {i18next.t('results.entries', {
            summary: classSummary(cls, coreT),
            count: cls.entries.length,
          })}
        </Text>
        {props.action}
      </Group>
      {/* On a narrow window the table scrolls sideways; focusable so the keyboard can scroll it. */}
      <div
        role="region"
        aria-label={i18next.t('results.scrolls', { class: cls.name })}
        data-may-scroll
        tabIndex={0}
        style={{ overflowX: 'auto' }}
      >
        <Table
          verticalSpacing={8}
          miw={760}
          aria-label={i18next.t('results.classTable', { class: cls.name })}
        >
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{i18next.t('results.place')}</Table.Th>
              <Table.Th>{i18next.t('results.number')}</Table.Th>
              <Table.Th>{i18next.t('results.rider')}</Table.Th>
              {cols.map((c) => (
                <Table.Th key={c.label} ta="right">
                  {c.label}
                </Table.Th>
              ))}
              <Table.Th ta="right">{i18next.t('results.pen')}</Table.Th>
              <Table.Th ta="right">{i18next.t('results.total')}</Table.Th>
              {scoreValues.map((v) => (
                <Table.Th key={v} ta="right">
                  {i18next.t('results.count', { value: v })}
                </Table.Th>
              ))}
              {/* No visible heading: each row's button says what it does. (A visually hidden
                  heading here sits outside the table's scrolling box and widens the page.) */}
              <Table.Th aria-label={i18next.t('results.sheetColumn')} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {cls.entries.map((e, i) => {
              const muted = e.competition_status !== 'competitive' || e.status !== 'finished';
              const pen = penaltyPoints(e, props.sectionRule);
              const notes = [
                e.also_in?.length
                  ? i18next.t('results.alsoIn', { classes: e.also_in.join(', ') })
                  : '',
                waiting.get(e.number)?.length
                  ? i18next.t('results.waiting', { laps: waiting.get(e.number)?.join(', ') ?? '' })
                  : '',
                // Which days they didn't finish, on a multi-day class (#416).
                cls.days.length > 1 && dnfDays(e).length > 0 ? dnfWords(cls, e, coreT) : '',
                e.competition_status === 'non_competitive' ? i18next.t('results.ncNote') : '',
                e.competition_status === 'no_award' ? i18next.t('results.naNote') : '',
              ].filter(Boolean);
              return (
                <Table.Tr
                  key={e.number}
                  {...(muted && { bg: 'var(--ts-muted-bg)' })}
                  {...(props.rideOff.has(e.number) && {
                    bg: 'var(--ts-error-bg)',
                    style: TIED_ROW,
                  })}
                >
                  <Table.Td fw={800} fz="lg" style={{ whiteSpace: 'nowrap' }}>
                    {places[i]}
                    {props.rideOff.has(e.number) && <RideOffTag />}
                  </Table.Td>
                  <Table.Td fw={700}>{e.number}</Table.Td>
                  <Table.Td>
                    {entryName(e)}
                    {notes.length > 0 && <Text size="sm">{notes.join(' · ')}</Text>}
                  </Table.Td>
                  {cols.map((c) => (
                    <Table.Td key={c.label} ta="right">
                      {lapTotal(e, c) ?? ''}
                    </Table.Td>
                  ))}
                  <Table.Td ta="right">{pen || ''}</Table.Td>
                  <Table.Td ta="right" fw={800} fz="lg">
                    {e.total ?? ''}
                  </Table.Td>
                  {scoreValues.map((v) => (
                    <Table.Td key={v} ta="right">
                      {e.status === 'dns' ? '' : (e.counts?.[String(v)] ?? 0)}
                    </Table.Td>
                  ))}
                  <Table.Td ta="right">
                    <Button
                      size="compact-sm"
                      variant="default"
                      onClick={() => props.onSheet(e.number)}
                      aria-label={i18next.t('results.sheetFor', { number: e.number })}
                    >
                      {i18next.t('results.sheet')}
                    </Button>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </div>
    </Stack>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(dateLocaleNow(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/**
 * Final results: mark them final once every card is in (a numbered revision), or, when final,
 * reopen them with a reason to correct something. One line, like PROVISIONAL, with the one thing
 * to do next. Until they can be marked, it isn't shown: the line above says what's missing. Nothing that affects results can change
 * while they're final.
 */
function FinalPanel(props: {
  view: ResultsView;
  onChange: (view: ResultsView) => void;
  onReviewed: () => void;
}) {
  const { view } = props;
  const [asking, setAsking] = useState<'final' | 'reopen' | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);
  const final = view.final && !view.final.reopened ? view.final : null;
  const reopened = view.final?.reopened ? view.final : null;
  // A rider in two classes counts once.
  const riders = new Set(view.results.classes.flatMap((c) => c.entries.map((e) => e.number))).size;
  // Every card in, and every podium tie after count-back decided (#437).
  const rideOffs = view.rideOffs.needed.length;
  const complete =
    view.gaps.length === 0 && view.results.classes.some((c) => c.entries.length) && rideOffs === 0;

  async function run(
    call: () => Promise<{ ok: true; value: ResultsView } | { ok: false; error: AppError }>,
  ) {
    setBusy(true);
    setError(null);
    const r = await call();
    setBusy(false);
    if (r.ok) {
      props.onChange(r.value);
      setAsking(null);
      setReason('');
    } else setError(r.error);
  }

  // In a dialog, so no help link: the help panel would open behind it.
  const problem = error && <ErrorAlert error={error} withHelp={false} />;

  if (final) {
    return (
      <Paper
        radius="md"
        px="md"
        py="xs"
        component="section"
        aria-label={i18next.t('results.finalRegion')}
        bg="var(--ts-ok-solid)"
        c="white"
      >
        <Group justify="space-between" gap="sm">
          <Group gap="md" align="baseline">
            <Text fw={800} fz="xl">
              <span aria-hidden="true">✓ </span>
              {final.revision > 1
                ? i18next.t('results.finalRevision', { revision: final.revision })
                : i18next.t('results.final')}
            </Text>
            <Text>
              {i18next.t('results.markedFinal', {
                when: when(final.markedAt),
                riders: i18next.t('riders.count', { count: riders }),
              })}
            </Text>
          </Group>
          <Button variant="default" onClick={() => setAsking('reopen')}>
            {i18next.t('results.reopenButton')}
          </Button>
        </Group>
        <Modal
          opened={asking === 'reopen'}
          onClose={() => setAsking(null)}
          title={i18next.t('results.reopenTitle', { revision: final.revision })}
          closeButtonProps={{ 'aria-label': i18next.t('results.close') }}
        >
          <Stack gap="md">
            <Text>{i18next.t('results.reopenHelp')}</Text>
            <Textarea
              label={i18next.t('results.why')}
              required
              placeholder={i18next.t('results.whyPlaceholder')}
              autosize
              minRows={2}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.currentTarget.value)}
            />
            {problem}
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setAsking(null)}>
                {i18next.t('results.cancel')}
              </Button>
              <Button
                loading={busy}
                disabled={!reason.trim()}
                onClick={() => void run(() => window.tscore.reopenResults(reason))}
              >
                {i18next.t('results.reopen')}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Paper>
    );
  }

  if (!complete && !reopened && rideOffs === 0) return null;

  return (
    <Paper
      withBorder
      radius="md"
      px="md"
      py={complete ? 'xs' : 'md'}
      component="section"
      aria-label={i18next.t('results.markRegion')}
      {...(complete && {
        bg: 'var(--ts-ok-bg)',
        c: 'var(--ts-ok-fg)',
      })}
      bd={complete ? '2px solid var(--ts-ok-solid)' : undefined}
    >
      <Stack gap="sm">
        {reopened && (
          <div>
            <Text fw={700}>
              {i18next.t('results.reopened', {
                revision: reopened.revision,
                reason: reopened.reopenReason ?? '',
              })}
            </Text>
            {view.changes && view.changes.length > 0 ? (
              <>
                <Text size="sm">
                  {i18next.t('results.changed', { revision: reopened.revision })}
                </Text>
                <Box component="ul" m={0} mt={4} pl="lg">
                  {view.changes.map((c) => (
                    <li key={c}>
                      <Text size="sm">{c}</Text>
                    </li>
                  ))}
                </Box>
              </>
            ) : (
              <Text size="sm">
                {i18next.t('results.noChanges', { revision: reopened.revision })}
              </Text>
            )}
          </div>
        )}
        <Group justify="space-between" wrap="wrap" gap="sm">
          {complete ? (
            <Group gap="md" align="baseline" role="status">
              <Text fw={800} fz="xl">
                {i18next.t('results.allIn')}
              </Text>
              <Text>
                {view.nextRevision > 1
                  ? i18next.t('results.whenConfirmedRevision', { revision: view.nextRevision })
                  : i18next.t('results.whenConfirmed')}
              </Text>
            </Group>
          ) : (
            <Text>
              {rideOffs > 0
                ? i18next.t('results.notYetRideOff', { count: rideOffs })
                : i18next.t('results.notYet')}
            </Text>
          )}
          {complete && (
            <Button onClick={() => setAsking('final')}>
              {view.nextRevision > 1
                ? i18next.t('results.markFinalRevision', { revision: view.nextRevision })
                : i18next.t('results.markFinal')}
            </Button>
          )}
        </Group>
        {/* For whoever wants to look over the doubtful cards first (#634). Never in the way. */}
        {complete && view.reviewed > 0 && (
          <Group justify="space-between" wrap="wrap" gap="sm">
            <Text>{i18next.t('results.reviewed', { count: view.reviewed })}</Text>
            <Button size="compact-sm" variant="default" onClick={props.onReviewed}>
              {i18next.t('results.lookOver')}
            </Button>
          </Group>
        )}
        {asking !== 'final' && error && <ErrorAlert error={error} />}
      </Stack>
      <Modal
        opened={asking === 'final'}
        onClose={() => setAsking(null)}
        title={
          view.nextRevision > 1
            ? i18next.t('results.markTitleRevision', { revision: view.nextRevision })
            : i18next.t('results.markTitle')
        }
        closeButtonProps={{ 'aria-label': i18next.t('results.close') }}
      >
        <Stack gap="md">
          <Text>{i18next.t('results.markHelp')}</Text>
          {problem}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAsking(null)}>
              {i18next.t('results.cancel')}
            </Button>
            <Button loading={busy} onClick={() => void run(() => window.tscore.markFinal())}>
              {i18next.t('results.mark')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  );
}
