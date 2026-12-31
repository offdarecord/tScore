/**
 * The laptop's own "open" and "save" windows, for every screen that asks for a file or a folder
 * (#606). They belong to the window that asked, so they can't get lost behind it.
 */
import { dialog, type BrowserWindow } from 'electron';

/** Ask for a file (or a folder, with `openDirectory`). Its path, or null if cancelled. */
export async function chooseFile(
  win: BrowserWindow | null,
  options: Electron.OpenDialogOptions,
): Promise<string | null> {
  const picked = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options);
  return picked.canceled ? null : (picked.filePaths[0] ?? null);
}

/** Ask where to save a file. Its path, or null if cancelled. */
export async function chooseSave(
  win: BrowserWindow | null,
  options: Electron.SaveDialogOptions,
): Promise<string | null> {
  const picked = win
    ? await dialog.showSaveDialog(win, options)
    : await dialog.showSaveDialog(options);
  return picked.canceled || !picked.filePath ? null : picked.filePath;
}
