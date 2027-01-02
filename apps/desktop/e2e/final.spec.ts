import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Invented riders only.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

const nav = () => window.getByRole('navigation', { name: 'Event' });

async function stubDialog(which: 'showOpenDialog' | 'showSaveDialog', path: string) {
  await run.app.evaluate(
    ({ dialog }, [kind, picked]) => {
      if (kind === 'showOpenDialog') {
        dialog.showOpenDialog = (() =>
          Promise.resolve({
            canceled: false,
            filePaths: [picked],
          })) as typeof dialog.showOpenDialog;
      } else {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: picked })) as typeof dialog.showSaveDialog;
      }
    },
    [which, path] as const,
  );
}

/** Trial 3 at one lap, two riders. */
async function smallEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('1');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    [
      'Number,Given name,Family name,Class,Club,Competition status',
      '1,Avery,Stone,Trial 3,,',
      '2,Blake,River,Trial 3,,',
    ].join('\r\n'),
  );
  await stubDialog('showOpenDialog', csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 2 riders' }).click();
  await expect(window.getByText('2 riders imported.')).toBeVisible();
}

async function typeCard(number: number, scores: string, edit = false) {
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  await rider.fill(String(number));
  await rider.press('Enter');
  if (edit) await window.getByRole('button', { name: 'Edit that card instead' }).click();
  const box = window.getByLabel('Scores, section 1 onwards');
  await box.fill(scores);
  await box.press('Enter');
}

test('results are marked final, reopened with a reason, and revised', async () => {
  await smallEvent();
  await typeCard(1, '0000000000');
  await expect(window.getByText(/Saved rider 1 lap 1/)).toBeVisible();
  await typeCard(2, '0000000001');
  await expect(window.getByText(/Saved rider 2 lap 1/)).toBeVisible();

  await nav().getByRole('button', { name: 'Results' }).click();
  await window.getByRole('button', { name: 'Mark results final…' }).click();
  await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
  const final = window.getByRole('region', { name: 'Final results' });
  await expect(final).toContainText('FINAL');
  await expect(final).not.toContainText('REVISION');

  // Nothing that affects results can change while they're final.
  await typeCard(1, '5555555555', true);
  await expect(window.getByRole('alert')).toContainText('TS-RES-001');

  // Reopen, correct rider 1's card (they drop to 2nd), and issue revision 2.
  await nav().getByRole('button', { name: 'Results' }).click();
  await final.getByRole('button', { name: 'Reopen…' }).click();
  const reopen = window.getByRole('dialog', { name: 'Reopen revision 1' });
  await expect(reopen.getByRole('button', { name: 'Reopen results' })).toBeDisabled();
  await reopen.getByLabel('Why are the results being reopened?').fill('Rider 1 card misread');
  await reopen.getByRole('button', { name: 'Reopen results' }).click();
  const panel = window.getByRole('region', { name: 'Mark results final' });
  await expect(panel).toContainText('Revision 1 reopened: Rider 1 card misread');
  await expect(panel).toContainText('No places have changed');

  await typeCard(1, '5555555555', true);
  await expect(window.getByText(/Changed rider 1 lap 1/)).toBeVisible();
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(panel).toContainText('Trial 3: rider 1, 1st → 2nd');
  await expect(panel).toContainText('Trial 3: rider 2, 2nd → 1st');
  await panel.getByRole('button', { name: 'Mark results final (revision 2)…' }).click();
  await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
  await expect(final).toContainText('FINAL · REVISION 2');

  // Final results are saved to a folder of their own, named FINAL rev 2, by default (#551).
  await window.getByRole('button', { name: /^Save results…/ }).click();
  const save = window.getByRole('dialog', { name: 'Save results' });
  await expect(save).toContainText('ECT results FINAL rev 2 2027-02-06');
  await expect(save).not.toContainText('provisional');
  await expect(save).toContainText(/\d+ files to save/);
  await save.getByRole('button', { name: /^Save all/ }).click();
  const saved = window.getByRole('status').filter({ hasText: /Saved \d+ files to/ });
  const folder = (await saved.textContent())
    ?.replace(/^Saved \d+ files to /, '')
    .replace(/Open folder$/, '')
    .trim();
  expect(folder).toMatch(/ECT results FINAL rev 2 2027-02-06$/);
  expect(existsSync(join(folder ?? '', 'ECT results FINAL rev 2 2027-02-06.pdf'))).toBe(true);
});

