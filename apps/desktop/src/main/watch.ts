/**
 * Things that happen to tScore rather than things it does, for the log (ADR 0012): the laptop
 * at the start, sleep and power, crashed helper processes, windows that freeze or fail to load,
 * and memory every half hour. Numbers, ids and short reasons only.
 */
import { app, powerMonitor, screen, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import { diskSpace, laptopLine, memoryLine, MEMORY_EVERY_MS } from './diagnostics';
import { laptopRegion } from './locale';

/** Call once the app is ready. `eventsDir`: where events are saved, for its free space. */
export function startDiagnostics(eventsDir: () => string): void {
  let dir = '';
  try {
    dir = eventsDir();
  } catch {
    // Not known yet: the line says null.
  }
  log.info('laptop', {
    ...laptopLine({
      versions: process.versions,
      packaged: app.isPackaged,
      locale: app.getLocale(),
      region: laptopRegion(),
      screens: screen.getAllDisplays().map((d) => ({
        width: d.size.width,
        height: d.size.height,
        scaleFactor: d.scaleFactor,
      })),
      eventsDisk: dir ? diskSpace(dir) : null,
      now: new Date(),
    }),
    onBattery: powerMonitor.isOnBatteryPower(),
  });

  // Sleep, the lid, the lock screen and power: a camera or a USB stick often drops after sleep.
  const power = [
    'suspend',
    'resume',
    'lock-screen',
    'unlock-screen',
    'on-ac',
    'on-battery',
    'shutdown',
  ] as const;
  for (const what of power) {
    // Each event's listener takes different arguments; none are needed here.
    (powerMonitor.on as (e: string, l: () => void) => void)(what, () => log.info(`power: ${what}`));
  }
  screen.on('display-added', () => log.info('screens: one added', { count: count() }));
  screen.on('display-removed', () => log.info('screens: one removed', { count: count() }));

  // The graphics process and other helpers: the camera's picture is drawn by the GPU process.
  app.on('child-process-gone', (_e, d) => {
    log.error('helper process gone', {
      type: d.type,
      reason: d.reason,
      exitCode: d.exitCode,
      ...(d.name && { name: d.name }),
    });
  });

  const memory = () => {
    try {
      log.info(
        'memory',
        memoryLine(
          app
            .getAppMetrics()
            .map((m) => ({ type: m.type, workingSetSize: m.memory.workingSetSize })),
        ),
      );
    } catch (err) {
      log.warn('memory: could not be read', err);
    }
  };
  memory();
  setInterval(memory, MEMORY_EVERY_MS).unref();
}

const count = () => screen.getAllDisplays().length;

/** A window loading its page (or failing to), freezing, and coming back. */
export function watchWindow(win: BrowserWindow, name: string): void {
  let frozeAt = 0;
  win.on('unresponsive', () => {
    frozeAt = Date.now();
    log.warn(`window not responding: ${name}`);
  });
  win.on('responsive', () => {
    log.info(`window responding again: ${name}`, {
      seconds: frozeAt ? Math.round((Date.now() - frozeAt) / 1000) : null,
    });
    frozeAt = 0;
  });
  win.webContents.on('did-finish-load', () => log.info(`window loaded: ${name}`));
  win.webContents.on('did-fail-load', (_e, code, description, _url, mainFrame) => {
    if (mainFrame) log.error(`window did not load: ${name}`, { code, description });
  });
  win.webContents.on('preload-error', (_e, _path, error) => {
    log.error(`window's bridge failed to load: ${name}`, error);
  });
}
