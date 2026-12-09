import { afterEach, describe, expect, it } from 'vitest';
import { formatDate } from './format';
import { switchLanguage } from './i18n';

describe('a date on screen', () => {
  afterEach(async () => {
    await switchLanguage('en');
  });

  it('is Australian English in English', () => {
    expect(formatDate('2027-02-06')).toBe('Sat 6 Feb 2027');
  });

  it('follows the Language choice (#310)', async () => {
    await switchLanguage('de');
    expect(formatDate('2027-02-06')).toMatch(/Feb/);
    expect(formatDate('2027-02-06')).not.toBe('Sat 6 Feb 2027');
    await switchLanguage('fr');
    expect(formatDate('2027-02-06')).toMatch(/févr/);
  });

  it('keeps a date it cannot read as it is', () => {
    expect(formatDate('someday')).toBe('someday');
  });
});