test('an event with final results is saved as one file without reopening them', async () => {
  await smallEvent();
  await typeCard(1, '0000000000');
  await expect(window.getByText(/Saved rider 1 lap 1/)).toBeVisible();
  await typeCard(2, '0000000001');
  await expect(window.getByText(/Saved rider 2 lap 1/)).toBeVisible();
  await nav().getByRole('button', { name: 'Results' }).click();
  await window.getByRole('button', { name: 'Mark results final…' }).click();
  await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
  const final = window.getByRole('region', { name: 'Final results' });
  await expect(final).toBeVisible();

  // From Event setup, with the event open.
  const fromSetup = join(run.userData, 'Final from setup.tscore');
  await stubDialog('showSaveDialog', fromSetup);
  await nav().getByRole('button', { name: 'Event setup' }).click();
  const share = window.getByRole('region', { name: 'Share or move this event' });
  await share.getByRole('button', { name: 'Save as one file…' }).click();
  await window.getByRole('button', { name: 'Choose where to save…' }).click();
  await expect(share.getByRole('status')).toContainText('Saved and checked');
  expect(existsSync(fromSetup)).toBe(true);

  // From Manage events, with it closed.
  const fromManage = join(run.userData, 'Final from manage.tscore');
  await stubDialog('showSaveDialog', fromManage);
  await nav().getByRole('button', { name: 'All events' }).click();
  await window.getByRole('button', { name: 'Manage events', exact: true }).click();
  await window.getByRole('button', { name: 'Save as one file: Example Club Trial' }).click();
  await expect(window.getByRole('status').filter({ hasText: 'Saved and checked' })).toContainText(
    fromManage,
  );
  expect(existsSync(fromManage)).toBe(true);
  await window.getByRole('button', { name: 'All events' }).click();

  // Whoever opens the file gets final results.
  await stubDialog('showOpenDialog', fromSetup);
  await window.getByRole('button', { name: 'Open event file…' }).click();
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(final).toContainText('FINAL');
});

test('the final results panel meets WCAG 2.2 AA (automated check)', async () => {
  await smallEvent();
  await typeCard(1, '0000000000');
  await expect(window.getByText(/Saved rider 1 lap 1/)).toBeVisible();
  await typeCard(2, '0000000001');
  await expect(window.getByText(/Saved rider 2 lap 1/)).toBeVisible();
  await nav().getByRole('button', { name: 'Results' }).click();
  await window.getByRole('button', { name: 'Mark results final…' }).click();
  await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
  await expect(window.getByRole('region', { name: 'Final results' })).toBeVisible();
  await window.mouse.move(700, 20);
  await window.setViewportSize({ width: 1024, height: 700 });
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
});

