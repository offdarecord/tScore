import { Alert, Button, Group, Kbd, NativeSelect, Text } from '@mantine/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import i18next, { dateLocaleNow } from '../i18n';
import type { AppError, CourseView, Outcome, RiderChange } from '../../../shared/ipc';

/** How often the screens refresh on their own, so "overdue" keeps up with the clock. */
const REFRESH_MS = 30_000;

/** The course view for a day, refreshed every 30 s and whenever the window comes back. */
export function useCourse(changed: unknown) {
  const [day, setDay] = useState<number | undefined>(undefined);
  const [view, setView] = useState<CourseView | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const apply = useCallback((r: Outcome<CourseView>) => {
    if (r.ok) {
      setView(r.value);
      setError(null);
    } else setError(r.error);
  }, []);
  const load = useCallback(async () => apply(await window.tscore.course(day)), [apply, day]);

  useEffect(() => {
    void window.tscore.course(day).then(apply);
    const timer = setInterval(() => void load(), REFRESH_MS);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [apply, day, load, changed]);

  return { view, error, setError, reload: load, setDay };
}

export function DayPicker(props: { view: CourseView; onChange: (day: number) => void }) {
  if (props.view.days.length < 2) return null;
  return (
    <NativeSelect
      label={i18next.t('course.day')}
      w={110}
      value={String(props.view.day)}
      data={props.view.days.map((d) => ({
        value: String(d),
        label: i18next.t('course.dayN', { day: d }),
      }))}
      onChange={(e) => props.onChange(Number(e.currentTarget.value))}
    />
  );
}

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString(dateLocaleNow(), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

export const minutes = (m: number) =>
  m < 60
    ? i18next.t('course.minutes', { m })
    : i18next.t('course.hours', { h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0') });

/** What the desk can mark a rider from Progress or Still on course. */
export type OutMark = 'dnf' | 'dns';

/**
 * Mark a rider DNF on the day shown, or DNS, with Undo. Uses the Riders screen's own change
 * (logged). Overdue never marks anyone by itself; the desk decides. On a multi-day event a DNF is
 * that day only: a rider who didn't finish day 1 can still ride day 2 (#416). DNS is for the whole
 * event, and is offered only for a rider with no card in on any day.
 */
export function useDnf(
  reload: () => Promise<void>,
  onError: (e: AppError) => void,
  day: number | undefined,
) {
  const [done, setDone] = useState<{
    number: number;
    name: string;
    as: OutMark;
    /** Their riding status before, for Undo. */
    before: RiderChange;
  } | null>(null);

  async function mark(number: number, name: string, as: OutMark) {
    const was = (await window.tscore.riders()).find((r) => r.number === number);
    const before: RiderChange = {
      status: was?.status ?? 'riding',
      ...(was?.dnfDays && { dnfDays: was.dnfDays }),
    };
    const earlier = was?.status === 'dnf' ? (was.dnfDays ?? []) : [];
    const change: RiderChange =
      as === 'dns'
        ? { status: 'dns' }
        : { status: 'dnf', dnfDays: [...new Set([...earlier, day ?? 1])] };
    const r = await window.tscore.updateRider(number, change);
    if (!r.ok) return onError(r.error);
    setDone({ number, name, as, before });
    await reload();
  }

  async function undo() {
    if (!done) return;
    const r = await window.tscore.updateRider(done.number, done.before);
    if (!r.ok) return onError(r.error);
    setDone(null);
    await reload();
  }

  const flash = done ? (
    <Alert color="gray" role="status" withCloseButton onClose={() => setDone(null)}>
      <Group justify="space-between" wrap="wrap" gap="sm">
        <span>
          {i18next.t(done.as === 'dns' ? 'course.markedDns' : 'course.markedDnf', {
            number: done.number,
            name: done.name,
          })}
        </span>
        <Button variant="default" size="xs" onClick={() => void undo()}>
          {i18next.t('course.undo')}
        </Button>
      </Group>
    </Alert>
  ) : null;

  return { mark, flash };
}

const ASK = {
  dnf: { ask: 'course.markDnfAsk', confirm: 'course.markConfirm', mark: 'course.markDnf' },
  dns: { ask: 'course.markDnsAsk', confirm: 'course.markDnsConfirm', mark: 'course.markDns' },
} as const satisfies Record<OutMark, { ask: string; confirm: string; mark: string }>;

/**
 * "Mark DNF…", then a confirm step in place. With `noCards` (no card in on any day), "Mark DNS…"
 * beside it: a rider who never handed in a card may not have started at all. The confirm button
 * takes the focus, so Enter marks them and Esc cancels; the keys show only while it has it, as two
 * riders can be at this step at once.
 */
export function MarkDnf(props: {
  number: number;
  name: string;
  noCards?: boolean;
  onMark: (number: number, name: string, as: OutMark) => Promise<void>;
}) {
  const [asking, setAsking] = useState<OutMark | null>(null);
  const [focused, setFocused] = useState(false);
  const marking = useRef(false);

  /** Once only: a second Enter would record "already marked" as what Undo goes back to. */
  async function confirm(as: OutMark) {
    if (marking.current) return;
    marking.current = true;
    try {
      await props.onMark(props.number, props.name, as);
    } finally {
      marking.current = false;
    }
  }

  if (!asking) {
    const offer: OutMark[] = props.noCards ? ['dns', 'dnf'] : ['dnf'];
    return (
      <Group gap="xs" wrap="nowrap">
        {offer.map((as) => (
          <Button key={as} variant="default" onClick={() => setAsking(as)}>
            {i18next.t(ASK[as].ask)}
          </Button>
        ))}
      </Group>
    );
  }
  // Hidden, not taken out, so the buttons don't move as the focus comes and goes.
  const key = (name: 'keys.enter' | 'keys.esc') => (
    <Kbd style={{ visibility: focused ? 'visible' : 'hidden' }}>{i18next.t(name)}</Kbd>
  );
  return (
    <Group
      gap="xs"
      wrap="nowrap"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setAsking(null);
        // Enter still held down from the first step doesn't confirm the second.
        if (e.key === 'Enter' && e.repeat) e.preventDefault();
      }}
    >
      <Text fw={600} size="sm">
        {i18next.t(ASK[asking].confirm, { number: props.number })}
      </Text>
      <Button
        color="red.9"
        autoFocus
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => void confirm(asking)}
        rightSection={key('keys.enter')}
      >
        {i18next.t(ASK[asking].mark)}
      </Button>
      <Button variant="default" onClick={() => setAsking(null)} rightSection={key('keys.esc')}>
        {i18next.t('course.cancel')}
      </Button>
    </Group>
  );
}
