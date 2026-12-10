import { describe, expect, it } from 'vitest';
import { placeList } from './where';

const folders = {
  eventsDir: 'C:\\Users\\Sam\\tScore',
  backupsCopyDir: null,
  settingsDir: 'C:\\Users\\Sam\\AppData\\Roaming\\tScore',
  logFile: 'C:\\Users\\Sam\\AppData\\Roaming\\tScore\\logs\\main.log',
  logDir: 'C:\\Users\\Sam\\AppData\\Roaming\\tScore\\logs',
};

describe('where tScore keeps things (#388)', () => {
  it('lists events, settings and the log when backups go nowhere else', () => {
    expect(placeList(folders).map((p) => p.id)).toEqual(['events', 'settings', 'log']);
  });

  it('adds the cloud-backups line, after events, when that folder is in use', () => {
    const list = placeList({
      ...folders,
      backupsCopyDir: 'C:\\Users\\Sam\\OneDrive\\Documents\\tScore backups',
    });
    expect(list.map((p) => p.id)).toEqual(['events', 'backups', 'settings', 'log']);
    expect(list[1]?.path).toBe('C:\\Users\\Sam\\OneDrive\\Documents\\tScore backups');
  });

  it('shows the log file, and its button opens the folder it is in', () => {
    const log = placeList(folders).find((p) => p.id === 'log');
    expect(log).toEqual({ id: 'log', path: folders.logFile, folder: folders.logDir });
  });

  it('opens each other place at the path it shows', () => {
    for (const p of placeList({ ...folders, backupsCopyDir: 'D:\\backups' })) {
      if (p.id !== 'log') expect(p.folder).toBe(p.path);
    }
  });
});
