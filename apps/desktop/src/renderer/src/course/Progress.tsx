import {
  Group,
  Paper,
  Progress as ProgressBar,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
  UnstyledButton,
  VisuallyHidden,
} from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { Trans } from 'react-i18next';
import i18next from '../i18n';
import type { CourseLap, CourseView, OpenEvent } from '../../../shared/ipc';
import { DayPicker, MarkDnf, minutes, useCourse, useDnf } from './shared';
import { ErrorAlert } from '../ErrorAlert';
import { StatusBadge, statusBar, statusRow } from '../riders/RiderStatus';

type Filter = 'all' | 'missing' | 'overdue';

const LAP_LOOK = {
  in: {
    bg: 'var(--ts-ok-bg)',
    fg: 'var(--ts-ok-fg)',
    title: 'course.cardIn',
  },
  due: {
    bg: 'var(--ts-muted-bg)',
    fg: 'var(--ts-muted-fg)',
    title: 'course.notInYet',
  },
  overdue: {
    bg: 'var(--ts-error-bg)',
    fg: 'var(--ts-error-fg)',
    title: 'course.overdue',
  },
  dnf: {
    bg: 'var(--ts-quiet-bg)',
    fg: 'var(--ts-quiet-fg)',
    title: 'course.dnf',
  },
  dns: {
    bg: 'var(--ts-quiet-bg)',
    fg: 'var(--ts-quiet-fg)',
    title: 'course.dns',
  },
  not_ridden: {
    bg: 'var(--ts-not-ridden-bg)',
    fg: 'var(--ts-quiet-fg)',
    title: 'course.notRidden',
  },
} as const satisfies Record<CourseLap['kind'], { bg: string; fg: string; title: string }>;

/** A card in that the scan desk couldn't read, no score entered yet (#207). */
const UNSCORED = { ...LAP_LOOK.due, title: 'course.inNotScored' } as const;

function lapText(l: CourseLap): string {
  if (l.kind === 'in' && l.unscored) return i18next.t('course.inShort');
  if (l.kind === 'in') return l.total === null ? '…' : String(l.total);
  if (l.kind === 'overdue') return i18next.t('course.late');
  if (l.kind === 'dnf') return i18next.t('course.dnfShort');
  if (l.kind === 'dns') return i18next.t('course.dnsShort');
  return '';
}

