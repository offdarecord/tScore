import { describe, expect, it } from 'vitest';
import { compare, duplicateKeys, markers, untranslatedPages } from './check-translations.mjs';

const en = {
  a: { open: 'Open {{name}}', save: '<strong>Save</strong> now', n_one: '{{count}} card' },
  b: 'Plain',
};
en.a.n_other = '{{count}} cards';

describe('checking a translation against English (#310)', () => {
  it('passes a matching translation and lists what is missing', () => {
    const r = compare(en, { a: { open: 'Abrir {{name}}', save: '<strong>Guardar</strong> ya' } });
    expect(r.problems).toEqual([]);
    expect(r.missing).toEqual(['a.n_one', 'a.n_other', 'b']);
  });

  it('fails a key English does not have, a changed placeholder or tag, and an empty message', () => {
    const r = compare(en, {
      a: { open: 'Abrir {{nombre}}', save: 'Guardar ya', gone: 'x' },
      b: ' ',
    });
    expect(r.problems).toEqual([
      'a.open: placeholders or tags differ: English has [{{name}}], this has [{{nombre}}]',
      'a.save: placeholders or tags differ: English has [</strong> <strong>], this has []',
      'a.gone: not in English (renamed or removed?)',
      'b: empty',
    ]);
  });

  it('allows plural forms English does not need, checked against its "other"', () => {
    const r = compare(en, {
      a: { n_one: 'una tarjeta', n_many: '{{count}} de tarjetas', n_other: '{{count}} tarjetas' },
    });
    expect(r.problems).toEqual([]);
    const tags = { q_one: '1 rider entered <b>{{raw}}</b>', q_other: '{{count}} riders' };
    expect(compare(tags, { q_one: '{{count}} pilote a mis <b>{{raw}}</b>' }).problems).toEqual([]);
  });

  it('finds keys written twice', () => {
    expect(duplicateKeys('{"a":{"x":"1","x":"2"},"b":"3","a":{}}')).toEqual(['a.x', 'a']);
    expect(duplicateKeys('{"a":"say \\"hi\\"","b":{"a":"1"}}')).toEqual([]);
  });

  it('reads placeholders with spaces and self-closing tags alike', () => {
    expect(markers('Boxes <mark/> and {{ count }}')).toEqual(['<mark/>', '{{count}}']);
  });
});

describe('guide pages not translated yet', () => {
  it('lists each English page a language has no copy of', () => {
    expect(untranslatedPages(['README.md', 'errors.md', 'glossary.md'], ['README.md'])).toEqual([
      'errors',
      'glossary',
    ]);
  });
});
