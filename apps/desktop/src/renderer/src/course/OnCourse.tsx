import i18next from '../i18n';
import {
  Box,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
  VisuallyHidden,
} from '@mantine/core';
import type { CourseView, OpenEvent } from '../../../shared/ipc';
import { byConcern } from './byConcern';
import { clock, DayPicker, MarkDnf, minutes, useCourse, useDnf } from './shared';
import { ErrorAlert } from '../ErrorAlert';
import { isOut, statusTile } from '../riders/RiderStatus';

type Rider = CourseView['riders'][number];

interface Look {
  readonly bg: string;
  readonly fg: string;
  /** An outline. */
  readonly line?: string;
  readonly tag:
    | 'course.lateTag'
    | 'course.onCourseTag'
    | 'course.startTag'
    | 'course.inTag'
    | 'course.dnfShort'
    | 'course.dnsShort'
    | null;
  readonly words:
    | 'course.overdueWords'
    | 'course.onCourseWords'
    | 'course.startWords'
    | 'course.inWords'
    | 'course.dnfWords'
    | 'course.dnsWords'
    | 'course.notTodayWords';
}

/** Traffic-light colours; their text meets WCAG AA. */
const LOOK: Record<Rider['state'] | 'overdue', Look> = {
  /** On course, but no card for too long: solid red, so it's the first thing seen. */
  overdue: {
    bg: 'var(--ts-error-solid)',
    fg: 'white',
    tag: 'course.lateTag',
    words: 'course.overdueWords',
  },
  /** On course: outlined in red. */
  out: {
    bg: 'var(--ts-error-bg)',
    fg: 'var(--ts-error-fg)',
    line: 'var(--ts-error-ring)',
    tag: 'course.onCourseTag',
    words: 'course.onCourseWords',
  },
  waiting: {
    bg: 'var(--ts-quiet-bg)',
    fg: 'var(--ts-off-fg)',
    tag: 'course.startTag',
    words: 'course.startWords',
  },
  in: { bg: 'var(--ts-ok-solid)', fg: 'white', tag: 'course.inTag', words: 'course.inWords' },
  dnf: {
    bg: 'var(--ts-off-bg)',
    fg: 'var(--ts-off-fg)',
    tag: 'course.dnfShort',
    words: 'course.dnfWords',
  },
  dns: {
    bg: 'var(--ts-off-bg)',
    fg: 'var(--ts-off-fg)',
    tag: 'course.dnsShort',
    words: 'course.dnsWords',
  },
  not_riding: {
    bg: 'var(--ts-off-bg)',
    fg: 'var(--ts-off-fg)',
    tag: null,
    words: 'course.notTodayWords',
  },
};

const lookOf = (r: Rider) => LOOK[r.state === 'out' && r.overdue ? 'overdue' : r.state];

const ORDER: Record<Rider['state'], number> = {
  out: 0,
  waiting: 1,
  in: 2,
  dnf: 3,
  dns: 4,
  not_riding: 5,
};

/**
 * Still on course: who is still out, worked out only from the cards in and riders marked DNF
 * or DNS (decided 22 Nov 2026). The event can close when nobody is red: solid red and first for an
 * overdue rider, outlined in red for everyone else still out (25 Dec 2026).
 */
