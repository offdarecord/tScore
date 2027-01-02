import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Invented riders only. Cards are typed for 00:10 today, so the clock must be past that.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  test.skip(new Date().getHours() < 1, 'needs the local time to be after 01:00');
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

const nav = () => window.getByRole('navigation', { name: 'Event' });
const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

async function typeCard(number: number, lap: number, scores: string, day?: number) {
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  await rider.fill(String(number));
  await rider.press('Enter');
  if (day) await window.getByLabel('Day', { exact: true }).selectOption(String(day));
  await window.getByLabel('Lap L').selectOption(String(lap));
  await window.getByLabel('Card in at').fill('00:10');
  const box = window.getByLabel('Scores, section 1 onwards');
  await box.fill(scores);
  await box.press('Enter');
  await expect(window.getByText(new RegExp(`Saved rider ${number} lap ${lap}`))).toBeVisible();
}

/** A new event for today with these riders: `Number,Given name,Family name,Class,Club,Status` rows. */
async function eventWithRiders(riders: readonly string[], days = 1) {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill(today());
  await window.getByLabel('Lap 1 starts').fill('00:00');
  if (days > 1) {
    await window.getByLabel('Days').selectOption(String(days));
    await window.getByLabel('Laps for Trial 3 on day 1').fill('2');
    await window.getByLabel('Laps for Trial 3 on day 2').fill('3');
  } else {
    await window.getByLabel('Laps for Trial 3').fill('2');
  }
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    ['Number,Given name,Family name,Class,Club,Competition status', ...riders].join('\r\n'),
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: `Import ${riders.length} riders` }).click();
  await expect(window.getByText(`${riders.length} riders imported.`)).toBeVisible();
}

/** Open the big screen from the Results screen. */
async function openLive(): Promise<Page> {
  await nav().getByRole('button', { name: 'Results' }).click();
  const opened = run.app.waitForEvent('window');
  await window.getByRole('button', { name: 'Show live scores' }).click();
  const screen = await opened;
  await expect(window.getByRole('button', { name: 'Close live scores' })).toBeVisible();
  return screen;
}

/**
 * The full-screen hint has faded right out. Half faded, its text is too faint for the contrast
 * check, so a check that lands in that half second fails.
 */
async function hintGone(screen: Page): Promise<void> {
  const hint = screen.getByRole('note');
  // Told to hide first: a click has just moved the mouse, and at the start of the fade back in
  // it's still at 0.
  await expect(hint).toHaveClass(/live-hint-hidden/, { timeout: 10_000 });
  await expect(hint).toHaveCSS('opacity', '0');
}

