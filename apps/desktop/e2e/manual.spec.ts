import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, chooseColours, launchApp, type Launched } from './app';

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

/** A new event (the usual classes, 10 sections × 4 laps) with three riders, at Manual entry. */
async function accessible(when: string) {
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${when}: ${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
  ).toEqual([]);
}

async function eventAtManualEntry() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class\r\n17,Sam,Specimen,Trial 3\r\n21,Jamie,Sample,Trial 4\r\n23,Alex,Instance,Trial 4\r\n',
  );
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 3 riders' }).click();
  await expect(window.getByText('3 riders imported.')).toBeVisible();

  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await expect(window.getByRole('heading', { name: 'Manual entry', level: 2 })).toBeVisible();
}

test('L changes the lap from the keyboard, for cards handed in out of order', async () => {
  await eventAtManualEntry();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  const lap = window.getByLabel('Lap L');
  await expect(
    window.getByText(/To change the lap, press L, or \+ and − on the number pad\./),
  ).toBeVisible();

  // Rider 21's lap 2 card comes in first: number, Enter, L, scores, Enter.
  await rider.fill('21');
  await rider.press('Enter');
  await expect(lap).toHaveValue('1');
  await expect(scores).toBeFocused();
  await scores.pressSequentially('01');
  await scores.press('l');
  await expect(lap).toHaveValue('2');
  await expect(window.getByRole('status').filter({ hasText: 'Lap 2 of 4' })).toHaveCount(1);
  // The key changes the lap, not the scores: the digits typed so far stay, and no L is added.
  await expect(scores).toBeFocused();
  await expect(scores).toHaveValue('01');
  await scores.pressSequentially('00000000');
  await scores.press('Enter');
  await expect(window.getByText('✓ Saved rider 21 lap 2: total 1. Next card.')).toBeVisible();

  // Next card for 21 starts on lap 1. L onto lap 2, already in, shows it; L again moves on.
  await rider.fill('21');
  await rider.press('Enter');
  await expect(lap).toHaveValue('1');
  await scores.press('L');
  await expect(lap).toHaveValue('2');
  await expect(window.getByText('Lap 2 for rider 21 is already in.')).toBeVisible();
  await expect(scores).toBeDisabled();
  await accessible('Manual entry after L onto a lap already in');
  await window.keyboard.press('l');
  await expect(lap).toHaveValue('3');
  await expect(scores).toBeEnabled();
  await expect(scores).toBeFocused();
  // After the last lap, L goes round to lap 1.
  await scores.press('l');
  await scores.press('l');
  await expect(lap).toHaveValue('1');
  await accessible('Manual entry after changing the lap with L');
});

test('a card is typed in from a number pad alone, with + and − to change the lap (#60)', async () => {
  await eventAtManualEntry();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  const lap = window.getByLabel('Lap L');

  // Number, number pad Enter, + to lap 2, scores, number pad Enter: no letters, no mouse. The
  // digits are typed as plain digits, which is what a number pad sends with Num Lock on.
  await rider.pressSequentially('23');
  await window.keyboard.press('NumpadEnter');
  await expect(lap).toHaveValue('1');
  await expect(scores).toBeFocused();
  await scores.pressSequentially('01');
  await window.keyboard.press('NumpadAdd');
  await expect(lap).toHaveValue('2');
  await window.keyboard.press('NumpadAdd');
  await expect(lap).toHaveValue('3');
  // − steps back, and from lap 1 goes round to the last lap.
  await window.keyboard.press('NumpadSubtract');
  await expect(lap).toHaveValue('2');
  await expect(window.getByRole('status').filter({ hasText: 'Lap 2 of 4' })).toHaveCount(1);
  // The signs change the lap, not the scores: the digits typed so far stay, and no sign is added.
  await expect(scores).toBeFocused();
  await expect(scores).toHaveValue('01');
  await scores.pressSequentially('00000000');
  await window.keyboard.press('NumpadEnter');
  await expect(window.getByText('✓ Saved rider 23 lap 2: total 1. Next card.')).toBeVisible();

  // Saving puts the cursor back in the rider box, empty, for the next card.
  await expect(rider).toBeFocused();
  await expect(rider).toHaveValue('');
  await rider.fill('23');
  await window.keyboard.press('NumpadEnter');
  await expect(lap).toHaveValue('1');
  await expect(scores).toBeFocused();
  await window.keyboard.press('NumpadSubtract');
  await expect(lap).toHaveValue('4');
  await accessible('Manual entry after changing the lap from the number pad');
});

