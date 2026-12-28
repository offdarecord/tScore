import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EventStore } from '@tscore/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveResultsRequest } from '../shared/ipc';

// A failed save must never stop the next one (#602). Electron and the results themselves are
// stood in for: this is about the "a save is running" flag, not what the files say.

vi.mock('electron', () => ({ dialog: {}, shell: {} }));
vi.mock('electron-log/main', () => ({ default: { info: vi.fn(), warn: vi.fn() } }));
vi.mock('./i18n', () => ({ resultsWords: () => ({ t: (key: string) => key }), t: String }));
const published = vi.hoisted(() => vi.fn());
vi.mock('./results', () => ({
  finalRevision: () => undefined,
  publishedResults: published,
  resultsFileText: () => '{}',
}));
vi.mock('./rider-sheets', () => ({
  everyRiderSheet: () => ({ riders: [], provisional: true }),
}));

const { saveResults } = await import('./save-results');

const store = {
  eventId: 'e1',
  setup: { event: { code: 'DEMO1' }, days: [{ day: 1, date: '2027-02-06' }] },
  noteResultsSaved: vi.fn(),
} as unknown as EventStore;

describe('saving results', () => {
  let folder: string;
  let request: SaveResultsRequest;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'tscore-save-'));
    request = { folder, items: ['results-file'], juniorInitials: false };
    published.mockReset().mockReturnValue({ results: { classes: [] } });
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it('saves again after a save that failed while planning its files (#602)', async () => {
    published.mockImplementationOnce(() => {
      throw new Error('disk I/O error');
    });
    await expect(saveResults(store, request, null)).rejects.toThrow('disk I/O error');
    // Nothing was written, so nothing is noted as written.
    expect(existsSync(join(folder, '.tscore-saved.json'))).toBe(false);

    const done = await saveResults(store, request, null);
    expect(done).toMatchObject({ folder, stopped: false });
  });

  it('refuses a second save while one is running, and says so', async () => {
    const first = saveResults(store, request, null);
    await expect(saveResults(store, request, null)).rejects.toMatchObject({
      code: 'APP_SAVE_RUNNING',
    });
    await first;
    await expect(saveResults(store, request, null)).resolves.toMatchObject({ stopped: false });
  });
});
