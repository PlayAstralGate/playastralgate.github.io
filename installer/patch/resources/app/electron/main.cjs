const { app, BrowserWindow, protocol, Menu, dialog, ipcMain, net, shell, screen } = require('electron');
const path = require('path'), fs = require('fs'), http = require('http'), os = require('os'), { spawn } = require('child_process'); const U = require('./update.cjs');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.vrm': 'application/octet-stream' };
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
// The launcher comes first. It looks for a newer version, and while there is one the game does not open until it is installed. When nobody answers, the game opens: it can be played without internet.
let win, gate, found = null, busy = false; const TEMP = () => path.join(app.getPath('temp'), 'astral-gate-update'), MARK = () => path.join(app.getPath('userData'), 'updated.txt');
const jump = url => new Promise((done, no) => { const q = net.request({ url, redirect: 'manual' }), w = setTimeout(() => { q.abort(); no(new Error('time')); }, 6000), end = v => { clearTimeout(w); done(v); }; q.on('redirect', (c, m, to) => { end(to); q.abort(); }); q.on('response', r => { end(''); r.on('data', () => { }); }); q.on('error', e => { clearTimeout(w); no(e); }); q.end(); });
const ask = (name, f) => ipcMain.handle('gate:' + name, (e, ...a) => gate && e.sender === gate.webContents ? f(...a) : null);
ask('check', async () => {
  if (process.windowsStore) return found = { state: 'store', mine: app.getVersion(), date: 0 }; // the Microsoft Store updates its own copy
  found = await U.check({ fetch: (...a) => net.fetch(...a), jump, mine: app.getVersion() });
  let was = ''; try { was = fs.readFileSync(MARK(), 'utf8'); fs.rmSync(MARK()); } catch { } if (found.state !== 'update') fs.rm(TEMP(), { recursive: true, force: true }, () => { });
  return { ...found, updated: !!was && U.newer(app.getVersion(), was) };
});
ask('install', async () => {
  if (busy || found?.state !== 'update') return 'NET'; busy = true; const dir = path.dirname(app.getPath('exe')), tell = p => { if (gate && !gate.isDestroyed()) { gate.webContents.send('gate:progress', p); gate.setProgressBar(p.all ? p.got / p.all : 2); } };
  try {
    fs.mkdirSync(TEMP(), { recursive: true }); for (const d of [TEMP(), dir]) { const q = await fs.promises.statfs(d); if (q.bavail * q.bsize < 2e9) throw Object.assign(new Error('full'), { code: 'ENOSPC' }); }
    const file = await U.download({ fetch: (...a) => net.fetch(...a), up: found, dir: TEMP(), tell }); tell({ done: true, all: 1, got: 1 }); await new Promise(r => setTimeout(r, 900));
    await new Promise((ok, no) => { const c = spawn(file, U.setupArgs(dir), { detached: true, stdio: 'ignore', cwd: os.tmpdir() }); c.once('error', no); c.once('spawn', () => { c.unref(); ok(); }); });
    try { fs.writeFileSync(MARK(), app.getVersion()); } catch { } app.quit(); return '';
  } catch (e) { console.log('update: ' + e.message); gate?.setProgressBar(-1); return e.code || 'NET'; } finally { busy = false; }
});
ask('play', () => { if (!found || found.state === 'update' || win) return false; return new Promise(ok => open(ok)); });
ask('close', () => app.quit()); ask('minimize', () => gate.minimize()); ask('website', () => shell.openExternal(`https://${SITE}/`)); ask('shown', () => { if (!win) gate.show(); });
app.on('second-instance', () => { const w = win || gate; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
const shut = w => { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); }, prefs = preload => ({ preload: path.join(__dirname, preload), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false }), ICON = path.join(ROOT, 'public/ui/icon.png');
function open(ok) {
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 540, show: false, backgroundColor: '#07030f', title: 'Astral Gate', icon: ICON, webPreferences: prefs('preload.cjs') }); shut(win);
  win.once('ready-to-show', () => { win.maximize(); win.show(); ok(true); const g = gate; gate = null; g?.destroy(); }); win.loadURL('game://app/index.html');
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('game', async req => { const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))); if (!p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); try { return new Response(await fs.promises.readFile(p), { headers: { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); } });
  const a = screen.getPrimaryDisplay().workAreaSize, w = Math.round(Math.min(1440, Math.max(960, a.width * .66), a.width, a.height * 1.775)), h = Math.round(w * .5633);
  gate = new BrowserWindow({ width: w, height: h, useContentSize: true, show: false, frame: false, resizable: false, maximizable: false, fullscreenable: false, center: true, backgroundColor: '#07030f', title: 'Astral Gate', icon: ICON, webPreferences: { ...prefs('launcher.cjs'), backgroundThrottling: true } }); shut(gate);
  setTimeout(() => { if (gate && !gate.isDestroyed() && !gate.isVisible() && !win) gate.show(); }, 4000); gate.loadURL('game://app/launcher.html');
});
app.on('window-all-closed', () => app.quit());