test('a rider with every lap in: Enter goes to edit the card, and L, + and − still work (#491)', async () => {
  await eventAtManualEntry();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  const lap = window.getByLabel('Lap L');
  const editInstead = window.getByRole('button', { name: /Edit that card instead/ });

  // All four of rider 21's laps in.
  for (const n of [1, 2, 3, 4]) {
    await rider.fill('21');
    await rider.press('Enter');
    await expect(lap).toHaveValue(String(n));
    await scores.fill('0000000000');
    await scores.press('Enter');
    await expect(window.getByText(`✓ Saved rider 21 lap ${n}: total 0. Next card.`)).toBeVisible();
  }

  // Number, Enter: it lands on the last lap, already in. The scores box is shut, so the cursor
  // goes to "Edit that card instead", not left in the rider box where L would be typed.
  await rider.fill('21');
  await rider.press('Enter');
  await expect(lap).toHaveValue('4');
  await expect(window.getByText('Lap 4 for rider 21 is already in.')).toBeVisible();
  await expect(scores).toBeDisabled();
  await expect(editInstead).toBeFocused();
  await accessible('Manual entry with every lap in');

  // L and the number pad's + and − change the lap from there.
  await window.keyboard.press('l');
  await expect(lap).toHaveValue('1');
  await expect(editInstead).toBeFocused();
  await window.keyboard.press('NumpadAdd');
  await expect(lap).toHaveValue('2');
  await window.keyboard.press('NumpadSubtract');
  await window.keyboard.press('NumpadSubtract');
  await expect(lap).toHaveValue('4');
  await expect(rider).toHaveValue(/^21 /);

  // In the rider box, the number pad's − still changes the lap, but a hyphen is typed (a name
  // can have one).
  await rider.focus();
  await window.keyboard.press('NumpadSubtract');
  await expect(lap).toHaveValue('3');
  await expect(rider).toHaveValue(/^21 [^-]*$/);
  // That lap is in too, so the cursor has gone to "Edit that card instead": back to the rider box.
  await expect(editInstead).toBeFocused();
  await rider.focus();
  await window.keyboard.press('End');
  await window.keyboard.press('Minus');
  await expect(rider).toHaveValue(/-$/);

  // Enter on "Edit that card instead" opens that card, with the cursor in its scores.
  await rider.fill('21');
  await rider.press('Enter');
  await window.keyboard.press('NumpadSubtract');
  await expect(lap).toHaveValue('3');
  await expect(editInstead).toBeFocused();
  await window.keyboard.press('Enter');
  await expect(
    window.getByText('Editing an earlier card: rider 21, lap 3.', { exact: false }),
  ).toBeVisible();
  await expect(scores).toBeFocused();
  await expect(scores).toHaveValue('0000000000');

  // Saving the change puts the cursor back in the rider box, ready for the next card: the box was
  // shut while editing, and the keyboard alone carries on.
  await scores.fill('0000000001');
  await scores.press('Enter');
  await expect(window.getByText('✓ Changed rider 21 lap 3: total now 1.')).toBeVisible();
  await expect(rider).toBeEnabled();
  await expect(rider).toBeFocused();

  // So does Esc, leaving an edit without saving.
  await rider.fill('21');
  await rider.press('Enter');
  await expect(editInstead).toBeFocused();
  await window.keyboard.press('Enter');
  await expect(scores).toBeFocused();
  await window.keyboard.press('Escape');
  await expect(rider).toBeEnabled();
  await expect(rider).toBeFocused();
});

