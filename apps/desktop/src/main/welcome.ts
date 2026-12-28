/**
 * The first-run welcome and the test-trial reminder (#156): tScore is new, so before a real event
 * the desk is asked to rehearse with the Test trial kit. Remembered per laptop in welcome.json
 * (not per update). Also the "How to place the circles" pop-up, shown the first time a card type
 * is set up from a photo, and the scan desk's camera reminder, once each start. Automated tests don't see any of them unless TSCORE_TEST_WELCOME is set,
 * so they never get in the way of other tests.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import log from 'electron-log/main';
import type { WelcomeState } from '../shared/ipc';

interface Saved {
  /** The welcome was shown and closed (either button, or Esc). */
  welcomed?: boolean;
  /** A Test trial's Check my test trial came back all right on this laptop. */
  testTrialPassed?: boolean;
  /** "Don't remind me" on the reminder. */
  noReminder?: boolean;
  /** "How to place the circles" was shown and closed. */
  placeHowTo?: boolean;
}

const file = () => join(app.getPath('userData'), 'welcome.json');

function read(): Saved {
  try {
    const data = JSON.parse(readFileSync(file(), 'utf8')) as Record<string, unknown>;
    return {
      ...(data['welcomed'] === true && { welcomed: true }),
      ...(data['testTrialPassed'] === true && { testTrialPassed: true }),
      ...(data['noReminder'] === true && { noReminder: true }),
      ...(data['placeHowTo'] === true && { placeHowTo: true }),
    };
  } catch {
    // First start, or a damaged file: everything is shown again.
    return {};
  }
}

function save(change: Saved): void {
  try {
    writeFileSync(file(), JSON.stringify({ ...read(), ...change }));
  } catch (err) {
    log.warn('welcome: could not save welcome.json', err);
  }
}

/** TSCORE_TEST_WELCOME asking for the scan desk's camera reminder and nothing else. */
const SCAN_ONLY = 'scan';

/** An automated test run (its own throwaway settings), which doesn't ask for the welcome. */
function quietTest(): boolean {
  if (app.isPackaged) return false;
  const asked = process.env['TSCORE_TEST_WELCOME'];
  return Boolean(process.env['TSCORE_TEST_USER_DATA']) && (!asked || asked === SCAN_ONLY);
}

/**
 * What to show. `hasEvents`: this laptop already has events, so tScore was in use before the
 * welcome existed (an update), and the welcome isn't shown.
 */
export function welcomeState(hasEvents: () => boolean): WelcomeState {
  if (quietTest()) {
    const cameraReminder = process.env['TSCORE_TEST_WELCOME'] === SCAN_ONLY;
    return { welcome: false, remindTestTrial: false, placeHowTo: false, cameraReminder };
  }
  const saved = read();
  return {
    welcome: !saved.welcomed && !hasEvents(),
    remindTestTrial: !saved.testTrialPassed && !saved.noReminder,
    placeHowTo: !saved.placeHowTo,
    // Every start: the camera is set up again at each venue. The screen shows it once.
    cameraReminder: true,
  };
}

export function closeWelcome(): void {
  save({ welcomed: true });
  log.info('welcome closed');
}

/** "How to place the circles" was closed: it isn't shown by itself again on this laptop. */
export function closePlaceHowTo(): void {
  save({ placeHowTo: true });
  log.info('place how-to closed');
}

export function stopTestTrialReminder(): void {
  save({ noReminder: true });
  log.info('test trial reminder turned off');
}

/** Check my test trial came back all right: no more reminders. */
export function testTrialPassed(): void {
  save({ testTrialPassed: true, welcomed: true });
  log.info('test trial passed on this laptop');
}
