// The launcher on Windows. node gate.mjs <exe> <shot> look | real | update <setup.exe>
// look: what it says. real: ask GitHub itself and start the download. update: a stand-in for GitHub offers the setup file of this build, and the launcher installs it.
import { _electron } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto'; const [, , exe, shot, verb, setup] = process.argv, r = {}; let s;
const app = await _electron.launch({ executablePath: exe, args: [], timeout: 90000 }), w = await app.firstWindow(); await w.waitForSelector('#play, #inst', { timeout: 90000 });
if (verb === 'update') {
  const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(setup)) h.update(b); const size = fs.statSync(setup).size; s = http.createServer((q, a) => { a.writeHead(200, { 'content-length': size }); fs.createReadStream(setup).pipe(a); }).listen(0, '127.0.0.1'); await new Promise(r => s.on('listening', r));
  await app.evaluate(({ net }, o) => { const was = net.fetch.bind(net); net.fetch = async (u, i) => String(u).startsWith('https://api.github.com/') ? new Response(JSON.stringify({ tag_name: 'v9.9.9', body: '**News**\n- A test', assets: [{ name: 'Astral-Gate-Setup.exe', size: o.size, digest: 'sha256:' + o.sha }] }), { headers: { date: new Date().toUTCString() } }) : was(String(u).includes('/releases/download/') ? o.url : u, i); }, { size, sha: h.digest('hex'), url: `http://127.0.0.1:${s.address().port}/` });
  await w.reload(); await w.waitForSelector('#inst', { timeout: 60000 });
}
await w.waitForTimeout(2500); await w.screenshot({ path: shot + '.png', timeout: 60000 }).catch(() => {}); r.must = !!await w.$('#inst'); r.play = !!await w.$('#play'); r.text = await w.evaluate(() => document.querySelector('#go').textContent + ' ' + document.querySelector('#ver').textContent); r.title = (await w.$('.box h2')) ? await w.textContent('.box h2') : '';
if (r.must) r.forced = await w.evaluate(() => gate.play());
if (verb === 'real' && r.must) { await w.click('#inst'); for (let i = 0; i < 60 && !(r.mb > 2); i++) { await w.waitForTimeout(500); r.mb = +((await w.textContent('#a').catch(() => '')).match(/^([\d,]+) of/)?.[1] || '0').replace(/,/g, ''); } await w.screenshot({ path: shot + '-loading.png', timeout: 60000 }).catch(() => {}); }
if (verb === 'update') { const gone = new Promise(q => app.on('close', () => q(true))); await w.click('#inst'); r.closed = await Promise.race([gone, new Promise(q => setTimeout(() => q(false), 120000))]); if (!r.closed) r.text = await w.textContent('#go'); }
console.log(JSON.stringify(r)); s?.close(); s?.closeAllConnections(); if (!r.closed) await Promise.race([app.close(), new Promise(q => setTimeout(q, 8000))]).catch(() => {}); process.exit(0);
