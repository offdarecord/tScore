import { useEffect, useRef } from 'react';

/** Whether a key goes into a box being typed in (a switch or a radio button isn't one). */
export function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
    return true;
  }
  return (
    target instanceof HTMLInputElement &&
    !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(target.type)
  );
}

/**
 * Ctrl+Z calls `undo` (the scan desk's Undo, #292, and the Review queue's), unless typing in a
 * box, which keeps its own undo. `boxToo` says a box may be undone from all the same: Manual
 * entry's empty rider box, where the cursor waits after a save.
 */
export function useUndoKey(
  undo: () => void,
  boxToo: (target: EventTarget | null) => boolean = () => false,
): void {
  const ref = useRef({ undo, boxToo });
  useEffect(() => {
    ref.current = { undo, boxToo };
  });
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.key === 'z' || e.key === 'Z') && e.ctrlKey && !e.altKey && !e.shiftKey) {
        if (typingIn(e.target) && !ref.current.boxToo(e.target)) return;
        e.preventDefault();
        ref.current.undo();
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);
}