test('on a slow laptop, the cursor never leaves the box being typed in (#627)', async () => {
  await eventAtManualEntry();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  const lap = window.getByLabel('Lap L');

  // A busy laptop runs its timers late: any cursor move left to one comes after the next key.
  const late = 400;
  await window.evaluate((ms) => {
    const real = globalThis.setTimeout.bind(globalThis);
    globalThis.setTimeout = ((run: () => void, wait = 0) =>
      real(run, wait + ms)) as typeof setTimeout;
  }, late);

  // Number, Enter, scores, with no wait between them: every score lands in the scores box.
  await rider.fill('21');
  await window.keyboard.press('Enter');
  await window.keyboard.type('0102530010');
  await expect(scores).toHaveValue('0102530010');
  await expect(rider).toHaveValue('21 Jamie Sample');

  // Change the lap, then go straight back to the rider box: the cursor stays there, so a hyphen
  // is typed, not taken as "previous lap".
  await rider.focus();
  await window.keyboard.press('NumpadAdd');
  await expect(lap).toHaveValue('2');
  await rider.focus();
  await window.waitForTimeout(late * 2);
  await window.keyboard.press('End');
  await window.keyboard.press('Minus');
  await expect(rider).toHaveValue('21 Jamie Sample-');
});

test('a card is typed in with the keyboard alone, checked as it is typed, and saved', async () => {
  await eventAtManualEntry();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');

  await rider.fill('17');
  await rider.press('Enter');
  await expect(window.getByLabel('Lap L')).toHaveValue('1');
  await expect(scores).toBeFocused();

  await scores.fill('0104');
  await expect(window.getByText("4 isn't a score (section 4). Use 0, 1, 2, 3 or 5.")).toBeVisible();
  await expect(window.getByRole('button', { name: /Save card/ })).toBeDisabled();
  await scores.fill('01020');
  await expect(window.getByText('5 sections still to type.')).toBeVisible();
  await scores.fill('0102530010');
  await expect(window.getByTestId('card-preview')).toContainText('Lap total12');
  await scores.press('Enter');

  await expect(
    window.getByRole('status').filter({ hasText: 'Saved rider 17 lap 1' }),
  ).toContainText('✓ Saved rider 17 lap 1: total 12. Next card.');
  await expect(rider).toBeFocused();
  const earlier = window.getByRole('region', { name: 'Earlier cards' });
  await expect(earlier.getByRole('row').nth(1)).toContainText('1710102530010');
  await expect(earlier.getByRole('row').nth(1)).toContainText('Typed');

  // The next card for the same rider goes to lap 2.
  await rider.fill('Spec');
  await window.getByRole('option', { name: /17 Sam Specimen/ }).click();
  await expect(window.getByLabel('Lap L')).toHaveValue('2');

  // Typing a lap that's already in offers to edit it instead.
  await window.getByLabel('Lap L').selectOption('1');
  await expect(window.getByText('Lap 1 for rider 17 is already in.')).toBeVisible();
  // The preview shows that card as saved, view only, without pressing Edit (#238).
  const preview = window.getByRole('region', { name: 'Card preview' });
  await expect(preview.getByText(/^Saved card: typed \d\d:\d\d$/)).toBeVisible();
  await expect(preview.getByText('View only')).toBeVisible();
  await expect(window.getByTestId('card-preview')).toContainText('Lap total12');
  await expect(scores).toBeDisabled();
  await expect(scores).toHaveValue('');
  await accessible('Manual entry showing a saved card');
  await window.screenshot({ path: test.info().outputPath('saved-card-preview.png') });
  await chooseColours(window, 'Dark');
  await accessible('Manual entry showing a saved card, in Dark');
  await window.screenshot({ path: test.info().outputPath('saved-card-preview-dark.png') });
  await chooseColours(window, 'Light');
  // Back to a lap not in yet: the blank draft again.
  await window.getByLabel('Lap L').selectOption('2');
  await expect(preview.getByText('View only')).toHaveCount(0);
  await expect(window.getByTestId('card-preview')).not.toContainText('Lap total12');
  await window.getByLabel('Lap L').selectOption('1');
  await window.getByRole('button', { name: 'Edit that card instead' }).click();
  await expect(preview.getByText('View only')).toHaveCount(0);
  await expect(window.getByText(/Editing an earlier card: rider 17, lap 1/)).toBeVisible();
  await scores.fill('0102530015');
  await window.getByRole('button', { name: /Save change/ }).click();
  await expect(window.getByText('✓ Changed rider 17 lap 1: total now 17.')).toBeVisible();
  await expect(earlier.getByRole('row').nth(1)).toContainText('Edited');

  // Saved for good: still there after a restart.
  await run.app.close();
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await expect(
    window.getByRole('region', { name: 'Earlier cards' }).getByRole('row').nth(1),
  ).toContainText('0102530015');
});

