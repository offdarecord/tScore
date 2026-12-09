import { app, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';

/**
 * Automated tests on a developer's laptop (`TSCORE_TEST_HIDDEN`, development builds only): the
 * app's windows open off-screen without taking focus, so a long test run doesn't pop up windows
 * over whatever the person is doing. They still run as if on screen: no background throttling,
 * and Windows' check for covered windows is off, so timers, the camera and painting carry on.
 */
export const hiddenForTests = !app.isPackaged && !!process.env['TSCORE_TEST_HIDDEN'];

/** Far off every screen, but a real position, so the window keeps its size and paints. */
const OFF_SCREEN = -20_000;

/** Call before the app is ready. */
export function prepareHiddenWindows(): void {
  if (!hiddenForTests) return;
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
  app.commandLine.appendSwitch('disable-renderer-backgrounding');
  app.commandLine.appendSwitch('disable-background-timer-throttling');
}

/** A window's options, moved off-screen and kept running when hidden for tests. */
export function testWindowOptions(
  options: BrowserWindowConstructorOptions,
): BrowserWindowConstructorOptions {
  if (!hiddenForTests) return options;
  return {
    ...options,
    x: OFF_SCREEN,
    y: OFF_SCREEN,
    skipTaskbar: true,
    webPreferences: { ...options.webPreferences, backgroundThrottling: false },
  };
}

/** Show a window, without taking focus when hidden for tests. */
export function showWindow(win: BrowserWindow, focus = false): void {
  if (hiddenForTests) {
    win.showInactive();
    return;
  }
  win.show();
  if (focus) win.focus();
}
