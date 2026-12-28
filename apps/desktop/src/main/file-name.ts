/** Names for the files and folders tScore suggests or writes (#606). Pure, and unit-tested. */

/** Windows' reserved device names, which can't be a file's name whatever its ending. */
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * A name that's safe as a file or folder name on Windows and macOS: no `<>:"/\|?*` or control
 * characters, no trailing dots or spaces, no reserved device name, at most 100 characters.
 */
export function safeName(name: string, fallback = 'results'): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex -- control characters aren't allowed in names
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .replace(/[. ]+$/, '');
  if (!cleaned) return fallback;
  return RESERVED.test(cleaned.split('.')[0] ?? '') ? `_${cleaned}` : cleaned;
}
