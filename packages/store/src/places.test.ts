import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  eventPlaces,
  isInside,
  oneDriveFolders,
  parseOneDriveRegistry,
  shareServices,
  syncedBy,
  type SyncEnvironment,
} from './places.js';

// Every laptop here is described, never read: no real environment, registry or files.

const noMarkers = () => false;

/** A Windows laptop with these environment variables (and registry folders). */
function windows(
  env: Record<string, string> = {},
  registryFolders: string[] = [],
): SyncEnvironment {
  return { env, registryFolders, platform: 'win32', isFile: noMarkers };
}

const mac = (env: Record<string, string> = {}): SyncEnvironment => ({
  env,
  platform: 'darwin',
  isFile: noMarkers,
});

describe('services to share a file from', () => {
  // The real path style, so the made-up home folder's files are found on any computer.
  const platform = process.platform === 'win32' ? 'win32' : 'darwin';
  const home = (...files: string[][]) => {
    const dir = mkdtempSync(join(tmpdir(), 'tscore-home-'));
    for (const f of files) {
      mkdirSync(join(dir, ...f.slice(0, -1)), { recursive: true });
      writeFileSync(join(dir, ...f), '');
    }
    return dir;
  };

  it('finds none on a laptop with none', () => {
    expect(shareServices(home(), { env: {}, platform })).toEqual([]);
    expect(shareServices(home(), windows({ OneDrive: 'C:\\Users\\sam\\OneDrive' }))).toEqual([]);
  });

  it('finds Dropbox, then Google Drive, by their own files', () => {
    const files =
      platform === 'win32'
        ? [
            ['AppData', 'Local', 'Google', 'DriveFS', 'x'],
            ['AppData', 'Local', 'Dropbox', 'info.json'],
          ]
        : [
            ['Library', 'CloudStorage', 'GoogleDrive-sam@example.com', 'x'],
            ['.dropbox', 'info.json'],
          ];
    expect(shareServices(home(...files), { env: {}, platform })).toEqual([
      'dropbox',
      'googleDrive',
    ]);
  });

  it('finds OneDrive when an account is signed in', () => {
    const folder = 'C:\\Users\\sam\\OneDrive';
    expect(shareServices(home(), windows({ OneDriveConsumer: folder }))).toEqual(['onedrive']);
    expect(shareServices(home(), windows({}, [folder]))).toEqual(['onedrive']);
  });
});

