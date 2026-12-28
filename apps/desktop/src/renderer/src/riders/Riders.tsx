import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Menu,
  Modal,
  NativeSelect,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  VisuallyHidden,
} from '@mantine/core';
import {
  CLUB_MAX,
  MACHINE_MAX,
  NAME_MAX,
  type CompetitionStatus,
  type EntryStatus,
} from '@tscore/core';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  AppError,
  ClassChangeDayInfo,
  EntryListFile,
  NewRider,
  OpenEvent,
  RiderChange,
  RiderInfo,
} from '../../../shared/ipc';
import { ErrorAlert } from '../ErrorAlert';
import { canMove, PenaltyMove, type PenaltyChoice } from '../PenaltyMove';
import { andList } from '../setup/ShortenDialog';
import { EntryListButton } from '../EntryListButton';
import { EntryPlaceButton } from '../EntryPlaceButton';
import { EntryPlaceDialog } from './EntryPlaceDialog';
import { dayToday, formatDate } from '../format';
import { StatusBadge, statusBar, statusRow } from './RiderStatus';

export const COMPETITION_STATUS_LABEL = {
  competitive: 'riders.competitive',
  no_award: 'riders.noAward',
  non_competitive: 'riders.nonCompetitive',
} as const satisfies Record<CompetitionStatus, string>;
export const COMPETITION_STATUS_SHORT = {
  competitive: null,
  no_award: 'riders.na',
  non_competitive: 'riders.nc',
} as const satisfies Record<CompetitionStatus, string | null>;
const STATUS_LABEL = {
  riding: 'riders.riding',
  dns: 'riders.dns',
  dnf: 'riders.dnf',
} as const satisfies Record<EntryStatus, string>;

export const riderName = (r: Pick<RiderInfo, 'riders'>) =>
  r.riders.map((p) => `${p.givenName} ${p.familyName}`.trim()).join(' & ');

interface Props {
  readonly event: OpenEvent;
  /** Straight after an import: how many riders came in, to say so once. */
  readonly justImported?: number | undefined;
  readonly onImport: (file: EntryListFile) => void;
  /** Open Card labels (after a late entry, to print their labels). */
  readonly onLabels?: () => void;
  /** The open event changed (e.g. its rider count, after a late entry). */
  readonly onEventChange?: (event: OpenEvent) => void;
}

/**
 * Everyone entered in the event. Find a rider; correct their name, club or machine, or change
 * their class, competition status or riding status.
 */
