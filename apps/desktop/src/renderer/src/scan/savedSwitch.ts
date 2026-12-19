import { useState } from 'react';

/** A switch on the scan desk, on unless turned off, remembered on this laptop. */
export function useSavedSwitch(key: string): readonly [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(key) !== 'off';
    } catch {
      return true;
    }
  });
  return [
    on,
    (next) => {
      setOn(next);
      try {
        localStorage.setItem(key, next ? 'on' : 'off');
      } catch {
        // Not remembered: fine.
      }
    },
  ];
}