test('the big screen shows the class live with lap totals, follows new cards, and never shows NC scores', async () => {
  await eventWithRiders([
    '1,Avery,Stone,Trial 3,,',
    '2,Blake,River,Trial 3,,',
    '3,Casey,Hill,Trial 3,,NC',
    '4,Drew,Lake,Trial 3,,NA',
  ]);
  await typeCard(1, 1, '0000000000');
  await typeCard(3, 1, '5555555555');
  await typeCard(4, 1, '1100000000');

  const screen = await openLive();

  await expect(screen.getByRole('heading', { name: 'Example Club Trial', level: 1 })).toBeVisible();
  await expect(screen.getByText(/^PROVISIONAL · \d+ cards to come$/)).toBeVisible();
  await expect(screen.getByRole('heading', { name: 'Trial 3', level: 2 })).toBeVisible();
  // A column for each lap the class rides (2), then the total (#415).
  await expect(screen.getByRole('columnheader')).toHaveText([
    'Pos',
    'No.',
    'Rider',
    'L1',
    'L2',
    'Total',
  ]);
  const cells = (name: RegExp) => screen.getByRole('row', { name }).getByRole('cell');
  await expect(cells(/Avery Stone/)).toHaveText(['1', '1', 'Avery Stone', '0', '', '0']);
  // No card in yet: nothing but the number and name.
  await expect(cells(/Blake River/)).toHaveText(['', '2', 'Blake River', '', '', '']);
  // No Award: lap totals and total, no placing, and says so beside the name.
  await expect(cells(/Drew Lake/)).toHaveText(['', '4', 'Drew Lake(No Award)', '2', '', '2']);
  // NC: says so beside the name, counts only, never a lap total or a total.
  const casey = screen.getByRole('row', { name: /Casey Hill/ });
  await expect(casey).toContainText('(Non Comp.)');
  await expect(casey.getByRole('cell').first()).toHaveText('');
  await expect(casey.getByRole('cell').last()).toHaveText('');
  await expect(casey).not.toContainText('50');

  // A new card shows up on its own.
  await typeCard(1, 2, '1000000000');
  await expect(cells(/Avery Stone/)).toHaveText(['1', '1', 'Avery Stone', '0', '1', '1'], {
    timeout: 10_000,
  });

  await hintGone(screen);
  const results = await new AxeBuilder({ page: screen })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  // Esc on the big screen does nothing: a stray key mustn't close it.
  await screen.keyboard.press('Escape');
  await screen.waitForTimeout(500);
  expect(screen.isClosed()).toBe(false);
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('button', { name: 'Close live scores' })).toBeVisible();

  // The desk closes it.
  const closed = screen.waitForEvent('close');
  await window.getByRole('button', { name: 'Close live scores' }).click();
  await closed;
  await expect(window.getByRole('button', { name: 'Show live scores' })).toBeVisible({
    timeout: 5_000,
  });
});

test("on day 2, earlier days show as one total, then a line, then the day's laps (#415)", async () => {
  await eventWithRiders(['1,Avery,Stone,Trial 3,,', '2,Blake,River,Trial 3,,'], 2);
  await typeCard(1, 1, '1000000000', 1);
  await typeCard(1, 2, '0200000000', 1);
  await typeCard(2, 1, '0000000000', 1);
  const screen = await openLive();
  // Day 1 is the day being ridden: its laps only.
  await expect(screen.getByRole('columnheader')).toHaveText([
    'Pos',
    'No.',
    'Rider',
    'L1',
    'L2',
    'Total',
  ]);

  // The first day 2 card moves the class on to day 2.
  await typeCard(1, 1, '3000000000', 2);
  await expect(screen.getByRole('columnheader')).toHaveText(
    ['Pos', 'No.', 'Rider', 'D1', 'L1', 'L2', 'L3', 'Total'],
    { timeout: 10_000 },
  );
  const cells = (name: RegExp) => screen.getByRole('row', { name }).getByRole('cell');
  // Provisional: more laps in ranks ahead.
  await expect(cells(/Avery Stone/)).toHaveText(['1', '1', 'Avery Stone', '3', '3', '', '', '6']);
  await expect(cells(/Blake River/)).toHaveText(['2', '2', 'Blake River', '0', '', '', '', '0']);
  // The line sits before day 2's first lap.
  await expect(screen.getByRole('columnheader', { name: 'L1' })).toHaveClass(/live-rule/);
  await expect(screen.getByRole('columnheader', { name: 'D1' })).not.toHaveClass(/live-rule/);

  // A rider who didn't finish day 1 (#416): DNF for a placing and in the day 1 column.
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Change rider 2' }).click();
  const dialog = window.getByRole('dialog');
  await dialog.getByLabel('Riding status').selectOption('Did not finish');
  const days = dialog.getByRole('group', { name: "Days they didn't finish" });
  await days.getByRole('checkbox', { name: /^Day 1/ }).check();
  await days.getByRole('checkbox', { name: /^Day 2/ }).uncheck();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(cells(/Blake River/)).toHaveText(
    ['DNF', '2', 'Blake River', 'DNF', '', '', '', '0'],
    {
      timeout: 10_000,
    },
  );
});