/** Progress: which cards are in, for every rider and lap, and who's overdue. */
export function Progress(props: { event: OpenEvent; onStillOnCourse: () => void }) {
  const { view, error, setError, reload, setDay } = useCourse(props.event);
  const [filter, setFilter] = useState<Filter>('all');
  const { mark, flash } = useDnf(reload, setError, view?.day);

  if (!view) return error ? <ErrorAlert error={error} /> : null;
  const overdue = view.riders.filter((r) => r.overdue);
  const carrying = view.riders.filter((r) => r.state === 'out' && r.carrying && !r.overdue);
  const rows = view.riders.filter((r) =>
    filter === 'missing'
      ? r.lapStates.some((l) => l.kind === 'due' || l.kind === 'overdue')
      : filter === 'overdue'
        ? r.overdue
        : true,
  );

  // As on Still on course: anyone still out can be marked, once the event has started.
  const canMark = (r: CourseView['riders'][number]) => view.started && r.state === 'out';
  const marking = rows.some(canMark);

  return (
    <Stack gap="lg" maw={1300}>
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>{i18next.t('course.progress')}</Title>
          <Text c="dimmed">{i18next.t('course.progressIntro')}</Text>
        </div>
        <Group align="flex-end" gap="md">
          <DayPicker view={view} onChange={setDay} />
          <SegmentedControl
            aria-label={i18next.t('course.show')}
            value={filter}
            onChange={(v) => setFilter(v as Filter)}
            data={[
              { value: 'all', label: i18next.t('course.allRiders') },
              { value: 'missing', label: i18next.t('course.missingLaps') },
              {
                value: 'overdue',
                label: i18next.t('course.overdueN', { count: view.counts.overdue }),
              },
            ]}
          />
        </Group>
      </Group>

      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}

      <Group gap="md" wrap="wrap" align="stretch">
        <Stat
          label={i18next.t('course.cardsIn')}
          value={`${view.counts.cardsIn}`}
          of={view.counts.cardsExpected}
        >
          <Group justify="space-between" gap="sm" wrap="nowrap">
            {/* The words beside it say the same. */}
            <ProgressBar
              aria-hidden
              flex={1}
              value={(100 * view.counts.cardsIn) / Math.max(1, view.counts.cardsExpected)}
              color="var(--ts-ok-solid)"
            />
            <Text size="sm" fw={700}>
              {i18next.t('course.toGo', {
                count: Math.max(0, view.counts.cardsExpected - view.counts.cardsIn),
              })}
            </Text>
          </Group>
        </Stat>
        <Stat
          label={i18next.t('course.overdue')}
          value={String(view.counts.overdue)}
          alarm={view.counts.overdue > 0}
        />
        <UnstyledButton
          onClick={props.onStillOnCourse}
          py="sm"
          px={18}
          style={{
            ...TILE,
            // Outlined: solid red is for the overdue count beside it.
            background: view.counts.out ? 'var(--ts-error-bg)' : 'var(--ts-ok-bg)',
            color: view.counts.out ? 'var(--ts-error-fg)' : 'var(--ts-ok-fg)',
            border: `2px solid ${view.counts.out ? 'var(--ts-error-ring)' : 'transparent'}`,
            borderRadius: 12,
          }}
        >
          <Text size="sm" fw={700} tt="uppercase">
            {i18next.t('course.stillOnCourse')}
          </Text>
          <Text fz={28} fw={800} lh={1.2}>
            {view.counts.out}
          </Text>
        </UnstyledButton>
        <Stat
          label={i18next.t('course.dnfDns')}
          value={`${view.counts.dnf} / ${view.counts.dns}`}
        />
      </Group>

      {overdue.length > 0 && (
        <Paper
          component="section"
          aria-label={i18next.t('course.overdueRiders')}
          radius="md"
          p="md"
          style={{
            background: 'var(--ts-error-bg)',
            color: 'var(--ts-error-fg)',
          }}
        >
          <Text fw={700} mb={6}>
            {i18next.t('course.overdueTitle', { minutes: view.marginMinutes })}
          </Text>
          <Stack gap={0}>
            {overdue.map((r) => (
              <Group
                key={r.number}
                justify="space-between"
                wrap="wrap"
                gap="sm"
                py={8}
                style={{ borderTop: '1px solid var(--ts-error-line)' }}
              >
                <Text>
                  <Trans
                    i18nKey="course.overdueLine"
                    values={{
                      number: r.number,
                      name: r.name,
                      class: r.className,
                      lap: r.overdue?.lap ?? '',
                      after: minutes(r.overdue?.minutes ?? 0),
                      average: minutes(Math.round(r.overdue?.averageLap ?? 0)),
                    }}
                    components={{ strong: <strong /> }}
                  />
                </Text>
                <MarkDnf
                  number={r.number}
                  name={r.name}
                  noCards={r.noCards === true}
                  onMark={mark}
                />
              </Group>
            ))}
          </Stack>
        </Paper>
      )}
      {flash}
      {carrying.length > 0 && (
        <Text size="sm" c="dimmed">
          {i18next.t('course.notFlagged', {
            list: carrying
              .map((r) => i18next.t('course.carrying', { number: r.number, laps: r.carrying }))
              .join('; '),
          })}
        </Text>
      )}

      <Paper
        withBorder
        radius="md"
        p="md"
        component="section"
        aria-label={i18next.t('course.lapsByRider')}
      >
        <div
          role="region"
          aria-label={i18next.t('course.lapsScroll')}
          data-may-scroll
          tabIndex={0}
          style={{ overflowX: 'auto' }}
        >
          <Table miw={720} verticalSpacing={6}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{i18next.t('course.number')}</Table.Th>
                <Table.Th>{i18next.t('course.rider')}</Table.Th>
                <Table.Th>{i18next.t('course.class')}</Table.Th>
                {Array.from({ length: view.mostLaps }, (_, i) => (
                  <Table.Th key={i}>{i18next.t('course.lapN', { lap: i + 1 })}</Table.Th>
                ))}
                <Table.Th>{i18next.t('course.totalSoFar')}</Table.Th>
                {marking && (
                  <Table.Th>
                    <VisuallyHidden>{i18next.t('course.actions')}</VisuallyHidden>
                  </Table.Th>
                )}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r) => (
                <Table.Tr key={r.number} {...statusRow(r.state)}>
                  <Table.Td fw={700} style={statusBar(r.state)}>
                    {r.number}
                  </Table.Td>
                  <Table.Td>
                    {r.name} <StatusBadge status={r.state} short />
                  </Table.Td>
                  <Table.Td>{r.className}</Table.Td>
                  {r.lapStates.map((l, i) => (
                    <Table.Td key={i}>
                      <LapChip lap={l} />
                    </Table.Td>
                  ))}
                  <Table.Td fw={700}>
                    {r.state === 'dns' ? i18next.t('course.dnsShort') : r.total}
                  </Table.Td>
                  {marking && (
                    <Table.Td>
                      {canMark(r) && (
                        <Group justify="flex-end">
                          <MarkDnf
                            number={r.number}
                            name={r.name}
                            noCards={r.noCards === true}
                            onMark={mark}
                          />
                        </Group>
                      )}
                    </Table.Td>
                  )}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </div>
        {rows.length === 0 && (
          <Text c="dimmed" mt="sm">
            {view.riders.length === 0 ? i18next.t('course.noRiders') : i18next.t('course.noFilter')}
          </Text>
        )}
        <Text size="sm" c="dimmed" mt="sm">
          {i18next.t('course.key')}
        </Text>
      </Paper>
    </Stack>
  );
}

