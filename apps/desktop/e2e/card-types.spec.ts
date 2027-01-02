import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import type { TscoreApi } from '../src/shared/ipc';
import { cardTypeBox, chooseCardType, launchApp, type Launched } from './app';

// An invented club card, shared as a club would share it (issue #108).

const runs: Launched[] = [];
test.afterEach(async () => {
  while (runs.length) await runs.pop()?.app.close();
});

async function launch() {
  const run = await launchApp();
  runs.push(run);
  return run;
}

/** A 1×1 PNG: a stand-in for the blank card's picture. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64',
);

const PROFILE = {
  schema: 'tscore.card_profile/1',
  id: 'example-club-10',
  name: 'Example club card, 10 sections',
  card: { width_mm: 55, height_mm: 140 },
  rows: 10,
  grid: { unit: 'column-width', row_pitch: 0.7, cell_radius: 0.15 },
  columns: [
    { score: 0, across: -1.5 },
    { score: 1, across: -1 },
    { score: 2, across: 1 },
    { score: 3, across: 1.5 },
    { score: 5, across: 2 },
  ],
  locator: 'black-column',
  marking_style: 'punch',
  correction_rules: 'inverse-all-but-one',
  thresholds: {
    mark: 0.5,
    confidence_gap: 0.2,
    colour_channel: 'luma',
    tuned_from: { source: 'synthetic', cards: 10, rows: 100, rows_read: 1, wrong_auto_accepts: 0 },
  },
  // A file can't make itself trusted: tScore imports it as assisted anyway.
  trust: 'trusted',
  blank_image: 'blank.png',
};

function files() {
  const dir = mkdtempSync(join(tmpdir(), 'tscore-card-'));
  const good = join(dir, 'example-club-10.tscore-card');
  writeFileSync(
    good,
    zipSync({ 'profile.json': strToU8(JSON.stringify(PROFILE)), 'blank.png': PNG }),
  );
  const fake = join(dir, 'fake.tscore-card');
  writeFileSync(fake, 'not a card type');
  return { dir, good, fake };
}

async function pick(run: Launched, file: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, file);
}

async function noAxeViolations(window: Page) {
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

async function openCardTypes(window: Page) {
  await window.getByRole('button', { name: 'Card types' }).click();
  await expect(window.getByRole('heading', { name: 'Card types', level: 2 })).toBeVisible();
}

test('a club card type is imported, shared, and imported the same on another laptop', async () => {
  const { dir, good, fake } = files();
  const one = await launch();
  const window = one.window;
  await openCardTypes(window);
  await expect(window.getByText('VIC 16 sections')).toBeVisible();
  await expect(window.getByText('No card types imported on this laptop yet.')).toBeVisible();
  await noAxeViolations(window);

  // A fake file is refused with its code, and nothing changes.
  await pick(one, fake);
  await window.getByRole('button', { name: 'Import card type…' }).click();
  await expect(window.getByRole('alert')).toContainText('TS-CARD-009');
  await expect(window.getByText('No card types imported on this laptop yet.')).toBeVisible();

  await pick(one, good);
  await window.getByRole('button', { name: 'Import card type…' }).click();
  await expect(window.getByRole('status')).toContainText('Imported Example club card');
  const row = window.getByRole('row', { name: /Example club card/ });
  await expect(row).not.toContainText('You confirm every card');

  // Share: what the file holds, the credit, then save and email.
  await row.getByRole('button', { name: 'Share Example club card, 10 sections…' }).click();
  const share = window.getByRole('dialog', { name: 'Share Example club card, 10 sections' });
  await expect(share).toBeVisible();
  await expect(share.getByText('profile.json', { exact: true })).toBeVisible();
  await expect(share.getByText('blank.png', { exact: true })).toBeVisible();
  await expect(share.getByRole('img', { name: 'The blank card in the file' })).toBeVisible();
  await share.getByLabel('Club').fill('Example Trials Club');
  await share.getByLabel('State').fill('Example State');
  const shown = share.getByLabel('The card type, exactly as it goes in the file');
  await expect(shown).toContainText('"trust": "assisted"');
  await expect(shown).toContainText('"club": "Example Trials Club"');
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  await noAxeViolations(window);

  const saveTo = join(dir, 'shared', 'example-club-10.tscore-card');
  await one.app.evaluate(({ dialog }, path) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: path })) as typeof dialog.showSaveDialog;
  }, saveTo);
  mkdirSync(join(dir, 'shared'));
  await share.getByRole('button', { name: 'Save file…' }).click();
  await expect(share.getByRole('status')).toContainText('Saved as example-club-10.tscore-card');
  // Exactly the profile and the picture: nothing else.
  expect(Object.keys(unzipSync(readFileSync(saveTo))).sort()).toEqual([
    'blank.png',
    'profile.json',
  ]);

  await one.app.evaluate(({ shell }) => {
    shell.openExternal = ((url: string) => {
      (globalThis as { opened?: string }).opened = url;
      return Promise.resolve();
    }) as typeof shell.openExternal;
  });
  await share.getByRole('button', { name: 'Email it…' }).click();
  await expect(share.getByRole('status')).toContainText('Attach example-club-10.tscore-card');
  const url = await one.app.evaluate(() => (globalThis as { opened?: string }).opened ?? '');
  expect(url).toMatch(/^mailto:tscoreapp@outlook\.com\?subject=tScore%20card%20profile/);
  expect(decodeURIComponent(url)).toContain('example-club-10.tscore-card is attached');

  // Catch the copy in the app: the laptop's clipboard may be in use by something else.
  await one.app.evaluate(({ clipboard }) => {
    clipboard.writeText = ((text: string) => {
      (globalThis as { copied?: string }).copied = text;
    }) as typeof clipboard.writeText;
  });
  await share.getByRole('button', { name: 'Copy address' }).click();
  await expect(share.getByRole('status')).toContainText('Copied tscoreapp@outlook.com');
  expect(await one.app.evaluate(() => (globalThis as { copied?: string }).copied)).toBe(
    'tscoreapp@outlook.com',
  );
  await expect(share.getByRole('link', { name: 'Use the New card type form' })).toHaveAttribute(
    'href',
    /new_card_type\.yml/,
  );
  await share.getByRole('button', { name: 'Done' }).click();

  // Another laptop imports the shared file and keeps the very same card type.
  const two = await launch();
  await openCardTypes(two.window);
  await pick(two, saveTo);
  await two.window.getByRole('button', { name: 'Import card type…' }).click();
  await expect(two.window.getByRole('status')).toContainText('Imported Example club card');
  await expect(two.window.getByRole('row', { name: /Example club card/ })).toContainText(
    'Example Trials Club, Example State',
  );
  const kept = (run: Launched) =>
    JSON.parse(
      readFileSync(join(run.userData, 'card-profiles', 'example-club-10.json'), 'utf8'),
    ) as Record<string, unknown>;
  const { credit, ...second } = kept(two);
  expect(second).toEqual(kept(one));
  expect(credit).toEqual({ club: 'Example Trials Club', state: 'Example State' });
  expect(readFileSync(join(two.userData, 'card-profiles', 'example-club-10.blank.png'))).toEqual(
    PNG,
  );
});

test('Card types lists the ways to add one before imports, and renames a card type (#153, #154)', async () => {
  const { good } = files();
  const run = await launch();
  const window = run.window;
  await openCardTypes(window);
  // Built in first, then setting up your own card, then imported ones: on screen and for Tab.
  const sections = await window
    .getByRole('heading', { level: 3 })
    .evaluateAll((hs) => hs.map((h) => h.textContent));
  expect(sections).toEqual([
    'Built into tScore',
    'Add a card type from one photo',
    'Imported on this laptop',
  ]);
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).focus();
  await window.keyboard.press('Tab');
  await expect(window.getByRole('button', { name: 'Import card type…' })).toBeFocused();
  await expect(window.getByText('Every card is read by the camera.')).toBeVisible();
  // A card type tScore no longer offers isn't listed, here or for a new event.
  await expect(window.getByRole('row', { name: /TAS 15 sections/ })).toBeVisible();
  await expect(window.getByRole('row', { name: /NZ South Island 15 sections/ })).toBeVisible();
  await expect(window.getByRole('row', { name: /TAS small 15 sections/ })).toBeVisible();
  await expect(window.getByText('ACT 10 sections')).toHaveCount(0);
  // Saving is set at the scan desk, not shown under each card type (#314).
  await expect(window.getByText('Saves clear cards automatically')).toHaveCount(0);

  await pick(run, good);
  await window.getByRole('button', { name: 'Import card type…' }).click();
  const row = window.getByRole('row', { name: /Example club card/ });
  await expect(row).not.toContainText('You confirm every card');
  // Built-in card types have no Rename: their names come with tScore.
  await expect(
    window.getByRole('row', { name: /VIC 16 sections/ }).getByRole('button'),
  ).toHaveCount(0);

  await row.getByRole('button', { name: 'Rename Example club card, 10 sections…' }).click();
  const dialog = window.getByRole('dialog', { name: 'Rename Example club card, 10 sections' });
  await expect(dialog).toBeVisible();
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  await noAxeViolations(window);
  const name = dialog.getByLabel('New name');
  await name.fill('vic 16 sections');
  await dialog.getByRole('button', { name: 'Rename' }).click();
  await expect(dialog.getByText('Another card type on this laptop has this name.')).toBeVisible();
  await name.fill('Example club, Saturday stock');
  await dialog.getByRole('button', { name: 'Rename' }).click();
  await expect(dialog).toBeHidden();
  await expect(window.getByRole('status')).toContainText(
    'Renamed to Example club, Saturday stock.',
  );
  await expect(window.getByRole('row', { name: /Example club, Saturday stock/ })).toBeVisible();
  // Only the name changed: the same id, kept in the same file.
  const kept = JSON.parse(
    readFileSync(join(run.userData, 'card-profiles', 'example-club-10.json'), 'utf8'),
  ) as Record<string, unknown>;
  expect([kept['id'], kept['name']]).toEqual(['example-club-10', 'Example club, Saturday stock']);

  // Event setup lists each card type by its own name.
  await window.getByRole('button', { name: 'All events', exact: true }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await cardTypeBox(window).click();
  const types = window.getByRole('listbox', { name: /^Card type/ });
  await expect(types.getByRole('group').first()).toContainText('Example club, Saturday stock');
  await expect(types.getByRole('option', { name: /^VIC 16 sections/ })).toBeVisible();
  await expect(types.getByRole('option', { name: /^ACT 10 sections/ })).toHaveCount(0);
});

test('an event already using a card type tScore no longer offers still opens with it', async () => {
  const { window } = await launch();
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  // As an earlier version saved it: set up with ACT 10 sections.
  const saved = await window.evaluate(async () => {
    const { tscore } = globalThis as unknown as { tscore: TscoreApi };
    const open = await tscore.currentEvent();
    if (!open) return 'no event is open';
    const { setup } = open;
    const r = await tscore.updateSetup({
      ...setup,
      event: { ...setup.event, card_profile: 'cbr-v1' },
    });
    return r.ok ? 'saved' : r.error.message;
  });
  expect(saved).toBe('saved');
  await window.getByRole('button', { name: 'All events', exact: true }).click();
  await window
    .getByRole('button', { name: /Example Club Trial/ })
    .first()
    .click();
  await window.getByRole('button', { name: 'Event setup' }).click();
  await expect(cardTypeBox(window)).toHaveValue('ACT 10 sections');
  // Marked with a pen: its cards are typed in (ADR 0019).
  const pen = window.getByText('Marked with a pen', { exact: false });
  await expect(pen).toBeVisible();
  // Still listed after another is chosen, so it can be chosen again before saving.
  await chooseCardType(window);
  await expect(pen).toHaveCount(0);
  await chooseCardType(window, 'ACT 10 sections');
});

test('a card type marked with a pen is refused, and one kept from before is typed in (ADR 0019)', async () => {
  const ink = { ...PROFILE, id: 'example-ink-10', name: 'Example ink card', marking_style: 'ink' };
  // Kept on this laptop by an earlier version, before tScore read punched cards only.
  const userData = mkdtempSync(join(tmpdir(), 'tscore-e2e-'));
  const kept = join(userData, 'card-profiles');
  mkdirSync(kept, { recursive: true });
  writeFileSync(
    join(kept, 'example-ink-10.json'),
    JSON.stringify({ ...ink, trust: 'assisted', blank_image: undefined }),
  );
  const run = await launchApp({ userData, eventsDir: join(userData, 'events') });
  runs.push(run);
  const { window } = run;
  await openCardTypes(window);
  const row = window.getByRole('row', { name: /Example ink card/ });
  await expect(row).toContainText('Marked with a pen');
  await expect(row.getByRole('button', { name: /Set up again/ })).toHaveCount(0);
  await noAxeViolations(window);

  // Another pen-marked card type can't be added from a file.
  const dir = mkdtempSync(join(tmpdir(), 'tscore-card-'));
  const file = join(dir, 'other-ink.tscore-card');
  const other = { ...ink, id: 'other-ink-10', name: 'Other ink card' };
  writeFileSync(
    file,
    zipSync({ 'profile.json': strToU8(JSON.stringify(other)), 'blank.png': PNG }),
  );
  await pick(run, file);
  await window.getByRole('button', { name: 'Import card type…' }).click();
  await expect(window.getByRole('alert').filter({ hasText: 'TS-CARD-018' })).toBeVisible();
  await expect(window.getByRole('row', { name: /Other ink card/ })).toHaveCount(0);

  // Not offered for a new event.
  await window
    .getByRole('button', { name: /All events|Back/ })
    .first()
    .click();
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await cardTypeBox(window).click();
  await expect(window.getByRole('option', { name: /^VIC 16 sections/ })).toBeVisible();
  await expect(window.getByRole('option', { name: /^Example ink card/ })).toHaveCount(0);
});
