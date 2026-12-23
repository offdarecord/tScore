import { useEffect, useState } from 'react';
import type { LiveWindowState } from '../../../shared/ipc';

export interface LiveWindow {
  /** Null until tScore has said whether the big screen is open. */
  readonly state: LiveWindowState | null;
  /**
   * The desk has just opened or closed it with the button, which is then replaced by its
   * opposite: that one takes the focus, so the keyboard doesn't lose its place.
   */
  readonly byDesk: boolean;
  readonly toggle: () => void;
}

/** The big-screen window, as the desk sees it: whether it's open, and a way to open or close it. */
export function useLiveWindow(): LiveWindow {
  const [state, setState] = useState<LiveWindowState | null>(null);
  const [byDesk, setByDesk] = useState(false);

  useEffect(() => {
    void window.tscore.liveWindowState().then(setState);
    // The big screen can also be closed with its window's ✕; keep the desk in step.
    const timer = setInterval(() => {
      void window.tscore.liveWindowState().then((now) => {
        setByDesk(false);
        setState(now);
      });
    }, 2_000);
    return () => clearInterval(timer);
  }, []);

  const toggle = () =>
    void (state?.open ? window.tscore.closeLiveScores() : window.tscore.showLiveScores()).then(
      (now) => {
        setByDesk(true);
        setState(now);
      },
    );
  return { state, byDesk, toggle };
}
