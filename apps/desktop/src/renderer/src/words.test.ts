import { describe, expect, it } from 'vitest';
import i18next, { switchLanguage } from './i18n';
import { screenError } from './screenError';
import { errorWords } from './words';

// A message on screen follows the Language choice, whatever it was made in (#310).

const inGerman = async (work: () => string) => {
  await switchLanguage('de');
  try {
    return work();
  } finally {
    await switchLanguage('en');
  }
};

describe('an error on screen', () => {
  it('is put into the language chosen now', async () => {
    const error = screenError('APP_SAVE_FAILED', 'errors.APP_SAVE_FAILED', { problem: 'EPERM' });
    expect(errorWords(error, i18next.t)).toBe("Couldn't save the file: EPERM");
    const german = await inGerman(() => errorWords(error, i18next.t));
    expect(german).toContain('EPERM');
    expect(german).not.toContain("Couldn't");
  });

  it('puts a message inside it into that language too', async () => {
    const error = screenError('APP_CARD_TYPE_INCOMPLETE', 'teach.incomplete', {
      what: { key: 'teach.missing.name' },
    });
    const german = await inGerman(() => errorWords(error, i18next.t));
    expect(german).toContain(await inGerman(() => i18next.t('teach.missing.name')));
  });

  it('falls back to the message it came with', () => {
    expect(errorWords({ code: 'TS-APP-001', message: 'As sent.' }, i18next.t)).toBe('As sent.');
    const unknown = { code: 'TS-APP-001', message: 'As sent.', words: { key: 'errors.NOPE' } };
    expect(errorWords(unknown, i18next.t)).toBe('As sent.');
  });
});
