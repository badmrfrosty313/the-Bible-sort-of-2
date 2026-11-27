// Desktop wrapper for The Bible... Sort Of.
// Serves the static build over a privileged app:// scheme so ES modules and
// localStorage (saves) behave exactly as on the web.
const { app, BrowserWindow, ipcMain, protocol, net, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const DIST = path.join(__dirname, '..', 'dist');

function create() {
  const win = new BrowserWindow({
    width: 1440, height: 810, minWidth: 480, minHeight: 270,
    backgroundColor: '#0b0710',
    autoHideMenuBar: true,
    title: 'The Bible... Sort Of',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.loadURL('app://game/index.html' + (process.env.TBSO_QUERY || ''));
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) win.setFullScreen(!win.isFullScreen());
  });
  if (process.env.TBSO_SMOKE) {
    // automated smoke test: report whether the game booted, then quit
    setTimeout(async () => {
      const r = await win.webContents.executeJavaScript('JSON.stringify({scene: window.__game && window.__game.scene(), errors: window.__game && window.__game.errors()})');
      console.log('SMOKE', r);
      if (process.env.TBSO_SHOT) { const img = await win.webContents.capturePage(); require('fs').writeFileSync(process.env.TBSO_SHOT, img.toPNG()); }
      app.quit();
    }, 6000);
  }
}
ipcMain.on('quit', () => app.quit());
ipcMain.on('fullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!w.isFullScreen()); });
app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(DIST, rel));
    if (!file.startsWith(DIST)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  create();
});
app.on('window-all-closed', () => app.quit());
