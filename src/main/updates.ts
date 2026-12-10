import { app, AppUpdate, BrowserWindow, MenuItem } from '@mobrowser/api';

// Set at build time from app.updateServerUrl in mobrowser.conf.json (vite.config.ts).
// Empty for builds made outside Drover releases: those make no update checks and show no update controls.
declare const __UPDATE_SERVER_URL__: string;
const UPDATE_SERVER_URL = typeof __UPDATE_SERVER_URL__ === 'string' ? __UPDATE_SERVER_URL__ : '';

export const updatesEnabled = UPDATE_SERVER_URL !== '';

// One update flow at a time, so a second check cannot open a second set of dialogs.
let busy = false;

/** Checks once, quietly: shows a dialog only when an update is available. */
export function checkForUpdatesAtStartup(win: BrowserWindow) {
  if (!updatesEnabled) return;
  void runUpdateFlow(win, false).catch((error) => console.error('Update check failed:', error));
}

/** The "Check for Updates…" menu item, or undefined in builds without an update server. */
export function checkForUpdatesMenuItem(win: BrowserWindow): MenuItem | undefined {
  if (!updatesEnabled) return undefined;
  return new MenuItem({
    id: 'checkForUpdates',
    label: 'Check for Updates…',
    action: () => {
      win.show();
      void runUpdateFlow(win, true).catch((error) => console.error('Update check failed:', error));
    },
  });
}

/**
 * Checks the update server. `interactive` is true when the user asked: then the
 * up-to-date and failed-check outcomes are reported too.
 */
async function runUpdateFlow(win: BrowserWindow, interactive: boolean) {
  if (busy) return;
  busy = true;
  try {
    let result: AppUpdate | undefined | string | null;
    try {
      result = await app.checkForUpdate(UPDATE_SERVER_URL);
    } catch (error) {
      result = error instanceof Error ? error.message : String(error);
    }
    if (!result) {
      if (interactive) {
        await showInfo(win, 'You’re up to date', `xNotepad ${app.version} is the latest version.`);
      }
      return;
    }
    if (typeof result === 'string') {
      // The message can carry server details, so it goes to the log only.
      console.error('Update check failed:', result);
      if (interactive) {
        await showInfo(win, 'Couldn’t check for updates', 'Check your internet connection and try again.');
      }
      return;
    }
    await offerUpdate(win, result);
  } finally {
    busy = false;
  }
}

async function offerUpdate(win: BrowserWindow, update: AppUpdate) {
  const choice = await app.showMessageDialog({
    parentWindow: win,
    title: 'Update available',
    message: `xNotepad ${update.version} is available.`,
    informativeText: `You have version ${app.version}.`,
    buttons: [
      { label: 'Later', type: 'secondary' },
      { label: 'Download', type: 'primary' },
    ],
  });
  if (choice.button.type !== 'primary') {
    update.dismiss();
    return;
  }

  const downloaded = await update.download();
  if (!downloaded.success) {
    console.error('Update download failed:', downloaded.error);
    await showInfo(win, 'Couldn’t download the update', 'Try again later.');
    return;
  }

  const restart = await app.showMessageDialog({
    parentWindow: win,
    title: 'Update ready',
    message: `Restart xNotepad to install version ${update.version}.`,
    buttons: [
      { label: 'Later', type: 'secondary' },
      { label: 'Restart', type: 'primary' },
    ],
  });
  if (restart.button.type === 'primary') {
    app.restart();
  }
}

async function showInfo(win: BrowserWindow, title: string, message: string) {
  await app.showMessageDialog({
    parentWindow: win,
    title,
    message,
    buttons: [{ label: 'OK', type: 'primary' }],
  });
}
