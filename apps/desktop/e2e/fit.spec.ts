import { expect, test } from '@playwright/test';
import { launchApp, type Launched } from './app';
import { keysFor, LAPTOP, misfits } from './fit';

// The layout check itself (#310): it finds each kind of misfit, and passes text that fits.

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

test('the layout check finds cut-off, wrapped and overflowing wording, and passes what fits', async () => {
  run = await launchApp();
  const { window } = run;
  await window.setViewportSize(LAPTOP);
  await window.setContent(`
    <main style="font: 16px sans-serif">
      <button style="width: 200px">Fits nicely</button>
      <div style="width: 60px; overflow: hidden; white-space: nowrap">Cut off by its box</div>
      <div style="width: 80px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">Ends in an ellipsis</div>
      <button style="width: 70px; white-space: normal">Wraps onto two lines</button>
      <p style="width: 50px">Ergebnisberechnungsübersicht</p>
      <table style="table-layout: fixed; width: 60px"><tr><th style="overflow: hidden">Rundensummen</th></tr></table>
      <div style="width: 3000px">Page too wide</div>
      <div style="width: 100px; overflow-x: auto; white-space: nowrap">Scrolls on purpose, in reach</div>
      <p data-may-wrap style="width: 40px">Allowedtorunoverwithoutcomplaint</p>
    </main>`);
  const found = await misfits(window);
  const about = (text: string) => found.filter((m) => m.text === text).map((m) => m.problem);
  expect(about('Fits nicely')).toEqual([]);
  expect(about('Cut off by its box')).toEqual(['cut off']);
  expect(about('Ends in an ellipsis')).toEqual(['cut off']);
  expect(about('Wraps onto two lines')).toContain('label wraps onto two lines');
  expect(about('Ergebnisberechnungsübersicht')).toEqual(['runs past its box']);
  expect(about('Rundensummen')).toContain('table heading overflows');
  expect(found.some((m) => m.problem.startsWith('the page scrolls sideways'))).toBe(true);
  expect(about('Scrolls on purpose, in reach')).toEqual([]);
  expect(about('Allowedtorunoverwithoutcomplaint')).toEqual([]);
});

test('a misfit is reported with its message key', () => {
  expect(keysFor('en', 'New event')).toContain('home.newEvent');
  expect(keysFor('de', 'Neue Veranstaltung')).toContain('home.newEvent');
  expect(keysFor('en', 'Import 12 riders')[0]).toBe('import.importN_other');
});