test('a discarded card typed in after the sections change is settled, with every score (#497)', async () => {
  await eventAtManualEntry();
  const sections = async (n: string) => {
    await nav().getByRole('button', { name: 'Event setup' }).click();
    await window.getByLabel('Sections per lap for Trial 3').fill(n);
    await window.getByRole('button', { name: 'Save changes' }).click();
    await expect(window.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  };
  // Rider 17's lap 1 is scanned with 10 sections, one unclear, then discarded.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(window.getByRole('status').first()).toContainText('Needs a look', {
    timeout: 10_000,
  });
  await window.keyboard.press('Enter');

  // Edited on Manual entry, it opens with an empty scores box for the whole card, and what the
  // camera read under it: no ? to delete first. Esc leaves it waiting for review.
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await window.getByRole('button', { name: 'Edit rider 17 lap 1' }).click();
  const scores = window.getByLabel('Scores, section 1 onwards');
  await expect(scores).toBeFocused();
  await expect(scores).toHaveValue('');
  await expect(
    window.getByText(/^The camera read [\d ?]*\?[\d ?]*\. Type the whole card in\.$/),
  ).toBeVisible();
  await accessible('Manual entry editing a card with ?');
  await window.keyboard.type('1500');
  await expect(scores).toHaveValue('1500');
  await window.keyboard.press('Escape');
  await expect(window.getByText(/^The camera read/)).toHaveCount(0);

  await nav().getByRole('button', { name: 'Review queue, 1 waiting' }).click();
  await window.getByRole('button', { name: 'Discard and re-scan' }).click();
  await window.getByRole('button', { name: 'Discard it' }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();

  // The class now rides 8: the typed card has 8 scores, and nothing waits for a person.
  await sections('8');
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await window.getByLabel('Rider: number or name').fill('17');
  await window.getByLabel('Rider: number or name').press('Enter');
  await window.getByLabel('Scores, section 1 onwards').fill('15003123');
  await window.getByLabel('Scores, section 1 onwards').press('Enter');
  await expect(window.getByText('✓ Saved rider 17 lap 1: total 15. Next card.')).toBeVisible();
  await nav().getByRole('button', { name: 'Review queue', exact: true }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();

  // Then 9: the card is edited to add the score it never had.
  await sections('9');
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await window.getByRole('button', { name: 'Edit rider 17 lap 1' }).click();
  await window.getByLabel('Scores, section 1 onwards').fill('150031232');
  await window.getByLabel('Scores, section 1 onwards').press('Enter');
  await expect(
    window.getByRole('region', { name: 'Earlier cards' }).getByRole('row').nth(1),
  ).toContainText('150031232');
  await accessible('Manual entry after the sections change');
});

test('a penalty is added and removed on Manual entry', async () => {
  await eventAtManualEntry();
  await window.getByLabel('Rider: number or name').fill('21');
  await window.getByLabel('Rider: number or name').press('Enter');
  await window.getByRole('button', { name: 'Add penalty…' }).click();
  const form = window.getByRole('region', { name: 'Add penalty' });
  await expect(form.getByRole('button', { name: 'Save penalty' })).toBeDisabled();
  await form.getByLabel('Points').fill('5');
  await form.getByLabel('Reason').selectOption('dissent');
  await form.getByRole('button', { name: 'Save penalty' }).click();
  await expect(window.getByText('✓ Penalty of 5 added for rider 21.')).toBeVisible();
  const list = window.getByRole('region', { name: 'Penalties for this rider' });
  await expect(list).toContainText('+5 · Dissent / arguing with an observer · lap 1');

  // "Other" needs a few words saying what for.
  await window.getByRole('button', { name: 'Add penalty…' }).click();
  await form.getByLabel('Points').fill('10');
  await form.getByLabel('Reason').selectOption('other');
  await expect(form.getByRole('button', { name: 'Save penalty' })).toBeDisabled();
  await form.getByLabel('What for').fill('Riding the course before the start');
  await form.getByRole('button', { name: 'Save penalty' }).click();
  await expect(list).toContainText('+10 · Other (Riding the course before the start)');

  await list.getByRole('button', { name: 'Remove penalty of 5' }).click();
  await expect(list).not.toContainText('+5');
  await expect(window.getByText('✓ Penalty removed for rider 21. Logged.')).toBeVisible();
});

test('the Manual entry screen meets WCAG 2.2 AA (automated check)', async () => {
  await eventAtManualEntry();
  await window.getByLabel('Rider: number or name').fill('23');
  await window.getByLabel('Rider: number or name').press('Enter');
  await window.getByLabel('Scores, section 1 onwards').fill('01');
  await window.getByRole('button', { name: 'Add penalty…' }).click();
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

test('Ctrl+Z or Undo straight after a save takes the card back out', async () => {
  await eventAtManualEntry();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  const undo = window.getByRole('button', { name: /^Undo/ });
  const earlier = window.getByRole('region', { name: 'Earlier cards' });
  const type = async (number: string, card: string) => {
    await rider.fill(number);
    await rider.press('Enter');
    await scores.fill(card);
    await scores.press('Enter');
  };
  const takenOut = window.getByText(
    "✓ Rider 21's lap 1 card taken back out. Type it again for the right rider.",
  );

  // Saved on the wrong rider: Ctrl+Z from the empty rider box, where the cursor waits.
  await type('21', '0100300105');
  await expect(window.getByText('✓ Saved rider 21 lap 1: total 10. Next card.')).toBeVisible();
  await expect(undo).toBeVisible();
  await accessible('Manual entry after a save, with Undo');
  await expect(rider).toBeFocused();
  await window.keyboard.press('Control+z');
  await expect(takenOut).toBeVisible();
  await expect(undo).toHaveCount(0);
  await expect(earlier).toContainText('No cards yet.');
  await expect(window.getByRole('region', { name: 'Removed cards' })).toHaveCount(0);
  await expect(rider).toBeFocused();
  // Pressed again, there's nothing left to undo.
  await window.keyboard.press('Control+z');
  await expect(takenOut).toBeVisible();

  // The lap is open again. Undo stays while the next number is typed, and works by mouse.
  await type('21', '0000000000');
  await expect(window.getByText('✓ Saved rider 21 lap 1: total 0. Next card.')).toBeVisible();
  await rider.pressSequentially('2');
  await undo.click();
  await expect(takenOut).toBeVisible();
  await expect(rider).toHaveValue('');
  await expect(rider).toBeFocused();

  // Once the next rider is chosen it's gone, and Ctrl+Z leaves the saved card alone.
  await type('21', '0000000000');
  await expect(undo).toBeVisible();
  await rider.fill('23');
  await rider.press('Enter');
  await expect(undo).toHaveCount(0);
  await window.keyboard.press('Control+z');
  await window.keyboard.press('Escape');
  await window.keyboard.press('Control+z');
  await expect(earlier.getByRole('button', { name: 'Edit rider 21 lap 1' })).toBeVisible();

  // Changing an earlier card offers no Undo.
  await earlier.getByRole('button', { name: 'Edit rider 21 lap 1' }).click();
  await scores.fill('0000000001');
  await scores.press('Enter');
  await expect(window.getByText('✓ Changed rider 21 lap 1: total now 1.')).toBeVisible();
  await expect(undo).toHaveCount(0);
});

test('a card typed against the wrong rider is removed, with its penalty, and put back', async () => {
  await eventAtManualEntry();
  const riderBox = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  // On autopilot: rider 21's lap 1 gets someone else's scores, and a penalty on that lap.
  await riderBox.fill('21');
  await riderBox.press('Enter');
  await scores.fill('0100300105');
  await scores.press('Enter');
  await expect(window.getByText('✓ Saved rider 21 lap 1: total 10. Next card.')).toBeVisible();
  await riderBox.fill('21');
  await riderBox.press('Enter');
  await window.getByRole('button', { name: 'Add penalty…' }).click();
  const form = window.getByRole('region', { name: 'Add penalty' });
  await form.getByLabel('Points').fill('5');
  await form.getByLabel('Lap', { exact: true }).selectOption('1');
  await form.getByRole('button', { name: 'Save penalty' }).click();
  await expect(window.getByText('✓ Penalty of 5 added for rider 21.')).toBeVisible();

  // Only while editing a card, and the reason is the friction: Remove stays off until chosen.
  await expect(window.getByRole('button', { name: 'Remove this card…' })).toHaveCount(0);
  await window.getByRole('button', { name: 'Edit rider 21 lap 1' }).click();
  await window.getByRole('button', { name: 'Remove this card…' }).click();
  const dialog = window.getByRole('dialog', { name: "Remove rider 21's lap 1 card" });
  await expect(dialog).toContainText('0100300105');
  await expect(dialog).toContainText('The penalty on this lap (5 points) is removed too');
  await expect(dialog.getByRole('button', { name: 'Remove card' })).toBeDisabled();
  await dialog.getByLabel('Something else').check();
  await expect(dialog.getByRole('button', { name: 'Remove card' })).toBeDisabled();
  await dialog.getByLabel('Entered against the wrong rider').check();
  await accessible('the Remove card dialog');
  await dialog.getByRole('button', { name: 'Remove card' }).click();

  // Out: the lap is open again, the penalty went too, and Undo puts both back.
  await expect(dialog).toHaveCount(0);
  await expect(
    window.getByText("Rider 21's lap 1 card removed. Kept in the card's history."),
  ).toBeVisible();
  const removed = window.getByRole('region', { name: 'Removed cards' });
  await expect(removed).toContainText('Wrong rider · its penalty too');
  await accessible('Manual entry after removing a card');
  await expect(window.getByRole('button', { name: /^Undo/ })).toBeFocused();
  await window.keyboard.press('Control+z');
  await expect(window.getByText("✓ Rider 21's lap 1 card put back.")).toBeVisible();
  await expect(removed).toHaveCount(0);
  await riderBox.fill('21');
  await riderBox.press('Enter');
  await expect(window.getByRole('region', { name: 'Penalties for this rider' })).toContainText(
    '+5',
  );

  // Removed again, then put back from the list.
  await window.getByRole('button', { name: 'Edit rider 21 lap 1' }).click();
  await window.getByRole('button', { name: 'Remove this card…' }).click();
  await dialog.getByLabel('Entered twice').check();
  await dialog.getByRole('button', { name: 'Remove card' }).click();
  await removed.getByRole('button', { name: 'Put back rider 21 lap 1' }).click();
  await expect(window.getByText("✓ Rider 21's lap 1 card put back.")).toBeVisible();
  await expect(
    window.getByRole('region', { name: 'Earlier cards' }).getByRole('row').nth(1),
  ).toContainText('0100300105');
});
