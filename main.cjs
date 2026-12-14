const path = require('node:path');
const { app, BrowserWindow, session } = require('electron');
const { bindSmartSpectraIpc } = require('@smartspectra/node-sdk/main');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 780,
    backgroundColor: '#14121a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: require.resolve('@smartspectra/node-sdk/preload'),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false, // keep the game loop running when the window isn't focused
    },
  });
  bindSmartSpectraIpc(win);
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  // Allow the camera for our own page only; no microphone, no other permissions.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const videoOnly = (details.mediaTypes ?? []).every((t) => t === 'video');
    callback(permission === 'media' && videoOnly && details.requestingUrl.startsWith('file://'));
  });
  createWindow();
});

app.on('window-all-closed', () => app.quit());
