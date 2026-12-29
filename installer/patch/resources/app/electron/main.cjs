const { app, BrowserWindow, protocol, Menu, dialog, ipcMain, net } = require('electron');
const path = require('path'), fs = require('fs'), http = require('http');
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
// A second copy of the save, next to the browser's own storage. It is written to the side first, so a power cut never leaves half a file.
const COPY = () => path.join(app.getPath('userData'), 'save.agv');
ipcMain.on('save:load', e => { try { e.returnValue = fs.readFileSync(COPY(), 'utf8'); } catch { e.returnValue = null; } });
ipcMain.on('save:put', (e, s) => { if (typeof s === 'string' && s.startsWith('AG2.') && s.length < 4e6) try { fs.writeFileSync(COPY() + '.part', s); fs.renameSync(COPY() + '.part', COPY()); } catch { } });
// The real date: the time on the answer of the game's own website. Only an empty page request is sent. 0 = no answer, and the game goes by the PC's clock.
const SITE = 'playastralgate.github.io', read = (d, t0) => { const t = Date.parse(d || ''); return t > Date.UTC(2026, 11, 28) ? Math.round(t + 500 + (performance.now() - t0) / 2) : 0; };
ipcMain.handle('time', async () => {
  const t0 = performance.now();
  try { return read((await net.fetch(`https://${SITE}/?t=${Math.random().toString(36).slice(2)}`, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(6000) })).headers.get('date'), t0); } catch (e) { if (!String(e).includes('CERT_DATE')) return 0; }
  // a clock that is far off makes every secure page look out of date, so that one case is asked for without the lock
  return new Promise(done => http.request({ host: SITE, method: 'HEAD', path: '/', timeout: 6000 }, r => { r.resume(); done(read(r.headers.date, t0)); }).on('timeout', function () { this.destroy(); }).on('error', () => done(0)).end());
});
let win; app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('game', async req => { const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))); if (!p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); try { return new Response(await fs.promises.readFile(p), { headers: { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); } });
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#07030f', title: 'Astral Gate', icon: path.join(ROOT, 'public/ui/icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadURL('game://app/index.html');
});
app.on('window-all-closed', () => app.quit());
