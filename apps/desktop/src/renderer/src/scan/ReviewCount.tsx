import { Badge } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { OpenEvent } from '../../../shared/ipc';

/**
 * How many cards wait in the open event's Review queue (#201). Read when the event opens, then
 * kept up to date as cards are scanned, reviewed or typed in, on any screen.
 */
export function useReviewCount(event: OpenEvent): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let live = true;
    const stop = window.tscore.onReviewCount((n) => live && setCount(n));
    void window.tscore.reviewQueue().then((r) => live && r.ok && setCount(r.value.length));
    return () => {
      live = false;
      stop();
    };
  }, [event.folder]);
  return count;
}

/**
 * The red count of cards waiting for review. Nothing when the queue is empty. Red 9 keeps the
 * white figures at 4.5:1 or better in light and dark mode.
 */
export function ReviewCountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <Badge color="red.9" variant="filled" size="lg" circle={count < 10}>
      {count}
    </Badge>
  );
}