test.describe('ride-offs (#437)', () => {
  /** Both riders on 6 with the same 0s, 1s, 2s, 3s and 5s: level on 1st after every count-back. */
  async function levelOnFirst() {
    await smallEvent();
    await typeCard(1, '0123000000');
    await expect(window.getByText(/Saved rider 1 lap 1/)).toBeVisible();
    await nav().getByRole('button', { name: 'Results' }).click();
    // A card still to come: no ride-off asked for yet.
    await expect(window.getByRole('region', { name: 'Provisional' })).toBeVisible();
    await expect(window.getByRole('region', { name: 'Ride-off needed' })).toHaveCount(0);
    await typeCard(2, '3210000000');
    await expect(window.getByText(/Saved rider 2 lap 1/)).toBeVisible();
    await nav().getByRole('button', { name: 'Results' }).click();
  }
  const table = () => window.getByRole('table', { name: 'Trial 3 results' });
  const places = async () =>
    (await table().getByRole('row').allInnerTexts())
      .slice(1)
      .map((r) => r.split(/\s+/).slice(0, 2).join(' '));

  test('a podium tie asks for a ride-off; recording it places the riders, Undo asks again', async () => {
    await levelOnFirst();
    const banner = window.getByRole('region', { name: 'Ride-off needed' });
    await expect(banner).toContainText('RIDE-OFF NEEDED');
    await expect(banner).toContainText('Trial 3, 1st place: numbers 1 and 2, level on 6');
    await expect(table()).toContainText('Ride-off');
    const panel = window.getByRole('region', { name: 'Mark results final' });
    await expect(panel).toContainText('once the ride-off is recorded');
    await expect(panel.getByRole('button', { name: 'Mark results final…' })).toHaveCount(0);

    // R opens the first ride-off; 2 picks rider 2 as the winner.
    await window.keyboard.press('r');
    const dialog = window.getByRole('dialog', { name: 'Record ride-off: Trial 3, 1st place' });
    await expect(dialog).toBeVisible();
    await dialog.press('2');
    await expect(dialog.getByRole('radio', { name: /2\s*Blake River/ })).toBeChecked();
    await expect(dialog).toContainText('Avery Stone and Blake River are level on 6');
    await expect(dialog).toContainText('Blake River is 1st*, Avery Stone is 2nd*');
    await expect(dialog.getByRole('button', { name: /Save ride-off result/ })).toBeDisabled();
    const how = dialog.getByLabel('How was it decided?');
    await how.fill('Ride-off on section 3: 2 cleaned it, 1 took a 2');
    await how.press('Enter');
    await expect(dialog).toHaveCount(0);

    await expect(banner).toHaveCount(0);
    await expect(window.getByRole('alert').filter({ hasText: 'All cards are in' })).toHaveCount(0);
    await expect(window.getByText('All cards are in')).toBeVisible();
    expect(await places()).toEqual(['1st 2', '2nd 1']);
    await expect(window.getByText(/Ride-off between numbers 1 and 2 recorded at/)).toContainText(
      '“Ride-off on section 3: 2 cleaned it, 1 took a 2”',
    );
    await expect(panel.getByRole('button', { name: 'Mark results final…' })).toBeVisible();

    // Undo: level again, and the banner asks once more.
    await window.getByRole('button', { name: 'Undo' }).click();
    await expect(banner).toBeVisible();
    // Level again: both 1st=, each row tagged (the tag reads in capitals).
    expect(await places()).toEqual(['1st= RIDE-OFF', '1st= RIDE-OFF']);
  });

  test('a place can be left shared with a reason, then marked final', async () => {
    await levelOnFirst();
    await window.getByRole('button', { name: 'Leave place shared…' }).click();
    const dialog = window.getByRole('dialog', {
      name: 'Leave the place shared: Trial 3, 1st place',
    });
    await dialog.getByLabel('Why is the place shared?').fill('Clerk of course: no ride-off');
    await dialog.getByRole('button', { name: /Leave place shared/ }).click();
    await expect(window.getByRole('region', { name: 'Ride-off needed' })).toHaveCount(0);
    expect(await places()).toEqual(['1st= 1', '1st= 2']);
    await expect(window.getByText(/Numbers 1 and 2 left sharing the place at/)).toBeVisible();

    await window.getByRole('button', { name: 'Mark results final…' }).click();
    await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
    await expect(window.getByRole('region', { name: 'Final results' })).toBeVisible();
    // Final: the decision shows, but can't be changed.
    await expect(window.getByText(/left sharing the place/)).toBeVisible();
    await expect(window.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  });

  test('the ride-off banner and dialog meet WCAG 2.2 AA (automated check)', async () => {
    await levelOnFirst();
    await window.mouse.move(700, 20);
    await window.setViewportSize({ width: 1024, height: 700 });
    const check = async () =>
      (
        await new AxeBuilder({ page: window })
          .setLegacyMode(true)
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations.map(
        (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
      );
    await expect(window.getByRole('region', { name: 'Ride-off needed' })).toBeVisible();
    expect(await check()).toEqual([]);
    await window.getByRole('button', { name: /Record ride-off/ }).click();
    await expect(window.getByRole('dialog')).toBeVisible();
    expect(await check()).toEqual([]);
  });
});
