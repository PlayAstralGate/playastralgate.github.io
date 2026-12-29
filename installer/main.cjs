const { app, BrowserWindow, protocol, Menu, dialog } = require('electron');
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.vrm': 'application/octet-stream' };
// The Microsoft Store version keeps its own save folder. Windows hides new files of a Store app from other programs, so sharing one folder with the website version could damage that save. An existing save is copied in once.
if (process.windowsStore) {
  const own = path.join(app.getPath('appData'), 'Astral Gate Store'), old = path.join(app.getPath('appData'), 'Astral Gate', 'Local Storage'), to = path.join(own, 'Local Storage');
  if (!fs.existsSync(to) && fs.existsSync(old)) try {
    fs.rmSync(to + '.part', { recursive: true, force: true }); fs.cpSync(old, to + '.part', { recursive: true, filter: f => path.basename(f) !== 'LOCK' }); fs.renameSync(to + '.part', to);
  } catch { dialog.showErrorBox('Astral Gate', 'Your save could not be copied from the other Astral Gate. Close it if it is open, then start this one again.'); app.exit(1); }
  app.setPath('userData', own);
}
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
let win; app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('game', async req => { const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))); if (!p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); try { return new Response(await fs.promises.readFile(p), { headers: { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); } });
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#07030f', title: 'Astral Gate', icon: path.join(ROOT, 'public/ui/icon.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadURL('game://app/index.html');
});
app.on('window-all-closed', () => app.quit());