test('a place decided on count-back is marked once every rider in the tie is in (#417)', async () => {
  await eventWithRiders([
    '1,Avery,Stone,Trial 3,,',
    '2,Blake,River,Trial 3,,',
    '3,Casey,Hill,Trial 3,,',
  ]);
  // Avery and Blake are both on 6; Avery has more 0s (18 to 17). Casey is third on 10.
  await typeCard(1, 1, '0000000033');
  await typeCard(1, 2, '0000000000');
  await typeCard(2, 1, '0000000123');
  await typeCard(3, 1, '1111111111');

  const screen = await openLive();
  const place = (name: RegExp) => screen.getByRole('row', { name }).getByRole('cell').first();
  // Blake still has a lap to come: placed by laps in, not by count-back, so no mark.
  await expect(place(/Avery Stone/)).toHaveText('1');
  await expect(screen.getByText(/placed on count-back/)).toHaveCount(0);

  // Blake's last card is in. Casey's isn't, so results are still provisional, but the tie can't
  // change any more: it's marked now.
  await typeCard(2, 2, '0000000000');
  await expect(place(/Avery Stone/)).toHaveText('1*', { timeout: 10_000 });
  await expect(place(/Blake River/)).toHaveText('2*');
  await expect(screen.getByRole('heading', { name: 'Trial 3', level: 2 })).toContainText(
    '* placed on count-back',
  );

  await typeCard(3, 2, '0000000000');
  await nav().getByRole('button', { name: 'Results' }).click();
  await window.getByRole('button', { name: 'Mark results final…' }).click();
  await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
  await expect(screen.getByText('FINAL', { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(place(/Avery Stone/)).toHaveText('1*');
  await expect(place(/Blake River/)).toHaveText('2*');
  await expect(place(/Casey Hill/)).toHaveText('3');

  await hintGone(screen);
  const results = await new AxeBuilder({ page: screen })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('a message from the desk stays at the foot of every page until it is cleared (#567)', async () => {
  const riders = Array.from({ length: 40 }, (_, i) => `${i + 1},Rider,Number ${i + 1},Trial 4,,`);
  await eventWithRiders([...riders, '41,Avery,Stone,Trial 3,,']);
  const screen = await openLive();
  const band = screen.getByRole('status');
  await expect(screen.getByRole('heading', { name: /^Trial 3/, level: 2 })).toBeVisible();
  await expect(band).toHaveCount(0);

  // Out of the way until it's asked for.
  const open = window.getByRole('button', { name: 'Big screen message' });
  const box = window.getByRole('dialog', { name: 'Big screen message' });
  await expect(open).toBeVisible();
  await expect(box).toBeHidden();
  await open.click();
  const message = box.getByLabel('Message on the big screen');
  const show = box.getByRole('button', { name: 'Show message' });
  const clear = box.getByRole('button', { name: 'Clear message' });
  await expect(message).toBeFocused();
  await expect(show).toBeDisabled();
  await expect(clear).toBeDisabled();
  await message.fill('Presentation at 3:30 pm');
  await message.press('Enter');
  await expect(box.getByText('Showing now: “Presentation at 3:30 pm”')).toBeVisible();
  await expect(band).toHaveText('Presentation at 3:30 pm', { timeout: 10_000 });
  await expect(show).toBeDisabled();

  // The longest message allowed, typed over the first. It stays put on another class's page,
  // and that page still ends above it, with nothing cut off.
  const longest =
    'Presentation at 3:30 pm at the club rooms. Thanks to every one of our observers and helpers!!';
  await message.fill(longest);
  await expect(message).toHaveValue(longest.slice(0, 90));
  await show.click();
  await expect(band).toHaveText(longest.slice(0, 90), { timeout: 10_000 });
  await screen
    .getByRole('group', { name: 'Classes' })
    .getByRole('button', { name: 'Trial 4', exact: true })
    .click();
  await expect(screen.getByRole('heading', { name: /^Trial 4/, level: 2 })).toBeVisible();
  await expect(band).toBeVisible();
  await expect
    .poll(() =>
      screen.evaluate(() => {
        const box = (css: string) => document.querySelector(css)?.getBoundingClientRect();
        const last = box('.live-table tbody tr:last-child');
        const band = box('.live-message');
        const foot = box('.live-foot');
        if (!last || !band || !foot) return 'not drawn';
        return {
          rowsAboveBand: last.bottom <= band.top,
          bandAboveTabs: band.bottom <= foot.top + 0.5,
          tabsOnScreen: foot.bottom <= document.documentElement.clientHeight + 0.5,
        };
      }),
    )
    .toEqual({ rowsAboveBand: true, bandAboveTabs: true, tabsOnScreen: true });

  // The click on the tab moved the mouse, which brings the hint back: see it, then see it go.
  await expect(screen.getByRole('note')).not.toHaveClass(/live-hint-hidden/);
  await hintGone(screen);
  for (const page of [screen, window]) {
    const results = await new AxeBuilder({ page })
      .setLegacyMode(true)
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  }

  // It stays with the event: still there after leaving Results and closing the big screen.
  await window.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(open).toBeFocused();
  await window.getByRole('button', { name: 'Close live scores' }).click();
  await expect(open).toBeHidden();
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  const again = await openLive();
  await expect(again.getByRole('status')).toHaveText(longest.slice(0, 90), { timeout: 10_000 });
  await open.click();
  await expect(message).toHaveValue(longest.slice(0, 90));

  // Cleared: no band. Its words stay in the box, so Show message puts it back.
  await clear.click();
  await expect(box.getByText(/^Showing now/)).toHaveCount(0);
  await expect(again.getByRole('status')).toHaveCount(0, { timeout: 10_000 });
  await show.click();
  await expect(again.getByRole('status')).toBeVisible({ timeout: 10_000 });

  // The diagnostic log says how long the message was, never what it said.
  const logs = readdirSync(join(run.userData, 'logs')).map((f) =>
    readFileSync(join(run.userData, 'logs', f), 'utf8'),
  );
  expect(logs.join('')).toContain('big screen message changed');
  expect(logs.join('')).not.toContain('Presentation at');
});

test('a class tab shows that class at once, then the rotation carries on from it (#159)', async () => {
  await eventWithRiders([
    '1,Avery,Stone,Trial 1,,',
    '2,Blake,River,Trial 2,,',
    '3,Casey,Hill,Trial 3,,',
    '4,Drew,Lake,Trial 4,,',
  ]);
  const screen = await openLive();
  // Fake time from here: reload so every timer on the page runs on the fake clock.
  await screen.clock.install();
  await screen.reload();
  const showing = (name: string) => screen.getByRole('heading', { name, level: 2 });
  const tab = (name: string) =>
    screen.getByRole('group', { name: 'Classes' }).getByRole('button', { name, exact: true });
  await expect(showing('Trial 1')).toBeVisible();

  // 8 s into Trial 1, a click on Trial 3 shows it at once.
  await screen.clock.runFor(8_000);
  await expect(showing('Trial 1')).toBeVisible();
  await tab('Trial 3').click();
  await expect(showing('Trial 3')).toBeVisible();
  await expect(tab('Trial 3')).toHaveAttribute('aria-current', 'true');
  // It gets a full 12 s from the click (the old timer would have moved on 4 s after it)...
  await screen.clock.runFor(11_000);
  await expect(showing('Trial 3')).toBeVisible();
  // ...then the rotation carries on to the class after it, and keeps going round.
  await screen.clock.runFor(1_500);
  await expect(showing('Trial 4')).toBeVisible();
  await screen.clock.runFor(12_000);
  await expect(showing('Trial 1')).toBeVisible();

  // Two quick clicks on a tab pick the class; they don't toggle full screen.
  await tab('Trial 2').dblclick();
  await expect(showing('Trial 2')).toBeVisible();
  await screen.waitForTimeout(500);
  const fullScreen = await run.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some((w) => w.isFullScreen()),
  );
  expect(fullScreen).toBe(false);
  await screen.clock.runFor(12_500);
  await expect(showing('Trial 3')).toBeVisible();

  // ← / → step through the classes too.
  await screen.keyboard.press('ArrowLeft');
  await expect(showing('Trial 2')).toBeVisible();
  await screen.keyboard.press('ArrowRight');
  await screen.keyboard.press('ArrowRight');
  await expect(showing('Trial 4')).toBeVisible();
});

test('every page fits the window: no row cut off and no scrollbar, at any size (#160)', async () => {
  const riders = Array.from({ length: 40 }, (_, i) => `${i + 1},Rider,Number ${i + 1},Trial 4,,`);
  // A very long name stays on one line and doesn't make its row taller.
  riders[1] = '2,Maximilian Alexander Bartholomew,Featherstonehaugh-Montgomery-Smythe,Trial 4,,';
  await eventWithRiders(riders);
  const screen = await openLive();
  await expect(screen.getByRole('heading', { name: /^Trial 4/, level: 2 })).toBeVisible();

  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
    [1024, 600],
    [800, 480],
  ] as const) {
    await run.app.evaluate(
      ({ BrowserWindow }, size) => {
        const live = BrowserWindow.getAllWindows().find((w) =>
          w.webContents.getURL().endsWith('#live'),
        );
        live?.setContentSize(size.width, size.height);
      },
      { width, height },
    );
    // Re-fits within a second of the resize.
    await expect
      .poll(
        () =>
          screen.evaluate(() => {
            const body = document.querySelector('.live-body');
            const rows = [...document.querySelectorAll('.live-table tbody tr')];
            const last = rows[rows.length - 1]?.getBoundingClientRect();
            const foot = document.querySelector('.live-foot')?.getBoundingClientRect();
            const page = document.scrollingElement;
            if (!body || !last || !foot || !page) return 'not drawn';
            const heights = new Set(rows.map((r) => Math.round(r.getBoundingClientRect().height)));
            return {
              lastRowAboveBar: last.bottom <= foot.top,
              noPageScroll: page.scrollHeight <= page.clientHeight,
              nothingClipped: body.scrollHeight <= body.clientHeight,
              rowsSameHeight: heights.size === 1,
              severalRows: rows.length > 2,
            };
          }),
        { message: `${width}×${height}`, timeout: 2_000 },
      )
      .toEqual({
        lastRowAboveBar: true,
        noPageScroll: true,
        nothingClipped: true,
        rowsSameHeight: true,
        severalRows: true,
      });
  }
  // 40 riders don't fit on one page of a small window: the class is split, not cut off.
  await expect(screen.getByText(/page 1 of \d+/)).toBeVisible();
});

test('says how to switch full screen on and off, on the desk and briefly on the big screen (#239)', async () => {
  await eventWithRiders(['1,Avery,Stone,Trial 3,,', '2,Jordan,Reeve,Trial 3,,']);
  const screen = await openLive();
  // The desk says how to switch: with one screen, how to go full screen and back; with two, how
  // to switch the full-screen second screen to a window.
  await expect(
    window.getByText(/Press F11 again to get the window back\.|press F11 \(or double-click it\)/),
  ).toBeVisible();
  const hint = screen.getByRole('note');
  await expect(hint).toHaveText('F11 or double-click: full screen on/off');
  await expect(hint).toHaveCSS('opacity', '1');
  // It fades a few seconds after opening, and comes back when the mouse moves.
  await expect(hint).toHaveCSS('opacity', '0', { timeout: 10_000 });
  await screen.mouse.move(200, 200);
  await screen.mouse.move(220, 240);
  await expect(hint).toHaveCSS('opacity', '1');
});