function LapChip({ lap }: { lap: CourseLap }) {
  const unscored = lap.kind === 'in' && lap.unscored === true;
  const look = unscored ? UNSCORED : LAP_LOOK[lap.kind];
  return (
    <span
      title={i18next.t(look.title)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 64,
        height: 32,
        borderRadius: 8,
        fontWeight: 700,
        background: look.bg,
        color: look.fg,
      }}
    >
      {lapText(lap)}
      {(lap.kind === 'due' || lap.kind === 'not_ridden' || unscored) && (
        <VisuallyHidden>{i18next.t(look.title)}</VisuallyHidden>
      )}
    </span>
  );
}

/**
 * A count's tile: 170 px where the row has room, never narrower than its heading, so in a narrow
 * window or a longer language a tile moves to the next row rather than its heading wrapping (#310).
 */
const TILE = { flex: '1 1 170px', minWidth: 'max-content' } as const;

function Stat(props: {
  label: string;
  value: string;
  of?: number;
  /** Someone has to act on it now: solid red. */
  alarm?: boolean;
  children?: ReactNode;
}) {
  return (
    <Paper
      withBorder
      radius="md"
      px="lg"
      py="sm"
      style={TILE}
      {...(props.alarm && { bg: 'var(--ts-error-solid)', c: 'white' })}
    >
      <Text size="sm" fw={700} tt="uppercase" {...(!props.alarm && { c: 'dimmed' })}>
        {props.label}
      </Text>
      <Text fz={28} fw={800} lh={1.2}>
        {props.value}
        {props.of !== undefined && (
          <Text span fz={18} fw={600} c="dimmed">
            {' '}
            {i18next.t('course.of', { n: props.of })}
          </Text>
        )}
      </Text>
      {props.children}
    </Paper>
  );
}
