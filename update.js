'use strict';
/* Looks now and then for a newer version and exchanges the app when the button is pressed, never by itself. */
const { execFileSync } = require('node:child_process');
let tell = () => {},
  found = '',
  up = null;
function start(f, atOnce) {
  tell = f;
  up = require('electron-updater').autoUpdater;
  up.autoDownload = false;
  up.autoInstallOnAppQuit = false; // an exchange while someone opens it again would close it under their hands
  up.disableDifferentialDownload = true;
  up.on('update-available', i => ((found = i.version), tell({ v: found }), atOnce && now()));
  up.on('download-progress', p => tell({ v: found, pct: Math.min(99, Math.floor(p.percent)) }));
  up.on('error', () => found && tell({ v: found, err: true }));
  up.on('update-downloaded', i => {
    tell({ v: found, pct: 100 });
    try {
      // if the exchange is cut off (computer switched off), Windows finishes it at the next login; the installer removes the note
      execFileSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce', '/v', 'MocchanRepair', '/t', 'REG_SZ', '/d', `"${i.downloadedFile}" /S`, '/f'], { windowsHide: true });
    } catch (e) {}
    setTimeout(() => up.quitAndInstall(true, true), 1200);
  });
  const look = () => found || up.checkForUpdates().catch(() => {});
  setTimeout(look, atOnce ? 1000 : 10e3);
  setInterval(look, 3 * 3600e3);
}
let busy = false;
async function now() {
  if (!up || !found || busy) return;
  busy = true;
  tell({ v: found, pct: 0 });
  await up.downloadUpdate().catch(() => tell({ v: found, err: true }));
  busy = false;
}
module.exports = { start, now };
