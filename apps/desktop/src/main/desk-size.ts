import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, screen, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import type { ScreenSize } from '../shared/ipc';
import { drawnSize, isScreenSize, opensMaximised, sizeForKey, type Area } from './screen-size';
import { hiddenForTests } from './test-windows';

// Draws the desk's window to suit the screen it's on (screen-size.ts has the rule). The choice is
// kept per laptop in screen-size.json, not in the event. The big screen has its own size.

/** The smallest window, at full size: every screen is checked to fit it (layout-fit.spec.ts). */
const SMALLEST: Area = { width: 1024, height: 700 };

const file = () => join(app.getPath('userData'), 'screen-size.json');

export function chosenSize(): ScreenSize {
  try {
    const data = JSON.parse(readFileSync(file(), 'utf8')) as Record<string, unknown>;
    return isScreenSize(data['size']) ? data['size'] : 'fit';
  } catch {
    // Never chosen, or damaged: fit the screen.
    return 'fit';
  }
}

/**
 * The free area of the screen the window is on. Automated tests get one with room to spare,
 * whatever laptop they run on, or the one they ask for (TSCORE_TEST_SCREEN, "1280x672").
 */
function area(win?: BrowserWindow): Area {
  if (!app.isPackaged && process.env['TSCORE_TEST_USER_DATA']) {
    const [width, height] = (process.env['TSCORE_TEST_SCREEN'] ?? '').split('x').map(Number);
    return width && height ? { width, height } : { width: 1920, height: 1032 };
  }
  return (win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay()).workArea;
}

/** The smallest the window may be: as much room as the checked size, and never past the screen. */
function smallest(on: Area, drawn: number): Area {
  return {
    width: Math.min(on.width, Math.ceil(SMALLEST.width * drawn)),
    height: Math.min(on.height, Math.ceil(SMALLEST.height * drawn)),
  };
}

/** The window's size to open at, within the screen. */
export function openingSize(): {
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
} {
  const on = area();
  const min = smallest(on, drawnSize(on, chosenSize()));
  return {
    width: Math.max(min.width, Math.min(1280, on.width)),
    height: Math.max(min.height, Math.min(800, on.height)),
    minWidth: min.width,
    minHeight: min.height,
  };
}

/** Fill a screen with no room to spare. (Hidden for tests, it's already that size.) */
export function fillSmallScreen(win: BrowserWindow): void {
  if (!hiddenForTests && opensMaximised(area(win))) win.maximize();
}

let desk: BrowserWindow | null = null;
let logged = '';

/** Draw the desk's screens at the right size for the screen it's on now. */
function draw(): void {
  if (!desk || desk.isDestroyed()) return;
  const on = area(desk);
  const drawn = drawnSize(on, chosenSize());
  if (Math.abs(desk.webContents.getZoomFactor() - drawn) > 0.001) {
    desk.webContents.setZoomFactor(drawn);
  }
  const min = smallest(on, drawn);
  desk.setMinimumSize(min.width, min.height);
  const [width = 0, height = 0] = desk.getSize();
  if (!desk.isMaximized() && (width < min.width || height < min.height)) {
    desk.setSize(Math.max(width, min.width), Math.max(height, min.height));
  }
}

/** The window's size and how large it's drawn, for the log, when either has changed. */
function logSize(): void {
  if (!desk || desk.isDestroyed() || desk.isMinimized()) return;
  const [width, height] = desk.getContentSize();
  const line = {
    width,
    height,
    drawn: Math.round(desk.webContents.getZoomFactor() * 100) / 100,
    choice: chosenSize(),
    maximised: desk.isMaximized(),
  };
  if (JSON.stringify(line) === logged) return;
  logged = JSON.stringify(line);
  log.info('window size', line);
}

/** Keep the desk's window drawn to suit its screen, from when it opens. */
export function sizeDesk(win: BrowserWindow): void {
  desk = win;
  // Its own size: by default every window showing tScore's pages, the big screen too, shares one.
  win.webContents.setZoomMode('isolated');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const again = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      draw();
      logSize();
    }, 500);
  };
  win.webContents.on('did-finish-load', () => {
    draw();
    again();
  });
  win.on('resize', again);
  win.on('move', again);
  screen.on('display-metrics-changed', again);
  win.on('closed', () => {
    clearTimeout(timer);
    screen.off('display-metrics-changed', again);
    desk = null;
  });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const mod = process.platform === 'darwin' ? input.meta : input.control;
    const size = sizeForKey({ key: input.key, mod, alt: input.alt }, chosenSize());
    if (!size) return;
    event.preventDefault();
    chooseSize(size);
  });
}

/** Keep the choice on this laptop, and draw the screens at it now. */
export function chooseSize(size: ScreenSize): void {
  try {
    writeFileSync(file(), JSON.stringify({ size }));
  } catch (err) {
    log.warn('screen size: could not save screen-size.json', err);
  }
  draw();
  logSize();
}
