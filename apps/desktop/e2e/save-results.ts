import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { expect } from '@playwright/test';
import type { Launched } from './app';

/** Files in a folder, with subfolders as `Sub/name`, sorted; tScore's own note left out. */
export function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.name.startsWith('.'))
    .map((f) => relative(folder, join(f.parentPath, f.name)).split(sep).join('/'))
    .sort();
}

/**
 * Save results… (#551) into `folder`, picked with Change…. With `only`, Choose what to save
 * ticks just those items (checkbox labels) first; otherwise whatever is ticked is saved.
 * Returns the files the folder then holds.
 */
export async function saveResultsTo(
  run: Launched,
  folder: string,
  only?: readonly (string | RegExp)[],
  timeout?: number,
): Promise<string[]> {
  const { window } = run;
  const dialog = window.getByRole('dialog', { name: 'Save results' });
  if (!(await dialog.isVisible())) {
    await window.getByRole('button', { name: /^Save results…/ }).click();
  }
  await run.app.evaluate(({ dialog: d }, picked) => {
    d.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof d.showOpenDialog;
  }, folder);
  await dialog.getByRole('button', { name: 'Change…' }).click();
  await expect(dialog).toContainText(folder);
  if (only) {
    const choose = dialog.getByRole('button', { name: 'Choose what to save' });
    if (await choose.isVisible()) await choose.click();
    for (const box of await dialog.getByRole('checkbox').all()) await box.uncheck();
    for (const name of only) await dialog.getByRole('checkbox', { name }).check();
  }
  await dialog.getByRole('button', { name: /^Save (all|chosen)/ }).click();
  // Saving every PDF, page and picture takes a while on a slow macOS runner.
  // The button that saved is now the one that opens the folder, and has the focus (Enter).
  const open = dialog.getByRole('button', { name: /^Open folder/ });
  await expect(open).toBeFocused({ timeout: timeout ?? 60_000 });
  await expect(dialog.getByRole('status').filter({ hasText: /^Saved/ })).toContainText(folder);
  await window.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(window.getByRole('status').filter({ hasText: /Saved \d+ files? to/ })).toContainText(
    folder,
  );
  return filesIn(folder);
}
