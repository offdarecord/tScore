/**
 * Errors on a screen reach the diagnostic log (#413): uncaught errors, unhandled promise
 * failures, and errors React reports. Before this, a screen could fail with nothing in the log.
 * Main checks and trims each one (quoted text left out, so nothing typed reaches the log).
 */
import type { RendererErrorInfo } from '../../shared/ipc';

/** At most this many a minute, so an error repeating every frame can't flood the log. */
const PER_MINUTE = 20;
let minute = 0;
let sent = 0;

const screenName = () => (window.location.hash === '#live' ? 'big screen' : 'desk');

/** Send one error to the log. Never throws. */
export function reportScreenError(kind: RendererErrorInfo['kind'], err: unknown): void {
  try {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) {
      minute = now;
      sent = 0;
    }
    if (++sent > PER_MINUTE) return;
    const e = err instanceof Error ? err : null;
    void window.tscore
      ?.rendererError?.({
        kind,
        screen: screenName(),
        name: e?.name ?? typeof err,
        message: e?.message ?? (typeof err === 'string' ? err : ''),
        stack: e?.stack ?? '',
      })
      .catch(() => undefined);
  } catch {
    // Logging must never break the screen.
  }
}

/** Listen for uncaught errors and unhandled promise failures on this window. */
export function watchScreenErrors(): void {
  window.addEventListener('error', (ev) => reportScreenError('error', ev.error ?? ev.message));
  window.addEventListener('unhandledrejection', (ev) => reportScreenError('rejection', ev.reason));
}

/** React's own error reports, for `createRoot`: logged, and still shown in the console. */
export const reactErrorOptions = {
  onUncaughtError: (err: unknown) => {
    reportScreenError('react', err);
    console.error(err);
  },
  onCaughtError: (err: unknown) => {
    reportScreenError('react', err);
    console.error(err);
  },
};