export function OnCourse({
  event,
  onCloseEvent,
}: {
  event: OpenEvent;
  /** Close down: go to Results to check them and mark them final. */
  onCloseEvent?: () => void;
}) {
  const { view, error, setError, reload, setDay } = useCourse(event);
  const { mark, flash } = useDnf(reload, setError, view?.day);

  if (!view) return error ? <ErrorAlert error={error} /> : null;
  const out = view.riders.filter((r) => r.state === 'out').sort(byConcern);
  const board = [...view.riders].sort((a, b) => ORDER[a.state] - ORDER[b.state] || byConcern(a, b));

  return (
    <Stack gap="lg" maw={1300}>
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>{i18next.t('course.stillOnCourse')}</Title>
          <Text c="dimmed">{i18next.t('course.onCourseIntro')}</Text>
        </div>
        <DayPicker view={view} onChange={setDay} />
      </Group>

      {error && <ErrorAlert error={error} onClose={() => setError(null)} />}

      <Group gap="md" wrap="wrap" align="stretch">
        {/* Solid red only while someone is overdue, as in the list below. */}
        <Count
          label={i18next.t('course.overdue')}
          value={view.counts.overdue}
          bg={view.counts.overdue ? LOOK.overdue.bg : 'var(--ts-quiet-bg)'}
          fg={view.counts.overdue ? LOOK.overdue.fg : 'var(--ts-off-fg)'}
        />
        <Count
          label={i18next.t('course.stillOnCourse')}
          value={view.counts.out}
          bg={view.counts.out ? LOOK.out.bg : 'var(--ts-ok-bg)'}
          fg={view.counts.out ? LOOK.out.fg : 'var(--ts-ok-fg)'}
          {...(view.counts.out > 0 && { line: LOOK.out.line })}
        />
        <Count
          label={i18next.t('course.finalIn')}
          value={view.counts.in}
          bg="var(--ts-ok-bg)"
          fg="var(--ts-ok-fg)"
        />
        <Count
          label={i18next.t('course.dnfShort')}
          value={view.counts.dnf}
          bg="var(--ts-quiet-bg)"
          fg="var(--ts-off-fg)"
        />
        <Count
          label={i18next.t('course.dnsShort')}
          value={view.counts.dns}
          bg="var(--ts-quiet-bg)"
          fg="var(--ts-off-fg)"
        />
      </Group>

      {flash}

      <Paper
        withBorder
        radius="md"
        p="md"
        component="section"
        aria-label={i18next.t('course.ridersOnCourse')}
      >
        {!view.started ? (
          <Text fz={20} fw={700} ta="center" py="lg">
            {i18next.t('course.startsAt', { time: view.startTime ?? '' })}
          </Text>
        ) : out.length === 0 ? (
          <Stack align="center" gap="sm" py="lg">
            <Text fz={22} fw={700} ta="center" c="var(--ts-ok-fg)">
              {view.riders.length === 0
                ? i18next.t('course.noRidersYet')
                : i18next.t('course.allAccounted')}
            </Text>
            {view.riders.length > 0 && onCloseEvent && (
              <Button size="md" onClick={onCloseEvent}>
                {i18next.t('course.closeEvent')}
              </Button>
            )}
          </Stack>
        ) : (
          <div
            role="region"
            aria-label={i18next.t('course.onCourseScroll')}
            tabIndex={0}
            style={{ overflowX: 'auto' }}
          >
            <Table miw={760} verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{i18next.t('course.number')}</Table.Th>
                  <Table.Th>{i18next.t('course.rider')}</Table.Th>
                  <Table.Th>{i18next.t('course.class')}</Table.Th>
                  <Table.Th>{i18next.t('course.lastCardIn')}</Table.Th>
                  <Table.Th>{i18next.t('course.sinceThen')}</Table.Th>
                  <Table.Th>
                    <VisuallyHidden>{i18next.t('course.actions')}</VisuallyHidden>
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {out.map((r) => (
                  <Table.Tr key={r.number}>
                    <Table.Td>
                      <Tile number={r.number} look={lookOf(r)} small />
                    </Table.Td>
                    <Table.Td fw={600}>{r.name}</Table.Td>
                    <Table.Td>{r.className}</Table.Td>
                    <Table.Td>
                      {r.lastCard
                        ? i18next.t('course.lapAt', {
                            lap: r.lastCard.lap,
                            time: clock(r.lastCard.at),
                          })
                        : i18next.t('course.noneYet', { time: view.startTime ?? '' })}
                    </Table.Td>
                    <Table.Td>
                      {minutes(r.minutesOut ?? 0)}
                      {r.overdue && (
                        <Text span fw={700} c="var(--ts-error-fg)">
                          {i18next.t('course.overdueTag')}
                        </Text>
                      )}
                    </Table.Td>
                    <Table.Td ta="right">
                      <MarkDnf
                        number={r.number}
                        name={r.name}
                        noCards={r.noCards === true}
                        onMark={mark}
                      />
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>
        )}
      </Paper>

      <Paper
        withBorder
        radius="md"
        p="md"
        component="section"
        aria-label={i18next.t('course.allRiders')}
      >
        <Group justify="space-between" wrap="wrap" mb="sm">
          <Title order={3} size="h4">
            {i18next.t('course.allRiders')}
          </Title>
          <Text size="sm" c="dimmed">
            {i18next.t('course.boardKey')}
          </Text>
        </Group>
        <ul
          aria-label={i18next.t('course.everyState')}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            listStyle: 'none',
            margin: 0,
            padding: 0,
          }}
        >
          {board.map((r) => (
            <li key={r.number}>
              <Tile number={r.number} look={lookOf(r)} state={r.state} />
            </li>
          ))}
        </ul>
      </Paper>
    </Stack>
  );
}

function Tile(props: {
  number: number;
  look: Look;
  /** DNF and DNS tiles take the shared DNF/DNS look (#162). */
  state?: Rider['state'];
  small?: boolean;
}) {
  const { look, state } = props;
  const out = state !== undefined && isOut(state) ? state : null;
  return (
    <div
      aria-label={i18next.t('course.tile', { number: props.number, words: i18next.t(look.words) })}
      role="img"
      {...(out && { 'data-rider-status': out })}
      style={{
        width: props.small ? 56 : 76,
        height: props.small ? 44 : 64,
        borderRadius: 10,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: props.small ? 20 : 22,
        lineHeight: 1.1,
        background: look.bg,
        color: look.fg,
        ...(look.line && { border: `2px solid ${look.line}` }),
        ...(out && statusTile(out)),
      }}
    >
      {props.number}
      {!props.small && look.tag && (
        <span style={{ fontSize: 12, fontWeight: 700 }}>{i18next.t(look.tag)}</span>
      )}
    </div>
  );
}

function Count(props: {
  label: string;
  value: number;
  bg: string;
  fg: string;
  /** An outline. */
  line?: string | undefined;
}) {
  return (
    <Box
      py={14}
      px="lg"
      style={{
        flex: '1 1 170px',
        // Always there, so a tile with an outline is the same size as one without.
        border: `2px solid ${props.line ?? 'transparent'}`,
        background: props.bg,
        color: props.fg,
        borderRadius: 12,
      }}
    >
      <Text size="sm" fw={700} tt="uppercase">
        {props.label}
      </Text>
      <Text fz={44} fw={800} lh={1.1}>
        {props.value}
      </Text>
    </Box>
  );
}
