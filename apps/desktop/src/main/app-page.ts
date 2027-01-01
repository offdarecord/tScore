/**
 * Which page is tScore's own, and what it may ask the laptop for (ADR 0010). Used to check who is
 * calling the main process, where a window may go, and permissions.
 */
import { pathToFileURL } from 'node:url';

/**
 * Whether `url` is the page at `page` (a full path), whatever its ?query or #hash. Windows paths
 * are compared without case, and the folder may be on another computer.
 */
export function isPage(url: string, page: string, platform = process.platform): boolean {
  const windows = platform === 'win32';
  let asked: URL;
  let path: string;
  try {
    asked = new URL(url);
    path = decodeURIComponent(asked.pathname);
  } catch {
    // Not an address at all, so not the app's page.
    return false;
  }
  const own = pathToFileURL(page, { windows });
  if (asked.protocol !== 'file:' || asked.host !== own.host) return false;
  const fold = (p: string) => (windows ? p.toLowerCase() : p);
  return fold(path) === fold(decodeURIComponent(own.pathname));
}

/** What the screens use: the document camera (never a microphone), and the Copy buttons. */
export function isNeeded(permission: string, media: readonly string[] = []): boolean {
  if (permission === 'media') return !media.includes('audio');
  return permission === 'clipboard-sanitized-write';
}