describe('finding OneDrive', () => {
  it('reads its folders from the environment and the registry, once each', () => {
    const e = windows(
      {
        OneDrive: 'C:\\Users\\sam\\OneDrive',
        OneDriveConsumer: 'C:\\Users\\sam\\OneDrive',
        OneDriveCommercial: 'C:\\Users\\sam\\OneDrive - Example Club',
        PATH: 'C:\\Windows',
      },
      ['D:\\OneDrive'],
    );
    expect(oneDriveFolders(e)).toEqual([
      'C:\\Users\\sam\\OneDrive',
      'C:\\Users\\sam\\OneDrive - Example Club',
      'D:\\OneDrive',
    ]);
  });

  it('ignores empty and relative values', () => {
    expect(oneDriveFolders(windows({ OneDrive: '', OneDriveConsumer: 'OneDrive' }))).toEqual([]);
  });

  it("reads the registry's account folders", () => {
    const output = [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\OneDrive\\Accounts\\Personal',
      '    UserFolder    REG_SZ    C:\\Users\\sam\\OneDrive',
      '',
      'HKEY_CURRENT_USER\\Software\\Microsoft\\OneDrive\\Accounts\\Business1',
      '    UserFolder    REG_EXPAND_SZ    C:\\Users\\sam\\OneDrive - Example Club  ',
      '',
      'End of search: 2 match(es) found.',
    ].join('\r\n');
    expect(parseOneDriveRegistry(output)).toEqual([
      'C:\\Users\\sam\\OneDrive',
      'C:\\Users\\sam\\OneDrive - Example Club',
    ]);
    expect(parseOneDriveRegistry('ERROR: The system was unable to find the specified key')).toEqual(
      [],
    );
  });

  it('reads odd registry lines quickly, however many spaces they have', () => {
    const spaces = ' '.repeat(50_000);
    const started = performance.now();
    expect(parseOneDriveRegistry(`userfolder reg_sz ${spaces}x`)).toEqual(['x']);
    expect(parseOneDriveRegistry(`userfolder reg_sz a${spaces}`)).toEqual(['a']);
    expect(parseOneDriveRegistry(`UserFolder${spaces}REG_SZ${spaces}`)).toEqual([]);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});

describe('is a folder synced?', () => {
  it('compares Windows paths without case', () => {
    expect(
      isInside('c:\\users\\SAM\\onedrive\\Documents', 'C:\\Users\\sam\\OneDrive', 'win32'),
    ).toBe(true);
    expect(isInside('C:\\Users\\sam\\OneDriveBackup', 'C:\\Users\\sam\\OneDrive', 'win32')).toBe(
      false,
    );
    expect(isInside('/Users/sam/Docs', '/Users/sam/docs', 'darwin')).toBe(false);
  });

  it('knows personal OneDrive (consumer)', () => {
    const e = windows({ OneDriveConsumer: 'C:\\Users\\sam\\OneDrive' });
    expect(syncedBy('C:\\Users\\sam\\OneDrive\\Documents', e)).toBe('onedrive');
    expect(syncedBy('C:\\Users\\sam\\Documents', e)).toBeNull();
  });

  it('knows work or school OneDrive (commercial), even in a folder of another name', () => {
    const e = windows({ OneDriveCommercial: 'C:\\Users\\sam\\Club Files' });
    expect(syncedBy('C:\\Users\\sam\\Club Files\\Documents\\tScore', e)).toBe('onedrive');
  });

  it('knows OneDrive from the registry alone', () => {
    const e = windows({}, ['E:\\Cloud\\Sam']);
    expect(syncedBy('E:\\Cloud\\Sam\\Documents', e)).toBe('onedrive');
  });

  it('knows OneDrive, Dropbox, Google Drive and iCloud Drive by their folder names', () => {
    const e = windows();
    expect(syncedBy('C:\\Users\\sam\\OneDrive - Example Club\\Events', e)).toBe('onedrive');
    expect(syncedBy('C:\\Users\\sam\\Dropbox\\tScore', e)).toBe('dropbox');
    expect(syncedBy('C:\\Users\\sam\\Dropbox (Example Club)\\tScore', e)).toBe('dropbox');
    expect(syncedBy('G:\\My Drive\\tScore', e)).toBe('googleDrive');
    expect(syncedBy('C:\\Users\\sam\\iCloudDrive\\tScore', e)).toBe('icloud');
    expect(syncedBy('C:\\Users\\sam\\Documents\\My Drive\\tScore', e)).toBeNull();
    expect(syncedBy('C:\\Users\\sam\\Documents\\tScore', e)).toBeNull();
  });

  it('knows the Mac places', () => {
    const e = mac();
    expect(syncedBy('/Users/sam/Library/Mobile Documents/com~apple~CloudDocs/Documents', e)).toBe(
      'icloud',
    );
    expect(syncedBy('/Users/sam/Library/CloudStorage/OneDrive-Personal/Documents', e)).toBe(
      'onedrive',
    );
    expect(
      syncedBy('/Users/sam/Library/CloudStorage/GoogleDrive-sam@example.com/My Drive', e),
    ).toBe('googleDrive');
    expect(syncedBy('/Users/sam/Documents', e)).toBeNull();
  });

  it('follows links: a Mac Documents folder kept in iCloud Drive', () => {
    const e: SyncEnvironment = {
      ...mac(),
      realPath: (p) =>
        p === '/Users/sam/Documents'
          ? '/Users/sam/Library/Mobile Documents/com~apple~CloudDocs/Documents'
          : p,
    };
    expect(syncedBy('/Users/sam/Documents', e)).toBe('icloud');
    expect(eventPlaces('/Users/sam/Documents', '/Users/sam', e).eventsDir).toBe(
      '/Users/sam/tScore',
    );
  });

  it("knows a Dropbox folder by its marker file, whatever it's called", () => {
    const e: SyncEnvironment = {
      env: {},
      platform: 'darwin',
      isFile: (p) => p === '/Volumes/Data/Club Share/.dropbox',
    };
    expect(syncedBy('/Volumes/Data/Club Share/tScore/2027-02-06 ECT', e)).toBe('dropbox');
    expect(syncedBy('/Volumes/Data/Other', e)).toBeNull();
  });
});

describe('where events go', () => {
  it('stays in Documents when Documents is not synced', () => {
    const e = windows({ OneDrive: 'C:\\Users\\sam\\OneDrive' });
    expect(eventPlaces('C:\\Users\\sam\\Documents', 'C:\\Users\\sam', e)).toEqual({
      eventsDir: 'C:\\Users\\sam\\Documents\\tScore',
      oldEventsDir: null,
      backupsCopyDir: null,
      documentsSyncedBy: null,
    });
  });

  it('with Documents in personal OneDrive: the home folder, with backups copied to Documents', () => {
    const e = windows({ OneDrive: 'C:\\Users\\sam\\OneDrive' });
    expect(eventPlaces('C:\\Users\\sam\\OneDrive\\Documents', 'C:\\Users\\sam', e)).toEqual({
      eventsDir: 'C:\\Users\\sam\\tScore',
      oldEventsDir: 'C:\\Users\\sam\\OneDrive\\Documents\\tScore',
      backupsCopyDir: 'C:\\Users\\sam\\OneDrive\\Documents\\tScore backups',
      documentsSyncedBy: 'onedrive',
    });
  });

  it('with Documents in work or school OneDrive: the same', () => {
    const e = windows({ OneDriveCommercial: 'C:\\Users\\sam\\OneDrive - Example Club' });
    const places = eventPlaces(
      'C:\\Users\\sam\\OneDrive - Example Club\\Documents',
      'C:\\Users\\sam',
      e,
    );
    expect(places.eventsDir).toBe('C:\\Users\\sam\\tScore');
    expect(places.documentsSyncedBy).toBe('onedrive');
  });

  it('with Documents in iCloud Drive on a Mac: the home folder', () => {
    const places = eventPlaces(
      '/Users/sam/Library/Mobile Documents/com~apple~CloudDocs/Documents',
      '/Users/sam',
      mac(),
    );
    expect(places.eventsDir).toBe('/Users/sam/tScore');
    expect(places.documentsSyncedBy).toBe('icloud');
  });

  it('stays in Documents if the home folder is synced too (nowhere better to go)', () => {
    const e = windows({ OneDrive: 'C:\\Users\\sam' });
    const places = eventPlaces('C:\\Users\\sam\\Documents', 'C:\\Users\\sam', e);
    expect(places.eventsDir).toBe('C:\\Users\\sam\\Documents\\tScore');
    expect(places.oldEventsDir).toBeNull();
  });
});
