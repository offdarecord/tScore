/**
 * How large the screens are drawn (Display in the top bar, or Ctrl and +, − or 0). By default
 * they fit the laptop: tScore's screens are laid out for a 1366 × 768 laptop, and a 1920 × 1080
 * one that Windows sets to 150% has less room than that (1280 × 720), so they're drawn a little
 * smaller there. Pure, so a test can say what each laptop gets.
 */
import { SCREEN_SIZES, type ScreenSize } from '../shared/ipc';

/** The room a screen is laid out for: a maximised window on a 1366 × 768 laptop at 100%. */
const ROOM = { width: 1366, height: 689 };
/** The window's title bar, which the screen's free area still includes. */
const TITLE_BAR = 32;
/** Never drawn smaller than this to fit: the words must stay readable in a tent. */
const SMALLEST_FIT = 0.9;
/** Each choice, against what fits the screen. */
const AGAINST_FIT: Readonly<Record<ScreenSize, number>> = { smaller: 0.9, fit: 1, larger: 1.2 };

export interface Area {
  readonly width: number;
  readonly height: number;
}

/** How large to draw the screens (1 is full size) on a screen with this free area. */
export function drawnSize(area: Area, choice: ScreenSize): number {
  const fits = Math.min(area.width / ROOM.width, (area.height - TITLE_BAR) / ROOM.height, 1);
  // Rounded down to a whole per cent, so what fits still fits.
  const fit = Math.max(SMALLEST_FIT, Math.floor(fits * 100) / 100);
  return Math.round(fit * AGAINST_FIT[choice] * 100) / 100;
}

/** Whether the desk's window opens maximised: on a laptop with no room to spare. */
export function opensMaximised(area: Area): boolean {
  return area.width < 1440 || area.height < 860;
}

/** The choice a key press makes, or null when it isn't one of these keys. */
export function sizeForKey(
  key: { readonly key: string; readonly mod: boolean; readonly alt: boolean },
  now: ScreenSize,
): ScreenSize | null {
  if (!key.mod || key.alt) return null;
  if (key.key === '0') return 'fit';
  const step = key.key === '+' || key.key === '=' ? 1 : key.key === '-' || key.key === '_' ? -1 : 0;
  if (step === 0) return null;
  const at = SCREEN_SIZES.indexOf(now) + step;
  return SCREEN_SIZES[Math.max(0, Math.min(SCREEN_SIZES.length - 1, at))] ?? now;
}

export function isScreenSize(v: unknown): v is ScreenSize {
  return SCREEN_SIZES.some((s) => s === v);
}
