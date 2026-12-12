/**
 * The big screen (live scores): a second window, full screen on the external monitor (HDMI) if
 * one is plugged in, otherwise an ordinary window the desk can drag there. It has no controls:
 * it shows the open event's results and refreshes itself. It closes only from the desk (Close live
 * scores) or its window's ✕, never Esc, which is too easy to hit by accident. F11 or a double-click
 * toggles full screen.
 *
 * Same renderer and preload as the desk window, opened at `#live`, so it can't disagree with
 * the Results screen or the PDF.
 */
import { join } from 'node:path';
import { app, BrowserWindow, screen, shell } from 'electron';
import { t } from './i18n';
import type { LiveWindowState } from '../shared/ipc';
import { hiddenForTests, showWindow, testWindowOptions } from './test-windows';
import { watchWindow } from './watch';

let live: BrowserWindow | null = null;
let onSecondScreen = false;

export function liveWindowState(): LiveWindowState {
  return { open: live !== null && !live.isDestroyed(), secondScreen: onSecondScreen };
}

/** `lang`: the open event's results language (#310); the page follows a change by itself. */
export function showLiveWindow(
  desk: BrowserWindow | null,
  rendererUrl: string | undefined,
  lang: string,
) {
  if (live && !live.isDestroyed()) {
    showWindow(live, true);
    return liveWindowState();
  }
  const deskDisplay = desk
    ? screen.getDisplayMatching(desk.getBounds())
    : screen.getPrimaryDisplay();
  const other = screen.getAllDisplays().find((d) => d.id !== deskDisplay.id);
  onSecondScreen = other !== undefined;
  const area = (other ?? deskDisplay).workArea;
  live = new BrowserWindow(
    testWindowOptions({
      x: area.x + (other ? 0 : 40),
      y: area.y + (other ? 0 : 40),
      width: other ? area.width : Math.min(1280, area.width - 80),
      height: other ? area.height : Math.min(720, area.height - 80),
      // Hidden for tests, it never fills a screen the person is using.
      fullscreen: onSecondScreen && !hiddenForTests,
      show: !hiddenForTests,
      title: t('dialog.liveTitle'),
      autoHideMenuBar: true,
      backgroundColor: '#ffffff',
      ...(!app.isPackaged && { icon: join(__dirname, '../../build/icon.ico') }),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    }),
  );
  watchWindow(live, 'big screen');
  live.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  live.webContents.on('will-navigate', (event) => event.preventDefault());
  if (hiddenForTests) showWindow(live);
  live.on('closed', () => {
    live = null;
    onSecondScreen = false;
  });
  if (rendererUrl && !app.isPackaged) {
    void live.loadURL(`${rendererUrl}?lang=${encodeURIComponent(lang)}#live`);
  } else {
    void live.loadFile(join(__dirname, '../renderer/index.html'), {
      query: { lang },
      hash: 'live',
    });
  }
  return liveWindowState();
}

export function closeLiveWindow(): LiveWindowState {
  if (live && !live.isDestroyed()) live.close();
  live = null;
  onSecondScreen = false;
  return liveWindowState();
}

/** Toggle full screen (for the page's double-click). */
export function toggleLiveFullScreen(): void {
  if (live && !live.isDestroyed()) live.setFullScreen(!live.isFullScreen());
}
