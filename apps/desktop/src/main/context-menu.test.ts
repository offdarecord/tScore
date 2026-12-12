import { describe, expect, it, vi } from 'vitest';
import { contextMenuTemplate } from './context-menu';

const t = (key: string) => key;
const ALL = { canCut: true, canCopy: true, canPaste: true, canSelectAll: true };
const params = (over: Partial<Parameters<typeof contextMenuTemplate>[0]> = {}) => ({
  isEditable: true,
  misspelledWord: '',
  dictionarySuggestions: [],
  selectionText: '',
  editFlags: { ...ALL, canUndo: false, canRedo: false, canDelete: true, canEditRichly: false },
  ...over,
});
const actions = () => ({ replaceMisspelling: vi.fn(), addToDictionary: vi.fn() });
const labels = (items: ReturnType<typeof contextMenuTemplate>) =>
  items.map((item) => item.label ?? `--${item.type ?? ''}`);

describe('the right-click menu', () => {
  it('offers suggestions and Add to dictionary for a misspelt word', () => {
    const act = actions();
    const items = contextMenuTemplate(
      params({ misspelledWord: 'scrutner', dictionarySuggestions: ['scrutineer', 'scrutiny'] }),
      t,
      act,
    );
    expect(labels(items)).toEqual([
      'scrutineer',
      'scrutiny',
      '--separator',
      'contextMenu.addToDictionary',
      '--separator',
      'contextMenu.cut',
      'contextMenu.copy',
      'contextMenu.paste',
      '--separator',
      'contextMenu.selectAll',
    ]);
    items[0]?.click?.({} as never, undefined, {} as never);
    expect(act.replaceMisspelling).toHaveBeenCalledWith('scrutineer');
    items[3]?.click?.({} as never, undefined, {} as never);
    expect(act.addToDictionary).toHaveBeenCalledWith('scrutner');
  });

  it('says so when the spellchecker has no suggestions', () => {
    const items = contextMenuTemplate(params({ misspelledWord: 'zzqx' }), t, actions());
    expect(items[0]).toMatchObject({ label: 'contextMenu.noSuggestions', enabled: false });
  });

  it('shows at most five suggestions', () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const items = contextMenuTemplate(
      params({ misspelledWord: 'x', dictionarySuggestions: many }),
      t,
      actions(),
    );
    expect(labels(items).slice(0, 6)).toEqual(['a', 'b', 'c', 'd', 'e', '--separator']);
  });

  it('greys out what the box cannot do', () => {
    const items = contextMenuTemplate(
      params({ editFlags: { ...params().editFlags, canCut: false, canCopy: false } }),
      t,
      actions(),
    );
    expect(items.find((i) => i.role === 'cut')?.enabled).toBe(false);
    expect(items.find((i) => i.role === 'paste')?.enabled).toBe(true);
  });

  it('offers only Copy on selected text outside a box, and nothing on bare page', () => {
    expect(
      labels(
        contextMenuTemplate(params({ isEditable: false, selectionText: 'Rider 12' }), t, actions()),
      ),
    ).toEqual(['contextMenu.copy']);
    expect(contextMenuTemplate(params({ isEditable: false }), t, actions())).toEqual([]);
  });
});
