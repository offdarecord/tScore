/**
 * The scan desk's line about the camera's light, for the log: checked and cut down to known
 * settings, numbers and short words, so nothing else from the renderer reaches the log (ADR 0012).
 * Pure, so a test can say what's kept.
 */
import {
  DESK_LIGHT_SETTINGS,
  type DeskLightInfo,
  type DeskLightRange,
  type SaveScan,
} from '../shared/ipc';

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

const word = (x: unknown): x is string => typeof x === 'string' && /^[a-z-]{1,24}$/i.test(x);

/** What the camera lets tScore change (#595): known settings, each a range or its modes. */
function lightRanges(raw: unknown): Record<string, DeskLightRange> {
  const from = (raw ?? {}) as Record<string, unknown>;
  const out: Record<string, DeskLightRange> = {};
  for (const k of DESK_LIGHT_SETTINGS) {
    const v = from[k];
    if (Array.isArray(v)) {
      out[k] = v.filter(word).slice(0, 8);
      continue;
    }
    const r = (v ?? {}) as Record<string, unknown>;
    const min = num(r['min']);
    const max = num(r['max']);
    const step = num(r['step']);
    if (min !== null && max !== null) out[k] = { min, max, ...(step !== null && { step }) };
  }
  return out;
}

/** Row numbers, whole and in reach, or null when there are none. */
const rowNumbers = (x: unknown): number[] | null => {
  const rows = Array.isArray(x) ? x.filter((n) => Number.isInteger(n) && n > 0 && n <= 99) : [];
  return rows.length > 0 ? rows.slice(0, 40) : null;
};

/**
 * A scanned card's part of its log line: tries at its QR code, its paper's light (#595), and the
 * rows its frames differed on.
 */
export function cardPictureLine(
  scan: Pick<SaveScan, 'labelTries' | 'paper' | 'framesDiffer'>,
): Pick<SaveScan, 'labelTries' | 'paper'> & { outvoted?: number[]; between?: number[] } {
  const tries = num(scan.labelTries);
  const level = num(scan.paper?.level);
  const flat = num(scan.paper?.flat);
  const outvoted = rowNumbers(scan.framesDiffer?.outvoted);
  const between = rowNumbers(scan.framesDiffer?.between);
  return {
    ...(tries !== null && tries > 0 && { labelTries: tries }),
    ...(level !== null && flat !== null && { paper: { level, flat } }),
    ...(outvoted && { outvoted }),
    ...(between && { between }),
  };
}

/** The line to log, or null if the message isn't one. */
export function deskLightLine(info: unknown): DeskLightInfo | null {
  const i = (info ?? {}) as Record<string, unknown>;
  const why = i['why'];
  if (why !== 'start' && why !== 'every' && why !== 'changed') return null;
  const raw = (i['settings'] ?? {}) as Record<string, unknown>;
  const settings: Record<string, number | string> = {};
  for (const k of DESK_LIGHT_SETTINGS) {
    const v = raw[k];
    if (num(v) !== null) settings[k] = v as number;
    else if (word(v)) settings[k] = v;
  }
  const l = i['level'] as Record<string, unknown> | null | undefined;
  const min = num(l?.['min']);
  const mean = num(l?.['mean']);
  const max = num(l?.['max']);
  const p = i['pace'] as Record<string, unknown> | null | undefined;
  const span = (x: unknown) => {
    const o = x as Record<string, unknown> | null | undefined;
    const mean = num(o?.['mean']);
    const max = num(o?.['max']);
    return mean !== null && max !== null ? { mean, max } : null;
  };
  const rest = p?.['rest'] as Record<string, unknown> | null | undefined;
  const pace = p
    ? {
        frames: num(p['frames']) ?? 0,
        loopMs: span(p['loopMs']),
        screenMs: span(p['screenMs']),
        slowFrames: num(p['slowFrames']) ?? 0,
        cards: num(p['cards']) ?? 0,
        saveMs: span(p['saveMs']),
        ...(p['liftMs'] !== undefined && { liftMs: span(p['liftMs']) }),
        ...(num(p['swaps']) !== null && { swaps: num(p['swaps']) ?? 0 }),
        ...(rest && {
          rest: {
            restedMs: num(rest['restedMs']) ?? 0,
            woke: num(rest['woke']) ?? 0,
            missed: num(rest['missed']) ?? 0,
            stopped: rest['stopped'] === true,
          },
        }),
      }
    : null;
  return {
    camera: typeof i['camera'] === 'string' ? i['camera'].slice(0, 120) : '',
    why,
    adjusting: i['adjusting'] === true,
    settings,
    ...(why === 'start' && i['can'] !== undefined && { can: lightRanges(i['can']) }),
    frames: num(i['frames']) ?? 0,
    level: min !== null && mean !== null && max !== null ? { min, mean, max } : null,
    flickers: num(i['flickers']) ?? 0,
    biggestStep: num(i['biggestStep']) ?? 0,
    seconds: num(i['seconds']) ?? 0,
    ...(pace && { pace }),
  };
}
