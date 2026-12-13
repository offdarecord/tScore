import { Alert, Button, Group, NativeSelect, Text } from '@mantine/core';
import { useCallback, useEffect, useState } from 'react';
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

/**
 * Mark a rider DNF on the day shown, with Undo. Uses the Riders screen's own change (logged).
 * Overdue never marks anyone DNF by itself; the desk decides. On a multi-day event it's that day
 * only: a rider who didn't finish day 1 can still ride day 2 (#416).
 */
export function useDnf(
  reload: () => Promise<void>,
  onError: (e: AppError) => void,
  day: number | undefined,
) {
  const [done, setDone] = useState<{
    number: number;
    name: string;
    /** Their riding status before, for Undo. */
    before: RiderChange;
  } | null>(null);

  async function mark(number: number, name: string) {
    const was = (await window.tscore.riders()).find((r) => r.number === number);
    const before: RiderChange = {
      status: was?.status ?? 'riding',
      ...(was?.dnfDays && { dnfDays: was.dnfDays }),
    };
    const earlier = was?.status === 'dnf' ? (was.dnfDays ?? []) : [];
    const dnfDays = [...new Set([...earlier, day ?? 1])];
    const r = await window.tscore.updateRider(number, { status: 'dnf', dnfDays });
    if (!r.ok) return onError(r.error);
    setDone({ number, name, before });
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
        <span>{i18next.t('course.markedDnf', { number: done.number, name: done.name })}</span>
        <Button variant="default" size="xs" onClick={() => void undo()}>
          {i18next.t('course.undo')}
        </Button>
      </Group>
    </Alert>
  ) : null;

  return { mark, flash };
}

/** "Mark DNF…", then a confirm step in place. */
export function MarkDnf(props: {
  number: number;
  name: string;
  onMark: (number: number, name: string) => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant="default" onClick={() => setAsking(true)}>
        {i18next.t('course.markDnfAsk')}
      </Button>
    );
  }
  return (
    <Group gap="xs" wrap="nowrap">
      <Text fw={600} size="sm">
        {i18next.t('course.markConfirm', { number: props.number })}
      </Text>
      <Button color="red.9" onClick={() => void props.onMark(props.number, props.name)}>
        {i18next.t('course.markDnf')}
      </Button>
      <Button variant="default" onClick={() => setAsking(false)}>
        {i18next.t('course.cancel')}
      </Button>
    </Group>
  );
}
