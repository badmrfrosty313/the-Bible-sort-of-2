// Desktop wrapper. Run with: npm run build && npx electron electron/main.cjs
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

function create() {
  const win = new BrowserWindow({
    width: 1440, height: 810, minWidth: 480, minHeight: 270,
    backgroundColor: '#0b0710',
    autoHideMenuBar: true,
    title: 'The Bible... Sort Of',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true },
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.key === 'F11' && input.type === 'keyDown') win.setFullScreen(!win.isFullScreen());
  });
}
ipcMain.on('quit', () => app.quit());
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
