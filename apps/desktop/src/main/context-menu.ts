import type { ContextMenuParams, MenuItemConstructorOptions } from 'electron';

/**
 * The right-click menu (Electron shows none of its own). In a box with a misspelt word it offers
 * the spellchecker's suggestions and "Add to dictionary" first; in any box it has Cut, Copy,
 * Paste and Select all; on selected text elsewhere, Copy. The spellchecker itself is Windows'
 * own (or macOS's), so its language is the laptop's.
 */

/** The menu's words, in the screens' language. */
export type MenuWords = (key: string) => string;

/** What the menu does to the window it was opened in. */
export interface MenuActions {
  replaceMisspelling: (word: string) => void;
  addToDictionary: (word: string) => void;
}

/** At most this many suggestions, so the menu stays short. */
const MOST_SUGGESTIONS = 5;

type Params = Pick<
  ContextMenuParams,
  'isEditable' | 'misspelledWord' | 'dictionarySuggestions' | 'selectionText' | 'editFlags'
>;

/** The menu for a right-click, or an empty list when there's nothing to offer. */
export function contextMenuTemplate(
  params: Params,
  t: MenuWords,
  actions: MenuActions,
): MenuItemConstructorOptions[] {
  const items: MenuItemConstructorOptions[] = [];
  const word = params.misspelledWord;
  if (params.isEditable && word) {
    const suggestions = params.dictionarySuggestions.slice(0, MOST_SUGGESTIONS);
    if (suggestions.length === 0) {
      items.push({ label: t('contextMenu.noSuggestions'), enabled: false });
    }
    for (const suggestion of suggestions) {
      items.push({ label: suggestion, click: () => actions.replaceMisspelling(suggestion) });
    }
    items.push(
      { type: 'separator' },
      { label: t('contextMenu.addToDictionary'), click: () => actions.addToDictionary(word) },
      { type: 'separator' },
    );
  }
  const flags = params.editFlags;
  if (params.isEditable) {
    items.push(
      { role: 'cut', label: t('contextMenu.cut'), enabled: flags.canCut },
      { role: 'copy', label: t('contextMenu.copy'), enabled: flags.canCopy },
      { role: 'paste', label: t('contextMenu.paste'), enabled: flags.canPaste },
      { type: 'separator' },
      { role: 'selectAll', label: t('contextMenu.selectAll'), enabled: flags.canSelectAll },
    );
  } else if (params.selectionText.trim() !== '') {
    items.push({ role: 'copy', label: t('contextMenu.copy'), enabled: flags.canCopy });
  }
  return items;
}
