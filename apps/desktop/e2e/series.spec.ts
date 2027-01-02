import { readFileSync, writeFileSync } from 'node:fs';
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

async function stub(kind: 'showOpenDialog' | 'showSaveDialog', path: string) {
  await run.app.evaluate(
    ({ dialog }, [k, picked]) => {
      if (k === 'showOpenDialog') {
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
    [kind, path] as const,
  );
}

/** The automated WCAG 2.2 AA check on the page as it is now. */
async function accessible(name: string) {
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map(
      (v) => `${name}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

/** A one-lap round with its riders (two by default), typed in and marked final (or left provisional). */
async function round(
  name: string,
  date: string,
  cards: [number, string][],
  final = true,
  riders = ['1,Avery,Stone,Trial 3,,,', '2,Blake,River,Trial 3,,,'],
) {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill(name);
  await window.getByLabel(/^Date\b/).fill(date);
  for (const cls of new Set(riders.map((r) => r.split(',')[3]))) {
    await window.getByLabel(`Laps for ${cls}`, { exact: true }).fill('1');
  }
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    ['Number,Given name,Family name,Class,Club,Competition status,Licence', ...riders].join('\r\n'),
  );
  await stub('showOpenDialog', csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: `Import ${riders.length} riders` }).click();
  await expect(window.getByText(`${riders.length} riders imported.`)).toBeVisible();
  for (const [number, scores] of cards) {
    await nav().getByRole('button', { name: 'Manual entry' }).click();
    const rider = window.getByLabel('Rider: number or name');
    await rider.fill(String(number));
    await rider.press('Enter');
    const box = window.getByLabel('Scores, section 1 onwards');
    await box.fill(scores);
    await box.press('Enter');
    await expect(window.getByText(new RegExp(`Saved rider ${number} lap 1`))).toBeVisible();
  }
  if (final) {
    await nav().getByRole('button', { name: 'Results' }).click();
    await window.getByRole('button', { name: 'Mark results final…' }).click();
    await window.getByRole('dialog').getByRole('button', { name: 'Mark final' }).click();
    await expect(window.getByRole('region', { name: 'Final results' })).toBeVisible();
  }
  await nav().getByRole('button', { name: 'All events' }).click();
}

test('a series adds up final rounds, leaves out rounds not final, and saves a CSV', async () => {
  await round('Winter Round 1', '2027-05-01', [
    [1, '0000000000'],
    [2, '0000000001'],
  ]);
  await round('Winter Round 2', '2027-06-05', [
    [1, '0000000005'],
    [2, '0000000000'],
  ]);
  await round('Winter Round 3', '2027-07-03', [[1, '0000000000']], false);

  await window.getByRole('button', { name: 'Series points' }).click();
  await window.getByLabel('Series name').fill('Winter Series 2027');
  await window.getByRole('button', { name: 'Make series' }).click();
  await expect(window.getByRole('heading', { name: 'Winter Series 2027', level: 2 })).toBeVisible();

  const add = window.getByLabel('Add a round from your events');
  for (const name of ['Winter Round 2', 'Winter Round 1', 'Winter Round 3']) {
    await add.selectOption({ label: await add.locator('option', { hasText: name }).innerText() });
    await window.getByRole('button', { name: 'Add round' }).click();
    await expect(window.getByText(new RegExp(`^Round \\d: ${name}`))).toBeVisible();
  }
  // Numbered by date, whatever order they were added in.
  await expect(window.getByText('Round 1: Winter Round 1')).toBeVisible();
  await expect(window.getByText('Round 3: Winter Round 3')).toBeVisible();
  await expect(window.getByRole('status')).toContainText(
    'Round 3 (Winter Round 3): results not final yet',
  );

  // Avery 25 + 22 = 47, Blake 22 + 25 = 47: equal totals share 1st.
  const tally = window.getByRole('region', { name: /Points after 2 rounds/ });
  const avery = tally.getByRole('row', { name: /Avery Stone/ });
  await expect(avery).toContainText('1=');
  await expect(avery).toContainText('47');
  await window.getByLabel('Equal totals').selectOption('split');
  // One win each; Blake won the latest round.
  await expect(
    tally
      .getByRole('row', { name: /Blake River/ })
      .getByRole('cell')
      .first(),
  ).toHaveText('1');
  await expect(avery.getByRole('cell').first()).toHaveText('2');

  const file = join(run.userData, 'series.csv');
  await stub('showSaveDialog', file);
  await window.getByRole('button', { name: 'Save CSV…' }).click();
  await expect(window.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  const csv = readFileSync(file, 'utf8');
  expect(csv).toContain('Trial 3,1,Blake River,2,,22,25,47');

  await window.mouse.move(700, 20);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
});

test('a series matches riders by licence number, then by name, and lists clashes to check', async () => {
  // Invented riders and licence numbers. Sam Stone is entered as Samuel at round 2; two
  // different Jo Parks; Blake River has no licence and matches by name.
  await round(
    'Spring Round 1',
    '2027-09-04',
    [
      [1, '0000000000'],
      [2, '0000000001'],
      [3, '0000000002'],
    ],
    true,
    ['1,Sam,Stone,Trial 3,,,VT-10442', '2,Jo,Park,Trial 3,,,QX-31111', '3,Blake,River,Trial 3,,,'],
  );
  await round(
    'Spring Round 2',
    '2027-10-02',
    [
      [1, '0000000000'],
      [2, '0000000005'],
      [3, '0000000001'],
    ],
    true,
    [
      '1,Samuel,Stone,Trial 3,,,vt-10442',
      '2,Jo,Park,Trial 3,,,QX-32222',
      '3,Blake,River,Trial 3,,,',
    ],
  );

  await window.getByRole('button', { name: 'Series points' }).click();
  await window.getByLabel('Series name').fill('Spring Series 2027');
  await window.getByRole('button', { name: 'Make series' }).click();
  const add = window.getByLabel('Add a round from your events');
  for (const name of ['Spring Round 1', 'Spring Round 2']) {
    await add.selectOption({ label: await add.locator('option', { hasText: name }).innerText() });
    await window.getByRole('button', { name: 'Add round' }).click();
    await expect(window.getByText(new RegExp(`^Round \\d: ${name}`))).toBeVisible();
  }

  const tally = window.getByRole('region', { name: /Points after 2 rounds/ });
  // One line for Sam / Samuel Stone, shown by the latest round's name.
  await expect(tally.getByRole('row', { name: /Stone/ })).toHaveCount(1);
  await expect(tally.getByRole('row', { name: /Samuel Stone/ })).toContainText('50');
  await expect(tally.getByRole('row', { name: /Blake River/ })).toContainText('42');
  // Two licences under one name: not guessed, two lines.
  await expect(tally.getByRole('row', { name: /Jo Park/ })).toHaveCount(2);

  const checks = window.getByRole('region', { name: 'Check these riders in the entry lists' });
  await expect(checks).toContainText(
    'Trial 3: one licence number is entered as Sam Stone and Samuel Stone. Counted as one rider.',
  );
  await expect(checks).toContainText(
    'Trial 3: Jo Park has a different licence number in different rounds. Counted as separate riders.',
  );

  const file = join(run.userData, 'spring.csv');
  await stub('showSaveDialog', file);
  await window.getByRole('button', { name: 'Save CSV…' }).click();
  await expect(window.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  const csv = readFileSync(file, 'utf8');
  expect(csv).toContain('Trial 3,1,Samuel Stone,1,,25,25,50');
  expect(csv).not.toContain('Sam Stone');

  const pdf = join(run.userData, 'spring.pdf');
  await stub('showSaveDialog', pdf);
  await window.getByRole('button', { name: 'Save PDF…' }).click();
  await expect(window.getByRole('status').filter({ hasText: 'spring.pdf' })).toBeVisible();
  const page = await window.locator('body').innerText();
  for (const out of [csv, page, readFileSync(pdf, 'latin1')]) {
    for (const licence of ['10442', '31111', '32222']) expect(out).not.toContain(licence);
  }

  await window.mouse.move(700, 20);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
});

test('a series counts one class name as another, and refuses when a round ran both', async () => {
  // Round 2's club called the class Trial 4. Round 3 ran Trial 3 and Trial 4 side by side.
  await round('Autumn Round 1', '2027-03-06', [
    [1, '0000000000'],
    [2, '0000000001'],
  ]);
  await round(
    'Autumn Round 2',
    '2027-04-03',
    [
      [1, '0000000001'],
      [2, '0000000000'],
    ],
    true,
    ['1,Avery,Stone,Trial 4,,,', '2,Blake,River,Trial 4,,,'],
  );

  await window.getByRole('button', { name: 'Series points' }).click();
  await window.getByLabel('Series name').fill('Autumn Series 2027');
  await window.getByRole('button', { name: 'Make series' }).click();
  const add = window.getByLabel('Add a round from your events');
  for (const name of ['Autumn Round 1', 'Autumn Round 2']) {
    await add.selectOption({ label: await add.locator('option', { hasText: name }).innerText() });
    await window.getByRole('button', { name: 'Add round' }).click();
    await expect(window.getByText(new RegExp(`^Round \\d: ${name}`))).toBeVisible();
  }

  // Every class name, with its rounds, so the odd one stands out.
  const classes = window.getByRole('region', { name: 'Classes' });
  await expect(classes.getByRole('row', { name: /Trial 3/ })).toContainText('Round 1');
  await expect(classes.getByRole('row', { name: /Trial 4/ })).toContainText('Round 2');
  const tally = window.getByRole('region', { name: /Points after 2 rounds/ });
  await expect(tally.getByRole('tab')).toHaveText(['Trial 3 (2)', 'Trial 4 (2)']);

  // Counted as Trial 3: one class, each rider on one line across both rounds.
  await window.getByLabel('Trial 4 counts as').selectOption('Trial 3');
  await expect(tally.getByRole('tab')).toHaveText(['Trial 3 (2)']);
  await expect(tally.getByRole('row', { name: /Avery Stone/ })).toContainText('47');
  await expect(tally.getByRole('row', { name: /Blake River/ })).toContainText('47');
  await expect(window.getByLabel('Trial 4 counts as')).toHaveValue('Trial 3');

  // A third round runs both classes: the merge is no longer applied, and the list says why.
  await window.getByRole('button', { name: 'All series' }).click();
  await window.getByRole('button', { name: 'All events' }).click();
  await round(
    'Autumn Round 3',
    '2027-05-01',
    [
      [1, '0000000000'],
      [2, '0000000000'],
    ],
    true,
    ['1,Avery,Stone,Trial 3,,,', '2,Blake,River,Trial 4,,,'],
  );
  await window.getByRole('button', { name: 'Series points' }).click();
  await window.getByRole('button', { name: 'Autumn Series 2027' }).click();
  await add.selectOption({
    label: await add.locator('option', { hasText: 'Autumn Round 3' }).innerText(),
  });
  await window.getByRole('button', { name: 'Add round' }).click();
  await expect(classes).toContainText(
    "Not counted as Trial 3: round 3 ran both classes, so their places can't be combined.",
  );
  await expect(
    window.getByRole('region', { name: /Points after 3 rounds/ }).getByRole('tab'),
  ).toHaveText(['Trial 3 (2)', 'Trial 4 (2)']);

  // Counted as itself, then asked again: refused, with the reason.
  await window.getByLabel('Trial 4 counts as').selectOption('');
  await expect(classes).not.toContainText('Not counted as');
  await window.getByLabel('Trial 4 counts as').selectOption('Trial 3');
  await expect(window.getByRole('alert')).toContainText(
    /Round 3 ran both Trial \d and Trial \d: their places can't be combined/,
  );
  await expect(window.getByLabel('Trial 4 counts as')).toHaveValue('');

  await window.mouse.move(700, 20);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
});

test('a series suggests riders who may be one, and the keeper joins, splits and undoes', async () => {
  // Invented riders, no licences: Sam Stone at round 1 is entered as Samuel at round 2.
  for (const [name, date, first] of [
    ['Autumn Round 1', '2027-03-06', 'Sam'],
    ['Autumn Round 2', '2027-04-03', 'Samuel'],
  ] as const) {
    await round(
      name,
      date,
      [
        [1, '0000000000'],
        [2, '0000000001'],
      ],
      true,
      [`1,${first},Stone,Trial 3,,,`, '2,Blake,River,Trial 3,,,'],
    );
  }
  await window.getByRole('button', { name: 'Series points' }).click();
  await window.getByLabel('Series name').fill('Autumn Series 2027');
  await window.getByRole('button', { name: 'Make series' }).click();
  const add = window.getByLabel('Add a round from your events');
  for (const name of ['Autumn Round 1', 'Autumn Round 2']) {
    await add.selectOption({ label: await add.locator('option', { hasText: name }).innerText() });
    await window.getByRole('button', { name: 'Add round' }).click();
    await expect(window.getByText(new RegExp(`^Round \\d: ${name}`))).toBeVisible();
  }

  const tally = window.getByRole('region', { name: /Points after 2 rounds/ });
  const same = window.getByRole('region', { name: 'Same rider?' });
  // Not joined by itself: two lines until the keeper answers.
  await expect(tally.getByRole('row', { name: /Stone/ })).toHaveCount(2);
  const pair = same.getByRole('listitem').filter({ hasText: 'Sam Stone (round 1)' });
  await expect(pair).toContainText('Trial 3: Sam Stone (round 1) and Samuel Stone (round 2)');
  await expect(pair).toContainText('The first name is shortened in one.');
  await window.mouse.move(700, 20);
  await accessible('Series: Same rider?');

  await pair.getByRole('button', { name: 'Same rider' }).click();
  await expect(tally.getByRole('row', { name: /Stone/ })).toHaveCount(1);
  await expect(tally.getByRole('row', { name: /Samuel Stone/ })).toContainText('50');
  const answers = same.getByRole('list', { name: 'Your answers' });
  await expect(answers).toContainText('Trial 3: Sam Stone and Samuel Stone are the same rider.');

  // Saved with the series: the CSV has one line.
  const file = join(run.userData, 'autumn.csv');
  await stub('showSaveDialog', file);
  await window.getByRole('button', { name: 'Save CSV…' }).click();
  await expect(window.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  expect(readFileSync(file, 'utf8')).toContain('Trial 3,1,Samuel Stone,1,,25,25,50');

  // Undo puts the two lines and the question back.
  await answers.getByRole('button', { name: 'Undo' }).click();
  await expect(tally.getByRole('row', { name: /Stone/ })).toHaveCount(2);
  await expect(pair).toBeVisible();

  await pair.getByRole('button', { name: 'Different riders' }).click();
  await expect(pair).toHaveCount(0);
  await expect(tally.getByRole('row', { name: /Stone/ })).toHaveCount(2);
  await expect(answers).toContainText('Sam Stone and Samuel Stone are different riders.');
  await accessible('Series: answered');
});
