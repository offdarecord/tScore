import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advisories, judge } from './audit.mjs';
import { assess } from './electron-support.mjs';
import { judge as judgeLicences, satisfies } from './licences.mjs';

const rel = (version, date = '2026-01-01') => ({ version, date });
const feed = [
  rel('47.0.0-nightly.20261124'),
  rel('46.0.0-beta.3'),
  rel('45.5.0'),
  rel('45.4.1'),
  rel('45.0.0', '2026-10-20'),
  rel('44.11.6'),
  rel('43.8.13'),
  rel('42.11.18'),
];

describe('electron support', () => {
  it('is quiet on the newest major and patch', () => {
    const r = assess('45.5.0', feed);
    expect(r).toMatchObject({ latestMajor: 45, oldestSupported: 43, supported: true });
    expect(r.findings).toEqual([]);
  });

  it('ignores betas and nightlies', () => {
    expect(assess('45.5.0', feed).latestMajor).toBe(45);
  });

  it('nudges about a newer patch of the same major', () => {
    const r = assess('45.4.1', feed);
    expect(r.findings.map((f) => f.kind)).toEqual(['patch']);
    expect(r.findings[0].text).toContain('45.5.0');
  });

  it('warns ahead of time on the oldest supported major, with a date', () => {
    const r = assess('43.8.13', feed);
    expect(r.supported).toBe(true);
    expect(r.findings.map((f) => f.kind)).toEqual(['last-supported', 'new-major']);
    expect(r.findings[0].text).toContain('2026-12-15'); // 45.0.0 + 8 weeks
  });

  it('fails once the major is out of support', () => {
    const r = assess('42.11.18', feed);
    expect(r.supported).toBe(false);
    expect(r.findings[0]).toMatchObject({ kind: 'unsupported', urgent: true });
  });
});

describe('npm audit', () => {
  const audit = {
    vulnerabilities: {
      minimatch: {
        severity: 'moderate',
        via: [
          { url: 'https://github.com/advisories/GHSA-aaaa', severity: 'moderate', title: 'ReDoS' },
        ],
      },
      'app-builder-lib': { severity: 'moderate', via: ['minimatch'] },
      lodash: {
        severity: 'high',
        via: [
          { url: 'https://github.com/advisories/GHSA-bbbb', severity: 'high', title: 'Pollution' },
        ],
      },
    },
  };
  const found = advisories(audit);

  it('lists each advisory once, at its source', () => {
    expect(found.map((a) => `${a.id} ${a.name}`)).toEqual([
      'GHSA-aaaa minimatch',
      'GHSA-bbbb lodash',
    ]);
  });

  it('fails on high, reports moderate', () => {
    const r = judge(found, [], '2026-11-25');
    expect(r.failing.map((a) => a.id)).toEqual(['GHSA-bbbb']);
    expect(r.notes.map((a) => a.id)).toEqual(['GHSA-aaaa']);
  });

  it('passes a high one with a current exception, and fails once it expires', () => {
    const ex = [{ id: 'GHSA-bbbb', reason: 'build tool only', until: '2026-12-31' }];
    expect(judge(found, ex, '2026-11-25')).toMatchObject({ failing: [], expired: [] });
    const later = judge(found, ex, '2027-01-01');
    expect(later.failing.map((a) => a.id)).toEqual(['GHSA-bbbb']);
    expect(later.expired).toHaveLength(1);
  });
});

describe('licences', () => {
  const allowed = new Set(['MIT', 'ISC', 'Apache-2.0', 'CC0-1.0']);

  it('reads SPDX expressions', () => {
    expect(satisfies('MIT', allowed)).toBe(true);
    expect(satisfies('GPL-3.0-only', allowed)).toBe(false);
    expect(satisfies('(MIT OR CC0-1.0)', allowed)).toBe(true);
    expect(satisfies('WTFPL OR ISC', allowed)).toBe(true);
    expect(satisfies('GPL-2.0-only OR MIT', allowed)).toBe(true);
    expect(satisfies('MIT AND GPL-3.0-only', allowed)).toBe(false);
    expect(satisfies('(MIT AND ISC) OR GPL-3.0-only', allowed)).toBe(true);
    expect(satisfies('MIT OR GPL-3.0-only AND LGPL-3.0-only', allowed)).toBe(true);
    expect(satisfies('GPL-3.0-only OR MIT AND LGPL-3.0-only', allowed)).toBe(false);
    expect(satisfies('Apache-2.0 WITH LLVM-exception', allowed)).toBe(true);
  });

  it('fails anything that names no licence it can check', () => {
    for (const l of [undefined, '', 'UNLICENSED', 'SEE LICENSE IN LICENSE.md', 'MIT OR', '(MIT'])
      expect(satisfies(l, allowed)).toBe(false);
  });

  const lock = {
    packages: {
      '': { license: 'Apache-2.0' },
      'packages/core': { license: 'Apache-2.0' },
      'node_modules/@tscore/core': { link: true },
      'node_modules/react': { version: '19.0.0', license: 'MIT' },
      'node_modules/axe-core': { version: '4.14.1', license: 'MPL-2.0' },
      'node_modules/lightningcss-win32-x64-msvc': { version: '1.33.0', license: 'MPL-2.0' },
      'node_modules/a/node_modules/@x/gpl-thing': { version: '1.0.0', license: 'GPL-3.0-only' },
      'node_modules/old': { version: '0.1.0', license: { type: 'ISC' } },
      'node_modules/mystery': { version: '2.0.0' },
    },
  };
  const policy = {
    allowed: [...allowed],
    exceptions: [
      { package: 'axe-core', licence: 'MPL-2.0', reason: 'tests only' },
      { package: 'lightningcss-*', licence: 'MPL-2.0', reason: 'build only' },
      { package: 'gone', licence: 'MPL-2.0', reason: 'removed since' },
    ],
  };

  it('fails a licence that is neither allowed nor excepted, and one that is missing', () => {
    const r = judgeLicences(lock, policy);
    expect(r.checked).toBe(6);
    expect(r.failing).toEqual([
      { name: '@x/gpl-thing', version: '1.0.0', licence: 'GPL-3.0-only' },
      { name: 'mystery', version: '2.0.0', licence: '(none recorded)' },
    ]);
    expect(r.excepted.map((e) => e.name)).toEqual(['axe-core', 'lightningcss-win32-x64-msvc']);
    expect(r.unused.map((e) => e.package)).toEqual(['gone']);
  });

  it('stops excepting a package once its licence changes', () => {
    const changed = {
      packages: { 'node_modules/axe-core': { version: '5.0.0', license: 'GPL-3.0-only' } },
    };
    expect(judgeLicences(changed, policy).failing.map((p) => p.name)).toEqual(['axe-core']);
  });
});

describe('every library', () => {
  it('comes from npm or SheetJS, with a code to check it by', () => {
    const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
    const fetched = Object.entries(lock.packages).filter(([, p]) => p.resolved && !p.link);
    expect(fetched.length).toBeGreaterThan(100);
    for (const [name, { resolved, integrity }] of fetched) {
      expect(resolved, name).toMatch(
        /^https:\/\/(?:registry\.npmjs\.org\/|cdn\.sheetjs\.com\/xlsx-)/,
      );
      expect(integrity, name).toMatch(/^sha512-/);
    }
  });
});
