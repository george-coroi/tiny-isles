// Tiny Isles as an app of its own: one window showing the same game files as the browser version. Nothing goes on the internet.
const { app, BrowserWindow, Menu, protocol, session } = require('electron'),
  fs = require('node:fs/promises'),
  path = require('node:path');
const game = path.join(__dirname, 'game'),
  HIDDEN = process.argv.includes('--hidden'); // --hidden: for tests
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
protocol.registerSchemesAsPrivileged([
  { scheme: 'isles', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('force_high_performance_gpu');
let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.on('web-contents-created', (_e, wc) => {
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', (e, url) => {
      if (!url.startsWith('isles://game/')) e.preventDefault();
    });
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('isles', async (q) => {
      const u = new URL(q.url),
        f = path.join(game, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
      if (u.host !== 'game' || path.relative(game, f).startsWith('..')) return new Response('', { status: 403 });
      try {
        return new Response(await fs.readFile(f), {
          headers: {
            'content-type': TYPES[path.extname(f)] || 'application/octet-stream',
            'content-security-policy': "default-src 'self' 'unsafe-inline' data: blob:",
          },
        });
      } catch {
        return new Response('', { status: 404 });
      }
    });
    win = new BrowserWindow({
      width: 1366,
      height: 800,
      minWidth: 720,
      minHeight: 480,
      title: 'Tiny Isles',
      icon: path.join(__dirname, 'icon.ico'),
      backgroundColor: '#0b1a24',
      show: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: !HIDDEN },
    });
    win.webContents.on('before-input-event', (e, k) => {
      if (k.type === 'keyDown' && k.key === 'F11') {
        win.setFullScreen(!win.isFullScreen());
        e.preventDefault();
      }
    });
    if (!HIDDEN) {
      win.maximize();
      win.show();
    }
    win.loadURL('isles://game/');
  });
  app.on('before-quit', () => session.defaultSession.flushStorageData()); // make sure the save is on the disk
  app.on('window-all-closed', () => app.quit());
}