export function Riders({ event, justImported, onImport, onLabels, onEventChange }: Props) {
  const { t } = useTranslation();
  /** NA or NC beside a rider's name ('' when competitive). */
  const short = (c: CompetitionStatus) => {
    const key = COMPETITION_STATUS_SHORT[c];
    return key ? t(key) : '';
  };
  const [riders, setRiders] = useState<RiderInfo[] | null>(null);
  const [find, setFind] = useState('');
  const [editing, setEditing] = useState<RiderInfo | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [sample, setSample] = useState<{ saved?: string; error?: AppError } | null>(null);
  /** A rider renamed after their labels were printed: remind the desk to reprint them. */
  const [reprint, setReprint] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  /** Import riders from Entry Place (#58). */
  const [fromEntryPlace, setFromEntryPlace] = useState(false);
  /** The rider just added on the day: their labels still need printing. */
  const [added, setAdded] = useState<{ number: number; name: string } | null>(null);

  useEffect(() => void window.tscore.riders().then(setRiders), [event]);

  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    if (!riders || !q) return riders ?? [];
    return riders.filter((r) => String(r.number) === q || riderName(r).toLowerCase().includes(q));
  }, [riders, find]);

  async function choose() {
    const r = await window.tscore.chooseEntryList();
    if (!r.ok) setError(r.error);
    else if (r.value) onImport(r.value);
  }

  /** The sample tScore rider list, for an entry system tScore doesn't read. Works offline. */
  async function saveSample() {
    const r = await window.tscore.saveSampleRiderList();
    if (!r.ok) setSample({ error: r.error });
    else if (r.value) setSample({ saved: r.value });
  }

  const count = riders?.length ?? 0;
  const dns = riders?.filter((r) => r.status === 'dns').length ?? 0;
  const dnf = riders?.filter((r) => r.status === 'dnf').length ?? 0;
  return (
    <Stack gap="lg" maw={1100}>
      <Group justify="space-between" wrap="wrap" align="flex-start">
        <div>
          <Title order={2}>{t('riders.title')}</Title>
          <Text c="dimmed">
            {t('riders.count', { count })} {t('riders.intro')}
          </Text>
        </div>
        <Group gap="sm">
          <EntryPlaceButton
            variant={count ? 'default' : 'filled'}
            onClick={() => setFromEntryPlace(true)}
          >
            {t('riders.importEntryPlace')}
          </EntryPlaceButton>
          <EntryListButton variant="default" onClick={() => void choose()}>
            {t('riders.import')}
          </EntryListButton>
          <Button variant="default" onClick={() => setAdding(true)}>
            {t('riders.late')}
          </Button>
          {/* A start for a list with no entry system: in view until there are riders. */}
          {count === 0 ? (
            <Button variant="default" onClick={() => void saveSample()}>
              {t('riders.saveSample')}
            </Button>
          ) : (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size="lg" aria-label={t('riders.more')}>
                  ⋯
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item onClick={() => void saveSample()}>{t('riders.saveSample')}</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </Group>

      {justImported !== undefined && (
        <Alert color="green" role="status" title={t('riders.imported', { count: justImported })}>
          <Group justify="space-between" wrap="wrap" gap="sm">
            <span>{t('riders.printNext')}</span>
            {onLabels && <Button onClick={onLabels}>{t('riders.goToLabels')}</Button>}
          </Group>
        </Alert>
      )}
      {error && (
        <ErrorAlert error={error} title={t('riders.notRead')} onClose={() => setError(null)} />
      )}
      {sample?.saved && (
        <Alert
          color="green"
          role="status"
          title={t('riders.sampleSaved')}
          withCloseButton
          closeButtonLabel={t('riders.dismiss')}
          onClose={() => setSample(null)}
        >
          {t('riders.sampleHelp', { file: sample.saved })}
        </Alert>
      )}
      {sample?.error && (
        <ErrorAlert
          error={sample.error}
          title={t('riders.sampleNotSaved')}
          onClose={() => setSample(null)}
        />
      )}
      {added && (
        <Alert
          color="green"
          role="status"
          title={t('riders.added', { number: added.number, name: added.name })}
          withCloseButton
          closeButtonLabel={t('riders.dismiss')}
          onClose={() => setAdded(null)}
        >
          <Group justify="space-between" wrap="wrap" gap="sm">
            <span>{t('riders.printNew')}</span>
            {onLabels && (
              <Button variant="default" size="xs" onClick={onLabels}>
                {t('riders.goToLabels')}
              </Button>
            )}
          </Group>
        </Alert>
      )}
      {reprint !== null && (
        <Alert
          color="yellow"
          role="status"
          title={t('riders.reprint', { number: reprint })}
          withCloseButton
          closeButtonLabel={t('riders.dismiss')}
          onClose={() => setReprint(null)}
        >
          {t('riders.reprintHelp', { number: reprint })}
        </Alert>
      )}

      <Paper withBorder radius="md" p="lg" component="section" aria-label={t('riders.list')}>
        {riders === null ? null : count === 0 ? (
          <Text c="dimmed">{t('riders.none')}</Text>
        ) : (
          <Stack gap="sm">
            <TextInput
              label={t('riders.find')}
              placeholder={t('riders.findPlaceholder')}
              value={find}
              onChange={(e) => setFind(e.currentTarget.value)}
              maw={320}
            />
            {(dns > 0 || dnf > 0) && <Text fw={600}>{t('riders.outCount', { dns, dnf })}</Text>}
            <Table.ScrollContainer minWidth={640}>
              <Table verticalSpacing="xs" striped>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('riders.number')}</Table.Th>
                    <Table.Th>{t('riders.name')}</Table.Th>
                    <Table.Th>{t('riders.class')}</Table.Th>
                    <Table.Th>{t('riders.club')}</Table.Th>
                    <Table.Th>{t('riders.machine')}</Table.Th>
                    <Table.Th>{t('riders.dnsDnf')}</Table.Th>
                    <Table.Th>
                      <VisuallyHidden>{t('riders.actions')}</VisuallyHidden>
                    </Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {shown.map((r) => (
                    <Table.Tr key={r.number} {...statusRow(r.status)}>
                      <Table.Td fw={700} style={statusBar(r.status)}>
                        {r.number}
                      </Table.Td>
                      <Table.Td>
                        {riderName(r)}{' '}
                        {short(r.competitionStatus) && (
                          <Badge
                            variant="light"
                            color="gray"
                            title={t(COMPETITION_STATUS_LABEL[r.competitionStatus])}
                          >
                            {short(r.competitionStatus)}
                          </Badge>
                        )}
                      </Table.Td>
                      <Table.Td>
                        {r.classes[0]}
                        {r.classes[1] && (
                          <Text span c="dimmed" size="sm">
                            {' '}
                            + {r.classes[1]}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>{r.club ?? ''}</Table.Td>
                      <Table.Td>{r.machine ?? ''}</Table.Td>
                      <Table.Td>
                        <StatusBadge
                          status={r.status}
                          {...(event.setup.days.length > 1 && r.dnfDays && { days: r.dnfDays })}
                        />
                      </Table.Td>
                      <Table.Td ta="right">
                        <Button
                          variant="default"
                          size="xs"
                          aria-label={t('riders.changeRider', { number: r.number })}
                          onClick={() => setEditing(r)}
                        >
                          {t('riders.change')}
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
            {shown.length === 0 && <Text c="dimmed">{t('riders.noMatch', { find })}</Text>}
          </Stack>
        )}
      </Paper>

      {fromEntryPlace && (
        <EntryPlaceDialog
          onClose={() => setFromEntryPlace(false)}
          onImport={(file) => {
            setFromEntryPlace(false);
            onImport(file);
          }}
        />
      )}
      {adding && (
        <LateEntryDialog
          event={event}
          riders={riders ?? []}
          onClose={() => setAdding(false)}
          onAdded={(number, list) => {
            setRiders(list);
            const r = list.find((x) => x.number === number);
            setAdded({ number, name: r ? riderName(r) : '' });
            setAdding(false);
            // Refresh the event too, so the sidebar's rider count includes them.
            void window.tscore.currentEvent().then((e) => e && onEventChange?.(e));
          }}
        />
      )}
      {editing && (
        <RiderDialog
          rider={editing}
          classes={event.setup.classes.map((c) => c.name)}
          days={event.setup.days}
          onClose={() => setEditing(null)}
          onSaved={(list, renamed) => {
            setRiders(list);
            if (renamed && editing.labelsPrinted) setReprint(editing.number);
            setEditing(null);
          }}
        />
      )}
    </Stack>
  );
}

function RiderDialog(props: {
  rider: RiderInfo;
  classes: readonly string[];
  /** The event's days: on a multi-day event a DNF is for the days chosen (#416). */
  days: readonly { readonly day: number; readonly date?: string }[];
  onClose: () => void;
  /** `renamed`: a name was corrected, so printed labels may need reprinting. */
  onSaved: (riders: RiderInfo[], renamed: boolean) => void;
}) {
  const { t } = useTranslation();
  const { rider } = props;
  const [names, setNames] = useState(rider.riders.map((p) => ({ ...p })));
  const [club, setClub] = useState(rider.club ?? '');
  const [machine, setMachine] = useState(rider.machine ?? '');
  const [first, setFirst] = useState(rider.classes[0] ?? '');
  const [second, setSecond] = useState(rider.classes[1] ?? '');
  const [competitionStatus, setCompetitionStatus] = useState<CompetitionStatus>(
    rider.competitionStatus,
  );
  const [status, setStatus] = useState<EntryStatus>(rider.status);
  const multiDay = props.days.length > 1;
  // Ticked to start with: the days already marked (every day for a rider marked before #416),
  // or today's day for a rider not yet DNF.
  const [dnfDays, setDnfDays] = useState<string[]>(() =>
    (rider.status === 'dnf'
      ? (rider.dnfDays ?? props.days.map((d) => d.day))
      : [dayToday(props.days)]
    ).map(String),
  );
  const chosenDays = props.days.map((d) => d.day).filter((d) => dnfDays.includes(String(d)));
  const daysChanged =
    multiDay &&
    status === 'dnf' &&
    chosenDays.join(',') !== (rider.status === 'dnf' ? (rider.dnfDays ?? []).join(',') : '');
  const noDays = multiDay && status === 'dnf' && chosenDays.length === 0;
  const [error, setError] = useState<AppError | null>(null);
  // Scores and laps the new class doesn't ride, shown before saving (#501).
  const [stops, setStops] = useState<{
    readonly className: string;
    readonly days: readonly ClassChangeDayInfo[];
  } | null>(null);
  const [penalties, setPenalties] = useState<PenaltyChoice>('move');
  const newClass = first !== rider.classes[0];
  useEffect(() => {
    if (!newClass) return;
    let stop = false;
    void window.tscore.classChange(rider.number, [first]).then((r) => {
      if (stop) return;
      if (r.ok) setStops({ className: first, days: r.value });
      else setError(r.error);
    });
    return () => {
      stop = true;
    };
  }, [newClass, first, rider.number]);
  const checking = newClass && stops?.className !== first;
  const stopDays = newClass && !checking ? (stops?.days ?? []) : [];
  const stranded = stopDays.flatMap((d) =>
    d.penalties.map((p) => ({ ...p, day: d.day, toLaps: d.toLaps })),
  );
  const lapsText = (laps: readonly number[]) =>
    laps.length === 1
      ? t('shorten.lap', { lap: laps[0] })
      : t('shorten.laps', { laps: andList(laps) });

  const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();
  const tidyNames = names.map((p) => ({
    givenName: tidy(p.givenName),
    familyName: tidy(p.familyName),
  }));
  const renamed = tidyNames.some(
    (p, i) =>
      p.givenName !== rider.riders[i]?.givenName || p.familyName !== rider.riders[i]?.familyName,
  );
  const nameless = tidyNames.some((p) => !p.givenName && !p.familyName);
  const classes = second ? [first, second] : [first];
  const change: RiderChange = {
    ...(renamed ? { riders: tidyNames } : {}),
    ...(tidy(club) !== (rider.club ?? '') ? { club: tidy(club) || null } : {}),
    ...(tidy(machine) !== (rider.machine ?? '') ? { machine: tidy(machine) || null } : {}),
    ...(classes.join('\n') !== rider.classes.join('\n') ? { classes } : {}),
    ...(canMove(stranded) && penalties === 'move' ? { movePenalties: true } : {}),
    ...(competitionStatus !== rider.competitionStatus ? { competitionStatus } : {}),
    ...(status !== rider.status || daysChanged
      ? { status, ...(multiDay && status === 'dnf' && { dnfDays: chosenDays }) }
      : {}),
  };
  const changed = Object.keys(change).length > 0;

  function setName(i: number, part: 'givenName' | 'familyName', value: string) {
    setNames((list) => list.map((p, j) => (j === i ? { ...p, [part]: value } : p)));
  }

  async function save() {
    const r = await window.tscore.updateRider(rider.number, change);
    if (r.ok) props.onSaved(r.value, renamed);
    else setError(r.error);
  }

  const sidecar = names.length === 2;

  return (
    <Modal
      opened
      onClose={props.onClose}
      title={t('riders.dialogTitle', { number: rider.number, name: riderName(rider) })}
      closeButtonProps={{ 'aria-label': t('riders.close') }}
    >
      <Stack gap="md">
        {names.map((p, i) => (
          <Group key={i} grow align="flex-start" wrap="nowrap">
            <TextInput
              label={
                sidecar
                  ? i === 0
                    ? t('riders.driverFirst')
                    : t('riders.passengerFirst')
                  : t('riders.first')
              }
              value={p.givenName}
              maxLength={NAME_MAX}
              onChange={(e) => setName(i, 'givenName', e.currentTarget.value)}
            />
            <TextInput
              label={
                sidecar
                  ? i === 0
                    ? t('riders.driverSurname')
                    : t('riders.passengerSurname')
                  : t('riders.surname')
              }
              value={p.familyName}
              maxLength={NAME_MAX}
              onChange={(e) => setName(i, 'familyName', e.currentTarget.value)}
            />
          </Group>
        ))}
        {nameless && (
          <Text c="var(--ts-error-fg)" size="sm" role="alert">
            {t('riders.nameless')}
          </Text>
        )}
        <TextInput
          label={t('riders.club')}
          value={club}
          maxLength={CLUB_MAX}
          onChange={(e) => setClub(e.currentTarget.value)}
        />
        <TextInput
          label={t('riders.machine')}
          placeholder={t('riders.machinePlaceholder')}
          value={machine}
          maxLength={MACHINE_MAX}
          onChange={(e) => setMachine(e.currentTarget.value)}
        />
        <NativeSelect
          label={t('riders.class')}
          value={first}
          onChange={(e) => setFirst(e.currentTarget.value)}
          data={props.classes.map((c) => c)}
        />
        {stopDays.some((d) => d.laps.length + d.cutLaps.length > 0) && (
          <Alert color="yellow" role="status" title={t('riders.stopsTitle')}>
            <Box component="ul" m={0} pl="lg">
              {stopDays.flatMap((d) => [
                d.laps.length > 0 && (
                  <li key={`${d.day}-laps`}>
                    {t('riders.stopsLaps', {
                      day: d.day,
                      laps: lapsText(d.laps),
                      name: first,
                    })}
                  </li>
                ),
                d.cutLaps.length > 0 && (
                  <li key={`${d.day}-sections`}>
                    {t('riders.stopsSections', {
                      day: d.day,
                      laps: lapsText(d.cutLaps),
                      section: d.toSections,
                      name: first,
                    })}
                  </li>
                ),
              ])}
            </Box>
            <Text mt="xs">{t('riders.stopsKept')}</Text>
          </Alert>
        )}
        <PenaltyMove penalties={stranded} value={penalties} onChange={setPenalties} />
        <NativeSelect
          label={t('riders.secondClass')}
          description={t('riders.secondClassHelp')}
          value={second}
          onChange={(e) => setSecond(e.currentTarget.value)}
          data={[
            { value: '', label: t('riders.noSecond') },
            ...props.classes.filter((c) => c !== first).map((c) => ({ value: c, label: c })),
          ]}
        />
        <NativeSelect
          label={t('riders.competitionStatus')}
          value={competitionStatus}
          onChange={(e) => setCompetitionStatus(e.currentTarget.value as CompetitionStatus)}
          data={(Object.keys(COMPETITION_STATUS_LABEL) as CompetitionStatus[]).map((c) => ({
            value: c,
            label: t(COMPETITION_STATUS_LABEL[c]),
          }))}
        />
        <NativeSelect
          label={t('riders.ridingStatus')}
          value={status}
          onChange={(e) => setStatus(e.currentTarget.value as EntryStatus)}
          data={(Object.keys(STATUS_LABEL) as EntryStatus[]).map((s) => ({
            value: s,
            label: t(STATUS_LABEL[s]),
          }))}
        />
        {multiDay && status === 'dnf' && (
          <Checkbox.Group
            label={t('riders.dnfDays')}
            description={t('riders.dnfDaysHelp')}
            value={dnfDays}
            onChange={setDnfDays}
            error={noDays ? t('riders.dnfDaysNone') : undefined}
          >
            <Group gap="lg" mt={6}>
              {props.days.map((d) => (
                <Checkbox
                  key={d.day}
                  value={String(d.day)}
                  label={
                    d.date
                      ? t('riders.dnfDayDate', { day: d.day, date: formatDate(d.date) })
                      : t('riders.dnfDay', { day: d.day })
                  }
                />
              ))}
            </Group>
          </Checkbox.Group>
        )}
        {error && <ErrorAlert error={error} withHelp={false} />}
        <Group justify="flex-end">
          <Button variant="default" onClick={props.onClose}>
            {t('riders.cancel')}
          </Button>
          <Button disabled={!changed || nameless || noDays || checking} onClick={() => void save()}>
            {t('riders.save')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

const BLANK = { givenName: '', familyName: '' };
const tidyText = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Add a rider on the day. They get the next free number, so nobody else's number moves. */
function LateEntryDialog(props: {
  event: OpenEvent;
  riders: readonly RiderInfo[];
  onClose: () => void;
  onAdded: (number: number, riders: RiderInfo[]) => void;
}) {
  const { t } = useTranslation();
  const classes = props.event.setup.classes.filter((c) => c.scored !== false).map((c) => c.name);
  const next =
    props.riders.length > 0
      ? Math.max(...props.riders.map((r) => r.number)) + 1
      : (props.event.setup.event.first_rider_number ?? 1);
  const [number, setNumber] = useState(String(next));
  const [names, setNames] = useState([BLANK, BLANK]);
  const [club, setClub] = useState('');
  const [machine, setMachine] = useState('');
  const [className, setClassName] = useState(classes[0] ?? '');
  const [competitionStatus, setCompetitionStatus] = useState<CompetitionStatus>('competitive');
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  const sidecar = /sidecar/i.test(className);
  const people = (sidecar ? names : names.slice(0, 1)).map((p) => ({
    givenName: tidyText(p.givenName),
    familyName: tidyText(p.familyName),
  }));
  const nameless = people.some((p) => !p.givenName || !p.familyName);
  const wanted = Number(number.trim());
  const numberProblem =
    !/^\d{1,4}$/.test(number.trim()) || wanted < 1
      ? t('riders.numberProblem')
      : props.riders.some((r) => r.number === wanted)
        ? t('riders.taken', { number: wanted, next })
        : null;
  const first = people[0];
  const fullName = first ? `${first.givenName} ${first.familyName}`.trim().toLowerCase() : '';
  const sameName = fullName
    ? props.riders.find((r) => {
        const p = r.riders[0];
        return p && `${p.givenName} ${p.familyName}`.trim().toLowerCase() === fullName;
      })
    : undefined;

  function setName(i: number, part: 'givenName' | 'familyName', value: string) {
    setNames((list) => list.map((p, j) => (j === i ? { ...p, [part]: value } : p)));
  }

  async function save() {
    setBusy(true);
    setError(null);
    const rider: NewRider = {
      ...(wanted !== next && { number: wanted }),
      riders: people,
      ...(tidyText(club) && { club: tidyText(club) }),
      ...(tidyText(machine) && { machine: tidyText(machine) }),
      className,
      competitionStatus,
    };
    const r = await window.tscore.addLateEntry(rider);
    setBusy(false);
    if (r.ok) props.onAdded(r.value.number, r.value.riders);
    else setError(r.error);
  }

  return (
    <Modal
      opened
      onClose={props.onClose}
      title={t('riders.lateTitle')}
      closeButtonProps={{ 'aria-label': t('riders.close') }}
    >
      <Stack gap="md">
        <TextInput
          label={t('riders.riderNumber')}
          required
          description={t('riders.nextFree', { next })}
          inputMode="numeric"
          value={number}
          onChange={(e) => setNumber(e.currentTarget.value)}
          error={numberProblem}
          maw={260}
        />
        <NativeSelect
          label={t('riders.class')}
          value={className}
          onChange={(e) => setClassName(e.currentTarget.value)}
          data={classes}
        />
        {(sidecar ? [0, 1] : [0]).map((i) => (
          <Group key={i} grow align="flex-start" wrap="nowrap">
            <TextInput
              label={
                sidecar
                  ? i === 0
                    ? t('riders.driverFirst')
                    : t('riders.passengerFirst')
                  : t('riders.first')
              }
              required
              value={names[i]?.givenName ?? ''}
              maxLength={NAME_MAX}
              onChange={(e) => setName(i, 'givenName', e.currentTarget.value)}
            />
            <TextInput
              label={
                sidecar
                  ? i === 0
                    ? t('riders.driverSurname')
                    : t('riders.passengerSurname')
                  : t('riders.surname')
              }
              required
              value={names[i]?.familyName ?? ''}
              maxLength={NAME_MAX}
              onChange={(e) => setName(i, 'familyName', e.currentTarget.value)}
            />
          </Group>
        ))}
        {sameName && (
          <Text c="var(--ts-warn-fg)" size="sm" role="status">
            {t('riders.sameName', { number: sameName.number })}
          </Text>
        )}
        <TextInput
          label={t('riders.club')}
          required
          value={club}
          maxLength={CLUB_MAX}
          onChange={(e) => setClub(e.currentTarget.value)}
        />
        <TextInput
          label={t('riders.machine')}
          placeholder={t('riders.machinePlaceholder')}
          value={machine}
          maxLength={MACHINE_MAX}
          onChange={(e) => setMachine(e.currentTarget.value)}
        />
        <NativeSelect
          label={t('riders.competitionStatus')}
          value={competitionStatus}
          onChange={(e) => setCompetitionStatus(e.currentTarget.value as CompetitionStatus)}
          data={(Object.keys(COMPETITION_STATUS_LABEL) as CompetitionStatus[]).map((c) => ({
            value: c,
            label: t(COMPETITION_STATUS_LABEL[c]),
          }))}
        />
        {error && <ErrorAlert error={error} withHelp={false} />}
        <Group justify="flex-end">
          <Button variant="default" onClick={props.onClose}>
            {t('riders.cancel')}
          </Button>
          <Button
            loading={busy}
            disabled={nameless || !tidyText(club) || numberProblem !== null || !className}
            onClick={() => void save()}
          >
            {t('riders.addRider')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
