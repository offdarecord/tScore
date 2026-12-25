import { expect, it } from 'vitest';
import { byConcern } from './byConcern';

it('puts overdue riders first, longest out at the top, then the rest by number', () => {
  const overdue = { lap: 2, minutes: 40, averageLap: 50 };
  const riders = [
    { number: 11, minutesOut: 95 },
    { number: 3, minutesOut: 85, overdue },
    { number: 2, minutesOut: 20 },
    { number: 32, minutesOut: 91, overdue },
    { number: 31, minutesOut: 85, overdue },
  ];
  expect([...riders].sort(byConcern).map((r) => r.number)).toEqual([32, 3, 31, 2, 11]);
});
