import { useEffect, useState } from 'react';
import type { OpenEvent } from '../../../shared/ipc';

/** Which of the steps before the event are done, for the side menu. */
export interface BeforeEvent {
  readonly setup: boolean;
  readonly riders: boolean;
  readonly labels: boolean;
  /** Labels not printed yet. A count, never a warning: a club may not use labels. */
  readonly toPrint: number;
}

const NOTHING_YET: BeforeEvent = { setup: false, riders: false, labels: false, toPrint: 0 };

/**
 * Worked out by the Pre-event check, so the menu's ticks and that screen always agree. Asked again
 * whenever the event changes: its setup, its riders, or labels printed.
 */
export function useBeforeEvent(event: OpenEvent): BeforeEvent {
  const [before, setBefore] = useState(NOTHING_YET);
  useEffect(() => {
    let live = true;
    void window.tscore.preEventCheck().then((r) => {
      if (!live || !r.ok) return;
      const ok = (id: 'setup' | 'riders' | 'labels') =>
        r.value.items.some((i) => i.id === id && i.state === 'ok');
      setBefore({
        setup: ok('setup'),
        riders: ok('riders'),
        labels: ok('labels'),
        toPrint: r.value.labelsToPrint,
      });
    });
    return () => {
      live = false;
    };
  }, [event]);
  return before;
}
