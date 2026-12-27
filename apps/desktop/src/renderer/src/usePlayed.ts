import { useReducedMotion } from '@mantine/hooks';
import { useEffect, useState } from 'react';

/**
 * How far through a pop-up's animation it is, from 0 to 1, while `playing`. It goes round for as
 * long as the pop-up is open, or `times` times and then rests on `rest`. When the laptop is set to
 * reduce motion it's always `rest`: the frame that says the most standing still.
 */
export function usePlayed(
  playing: boolean,
  { ms, rest, times = Infinity }: { ms: number; rest: number; times?: number },
): number {
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!playing || still) return;
    const started = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // The first frame's time can be a moment before `started`.
      const played = Math.max(0, now - started) / ms;
      if (played >= times) {
        setAt(rest);
        return;
      }
      setAt(played % 1);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, still, ms, rest, times]);
  return still ? rest : at;
}

/** A smooth start and stop: 0 to 1 as `x` goes from 0 to 1, and held outside that. */
export const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
