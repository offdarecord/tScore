import { describe, expect, it } from 'vitest';
import { importsOf, section, shippedPackages } from './licence-file.mjs';

describe('the licence file', () => {
  it('finds the packages a source file imports', () => {
    const source = `import { a } from '@mantine/core';
      import '@mantine/core/styles.css';
      import { b } from './b.js';
      import { join } from 'node:path';
      const c = await import('react-dom/client');`;
    expect([...importsOf(source)]).toEqual(['@mantine/core', 'react-dom']);
  });

  const lock = {
    packages: {
      '': { devDependencies: { eslint: '1' } },
      'apps/desktop': {
        dependencies: { updater: '1' },
        devDependencies: { react: '1', vite: '1', electron: '1', '@tscore/core': '*' },
      },
      'packages/core': { dependencies: { ajv: '1' } },
      'node_modules/@tscore/core': { link: true, resolved: 'packages/core' },
      'node_modules/eslint': {},
      'node_modules/vite': {},
      'node_modules/electron': {},
      'node_modules/react': { dependencies: { scheduler: '1' } },
      'node_modules/scheduler': {},
      'node_modules/semver': {},
      'node_modules/updater': { dependencies: { semver: '1' } },
      'node_modules/updater/node_modules/semver': {},
      'packages/core/node_modules/ajv': { dependencies: { semver: '1' } },
    },
  };

  it('lists what ships, and nothing only the build uses', () => {
    const imported = new Set(['react', 'electron', '@tscore/core']);
    expect(shippedPackages(lock, imported)).toEqual([
      'node_modules/react',
      'node_modules/scheduler',
      'node_modules/semver',
      'node_modules/updater',
      'node_modules/updater/node_modules/semver',
      'packages/core/node_modules/ajv',
    ]);
  });

  it('stops the build when a library is missing from the lockfile', () => {
    const broken = { packages: { 'packages/core': { dependencies: { gone: '1' } } } };
    expect(() => shippedPackages(broken, new Set())).toThrow('gone');
  });

  it('names the author when a library has no licence text', () => {
    const pkg = { name: 'x', version: '1.0.0', license: 'MIT', author: { name: 'Sam' } };
    expect(section(pkg, [])).toBe('x 1.0.0\nLicence: MIT\nBy: Sam');
    expect(section(pkg, ['MIT text\r\n'])).toBe('x 1.0.0\nLicence: MIT\n\nMIT text');
  });
});
