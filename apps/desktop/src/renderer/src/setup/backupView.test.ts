import { describe, expect, it } from 'vitest';
import type { BackupStatus } from '../../../shared/ipc';
import { copiesView, driveLabel } from './backupView';

const base: BackupStatus = { folder: 'C:\\Users\\Example\\tScore\\2027-02-06 ECT', backups: 3 };
const clock = (iso: string) => iso.slice(11, 16);
const service = (s: string) => (s === 'onedrive' ? 'OneDrive' : s);
const view = (s: Partial<BackupStatus>) => copiesView({ ...base, ...s }, clock, service);

const cloud = {
  documentsCopy: 'C:\\Users\\Example\\OneDrive\\Documents\\tScore backups',
  documentsCopySyncedBy: 'onedrive' as const,
};
const usb = { secondPlace: 'E:\\Backups', secondPlaceAvailable: true };

describe('Copies of this event: off this laptop (#307)', () => {
  it('both a cloud folder and a drive: two green lines, each with its last copy', () => {
    const v = view({
      ...cloud,
      ...usb,
      documentsLastAt: '2027-02-06T11:28:00Z',
      secondLastAt: '2027-02-06T11:29:00Z',
    });
    expect(v.verdict).toBe('ok');
    expect(v.off.map((l) => [l.kind, l.tone, l.key, l.values])).toEqual([
      ['cloud', 'ok', 'cloudLast', { service: 'OneDrive', time: '11:28' }],
      ['drive', 'ok', 'driveLast', { drive: 'E:', time: '11:29' }],
    ]);
    expect(v.addDrive).toBeNull();
  });

  it('a cloud folder only: green, with a quieter Add USB or drive', () => {
    const v = view(cloud);
    expect(v.verdict).toBe('ok');
    expect(v.off.map((l) => l.key)).toEqual(['cloudEvery']);
    expect(v.addDrive).toBe('quiet');
  });

  it('a drive only: green, naming the drive, and no cloud service', () => {
    const v = view({ ...usb, secondLastAt: '2027-02-06T11:28:00Z' });
    expect(v.verdict).toBe('ok');
    expect(v.off).toHaveLength(1);
    expect(v.off[0]).toMatchObject({ kind: 'drive', values: { drive: 'E:', time: '11:28' } });
    expect(JSON.stringify(v)).not.toMatch(/OneDrive|Dropbox|Google|iCloud/);
  });

  it('nothing off this laptop: amber, and Add USB or drive is the main button', () => {
    const v = view({});
    expect(v.verdict).toBe('warn');
    expect(v.off).toEqual([{ kind: 'none', tone: 'warn', key: 'none', values: {} }]);
    expect(v.addDrive).toBe('main');
  });

  it("a chosen drive that isn't plugged in: amber, even with a cloud copy", () => {
    const v = view({ ...cloud, ...usb, secondPlaceAvailable: false });
    expect(v.verdict).toBe('warn');
    expect(v.off[1]).toMatchObject({ tone: 'warn', key: 'driveMissing', values: { drive: 'E:' } });
  });

  it('a copy that failed: red, with its reason', () => {
    const v = view({ ...usb, secondProblem: { key: 'errors.BACKUP_COPY_FAILED' } });
    expect(v.verdict).toBe('bad');
    expect(v.off[0]).toMatchObject({ tone: 'bad', key: 'driveFailed' });
    expect(v.off[0]?.problem).toEqual({ key: 'errors.BACKUP_COPY_FAILED' });
  });

  it('a synced Documents folder whose service is unknown is not given a name', () => {
    const v = view({ documentsCopy: cloud.documentsCopy });
    expect(v.off[0]).toMatchObject({ key: 'syncedEvery', values: {} });
  });
});

describe('a drive by its short name', () => {
  it('is its letter on Windows, its volume on a Mac, else the folder', () => {
    expect(driveLabel('e:\\tScore')).toBe('E:');
    expect(driveLabel('/Volumes/TRIALS USB/tScore')).toBe('TRIALS USB');
    expect(driveLabel('/home/example/spare')).toBe('spare');
  });
});
