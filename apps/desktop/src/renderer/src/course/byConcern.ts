import type { CourseView } from '../../../shared/ipc';

type Rider = Pick<CourseView['riders'][number], 'number' | 'overdue' | 'minutesOut'>;

/** Overdue riders first, the one out longest at the top; everyone else by number. */
export function byConcern(a: Rider, b: Rider): number {
  if (a.overdue && b.overdue && a.minutesOut !== b.minutesOut) {
    return (b.minutesOut ?? 0) - (a.minutesOut ?? 0);
  }
  if (!a.overdue !== !b.overdue) return a.overdue ? -1 : 1;
  return a.number - b.number;
}
