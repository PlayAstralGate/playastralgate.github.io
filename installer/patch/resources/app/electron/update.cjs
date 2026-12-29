// Is there a newer version, and getting it. No drawing and no windows in here, so test/update.test.cjs can run it with a stand-in for the internet.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const REPO = 'PlayAstralGate/playastralgate.github.io', FILE = 'Astral-Gate-Setup.exe', API = `https://api.github.com/repos/${REPO}/releases/latest`, PAGE = `https://github.com/${REPO}/releases/latest`, from = tag => `https://github.com/${REPO}/releases/download/${tag}/${FILE}`;
const parts = v => /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(v || '')?.slice(1).map(n => +(n || 0));
const newer = (a, b) => { const x = parts(a), y = parts(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
// state: 'ok' this is the newest; 'update' a newer one is out and must be installed; 'offline' nobody answered, and the game may start.
// jump(url) tells where a page sends its visitors on to. It is the second way to ask, for when GitHub's list is not reachable or was asked too often.
async function check({ fetch, jump, mine }) {
  let tag, notes = '', size = 0, sha = '', date = 0;
  try {
    const r = await fetch(API, { headers: { accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(6000) }); date = Date.parse(r.headers.get('date') || '') || 0;
    if (r.status === 404) return { state: 'ok', mine, date }; // nothing is released at the moment
    if (!r.ok) throw new Error('status ' + r.status);
    const j = await r.json(), a = (j.assets || []).find(a => a.name === FILE && a.state !== 'starter'); tag = j.tag_name; notes = String(j.body || '').slice(0, 6000);
    if (newer(tag, mine) && !a) return { state: 'ok', mine, date }; // a release without its setup file yet
    if (a) { size = a.size; sha = /^sha256:([0-9a-f]{64})$/.exec(a.digest || '')?.[1] || ''; }
  } catch {
    try { const to = await jump(PAGE), m = /\/releases\/tag\/([^/?#]+)$/.exec(to || ''); if (!m) return { state: to ? 'ok' : 'offline', mine, date }; tag = decodeURIComponent(m[1]); if (newer(tag, mine)) { const h = await fetch(from(tag), { method: 'HEAD', signal: AbortSignal.timeout(6000) }); if (!h.ok) return { state: 'ok', mine, date }; size = +h.headers.get('content-length') || 0; } }
    catch { return { state: 'offline', mine, date }; }
  }
  const latest = parts(tag)?.join('.') || mine; return newer(tag, mine) ? { state: 'update', mine, latest, notes, size, sha, url: from(tag), date } : { state: 'ok', mine, latest, notes: latest === mine ? notes : '', date };
}
const fail = (code, m) => Object.assign(new Error(m || code), { code });
// Downloads the setup file. What is already there from an earlier try is kept, and the file is only used when its fingerprint is right.
async function download({ fetch, up, dir, tell = () => { }, signal, quiet = 30000, tries = 4 }) {
  fs.mkdirSync(dir, { recursive: true }); const to = path.join(dir, `Astral-Gate-Setup-${up.latest}.exe`), part = to + '.part';
  for (const f of fs.readdirSync(dir)) if (![path.basename(to), path.basename(part)].includes(f)) fs.rmSync(path.join(dir, f), { recursive: true, force: true });
  fs.rmSync(to, { force: true });
  for (let n = 1; ; n++) try { await piece(); break; } catch (e) { if (signal?.aborted || ['ENOSPC', 'EACCES', 'EPERM', 'BAD', 'GONE'].includes(e.code) || n >= tries) throw e; tell({ wait: true, why: e.message }); await new Promise(r => setTimeout(r, 1500 * n)); }
  fs.renameSync(part, to); return to;
  async function piece() {
    let have = 0; const hash = crypto.createHash('sha256'); if (fs.existsSync(part)) { for await (const b of fs.createReadStream(part)) { hash.update(b); have += b.length; } }
    if (up.size && have > up.size) { fs.rmSync(part); throw fail('AGAIN'); }
    if (!(up.size && have === up.size)) {
      const stop = new AbortController(), off = () => stop.abort(); signal?.addEventListener('abort', off); let dog; const pet = () => { clearTimeout(dog); dog = setTimeout(off, quiet); }; pet();
      let h; try {
        const r = await fetch(up.url, { headers: have ? { range: `bytes=${have}-` } : {}, cache: 'no-store', signal: stop.signal }); if (r.status === 404) throw fail('GONE'); if (!r.ok) throw fail('NET', 'status ' + r.status);
        if (have && r.status !== 206) { fs.rmSync(part); throw fail('AGAIN'); } // no resuming here: start from the beginning
        h = fs.openSync(part, 'a'); const all = up.size || have + (+r.headers.get('content-length') || 0), T = [[Date.now(), have]]; let last = 0; tell({ got: have, all, speed: 0 });
        for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; pet(); fs.writeSync(h, value); hash.update(value); have += value.length; const t = Date.now(); if (t - last > 120) { last = t; T.push([t, have]); while (T.length > 25) T.shift(); tell({ got: have, all, speed: (have - T[0][1]) / Math.max(.2, (t - T[0][0]) / 1000) }); } }
        if (all && have < all) throw fail('NET', 'cut short'); tell({ got: have, all, speed: 0 });
      } finally { clearTimeout(dog); signal?.removeEventListener('abort', off); if (h !== undefined) fs.closeSync(h); }
    }
    if ((up.size && have !== up.size) || (up.sha && hash.digest('hex') !== up.sha)) { fs.rmSync(part, { force: true }); throw fail('BAD'); }
  }
}
// How the setup file is started: it shows its progress, needs no clicks, goes where this copy is, and opens the launcher again.
// A copy from the zip has no uninstaller. It stays that way, with no shortcuts and no entry under Installed apps.
const setupArgs = dir => ['/SILENT', '/SUPPRESSMSGBOXES', '/NORESTART', `/DIR=${dir}`, '/update=1', ...(fs.existsSync(path.join(dir, 'unins000.exe')) ? [] : ['/portable=1'])];
module.exports = { check, download, newer, setupArgs, FILE, REPO };
