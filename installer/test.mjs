// Opens a copy of the game on Windows, reads or changes the save, takes a picture. node test.mjs <exe|port:N> <shot.png> [write VALUE | seed | dated | look | edit | gone]
import { _electron, chromium } from 'playwright-core'; import fs from 'fs'; import os from 'os'; os.setPriority(10); /* the game inherits this: drawing without a graphics card must not starve the machine */
setTimeout(() => { console.log(JSON.stringify({ stuck: true })); process.exit(9); }, 420000); // never keep the whole test waiting
const [, , target, shot, verb, value] = process.argv; let app, page, browser;
if (target.startsWith('port:')) {
  for (let i = 0; i < 60 && !browser; i++) try { browser = await chromium.connectOverCDP('http://127.0.0.1:' + target.slice(5)); } catch { await new Promise(r => setTimeout(r, 1000)); }
  if (!browser) throw new Error('app did not open its test port'); for (let i = 0; i < 60 && !page; i++) { page = browser.contexts()[0]?.pages()[0]; await new Promise(r => setTimeout(r, 500)); }
} else { app = await _electron.launch({ executablePath: target, args: [], timeout: 90000 }); page = await app.firstWindow(); }
await page.waitForFunction(() => location.href.startsWith('game:') && document.readyState === 'complete', null, { timeout: 90000 });
// a save of an older version is written while only the launcher is open, so the game never sees it before the next start
if (['seed', 'dated'].includes(verb)) { await page.waitForTimeout(1500); await page.evaluate(old => { localStorage['astral-gate-save'] = JSON.stringify({ v: 1, jade: 4321, pity5: 41, pity4: 3, pity6: 141, guaranteed: true, ...(old ? {} : { equip: {}, sold: {} }), total: 141, owned: { yexuan: 1, moran: 4, suwan: 3, chiyan: 2, w_jian: 9 }, history: [], rank: 20, tower: { done: 1, st: { '1-1': 7, '1-2': 7 }, team: ['yexuan', 'suwan', 'chiyan'], seen: { intro: 1, f1: 1 } } }); }, verb === 'dated'); await page.waitForTimeout(2500); console.log(JSON.stringify({ seeded: verb })); await app.close(); process.exit(0); }
// through the launcher, as a player does. Versions before 1.4.2 have none
if (page.url().includes('launcher')) { const c = page.context(), l = page; await l.waitForSelector('#play', { timeout: 90000 }); await l.waitForTimeout(1500); await l.screenshot({ path: shot.replace('.png', '-launcher.png'), timeout: 60000 }).catch(() => {}); const light = app && ['look', 'edit', 'gone'].includes(verb); if (light) { await l.evaluate(() => localStorage.setItem('astral-gate-settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('astral-gate-settings') || '{}'), quality: .5, chosen: 1, intro: false }))); await c.addInitScript(() => { window.__TEST = 1; }); }
  await l.click('#play', { timeout: 90000 }); page = null; for (let i = 0; i < 180 && !page; i++) { page = c.pages().find(p => p.url().includes('index.html')); await new Promise(r => setTimeout(r, 500)); } if (!page) throw new Error('the game did not open from the launcher'); await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 90000 });
  // the 3D picture is drawn only for photos, and in a small window; everything else runs as it does for a player
  if (light) { await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.unmaximize(); b.setSize(976, 579); }); await page.waitForFunction(() => window.G, null, { timeout: 240000 }); await page.evaluate(() => { const g = G.gfx, r = g.render.bind(g), no = (s, c) => { c.updateMatrixWorld(); c.updateProjectionMatrix(); }; window.draw = v => { g.render = v ? r : no; }; draw(false); const loop = n => { requestAnimationFrame(loop); G.tick(n); }; requestAnimationFrame(loop); }); const p = page, s = p.screenshot.bind(p); p.screenshot = async o => { await p.evaluate(() => draw(true)); await p.waitForTimeout(2000); try { return await s(o); } finally { await p.evaluate(() => draw(false)).catch(() => {}); } }; } }
const before = await page.evaluate(() => localStorage.getItem('install-test'));
if (verb === 'write') await page.evaluate(v => localStorage.setItem('install-test', v), value);
const r = { before, ...await page.evaluate(() => ({ url: location.href, title: document.title, mark: localStorage.getItem('install-test') })) };
if (app) Object.assign(r, await app.evaluate(({ app }) => ({ userData: app.getPath('userData'), store: !!process.windowsStore })));
await page.waitForSelector('#load:not(.on)', { state: 'attached', timeout: 150000 }).then(() => r.loaded = true, () => r.loaded = false);
await page.waitForTimeout(3000); await page.screenshot({ path: shot, timeout: 60000 }).catch(e => r.shot = e.message.slice(0, 80));
// seed: leave a plain save, as version 1.4 did. dated: leave one as version 1.3 did. look: read the menu, the notes and where the date comes from. edit: look, then change the save by hand
if (['look', 'edit', 'gone'].includes(verb)) {
  // since 2.0: somebody without an account on this PC meets the door first, and a save from before comes along
  for (let i = 0; i < 240 && !await page.$('#menu.on, #door.on'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
  if (await page.$('#door.on')) { r.door = await page.textContent('#door.on'); await page.screenshot({ path: shot.replace('.png', '-door.png'), timeout: 60000 }).catch(() => {}); await page.click('[data-x=guest]'); await page.waitForFunction(() => !document.querySelector('#door.on') || document.querySelector('#door .er').textContent, null, { timeout: 60000 }); r.doorSays = await page.evaluate(() => document.querySelector('#door.on .er')?.textContent || ''); }
  await page.waitForSelector('#menu.on', { timeout: 120000 }); await page.waitForTimeout(2500); await page.screenshot({ path: shot, timeout: 60000 }).catch(() => {});
  const text = s => page.evaluate(q => document.querySelector(q)?.textContent || '', s); r.jade = +((await text('#menu')).match(/([\d,]+)\s*Earn more/)?.[1] || '').replace(/,/g, ''); r.note = await text('#modal.on'); r.toast = await text('#toast');
  if (r.note) await page.click('#modal [data-a=close]'); await page.click('[data-a=settings]'); r.date = (await text('#modal.on')).match(/(The calendar follows|No connection)[^.]*/)?.[0] || ''; await page.screenshot({ path: shot.replace('.png', '-settings.png'), timeout: 60000 }).catch(() => {}); await page.click('#modal [data-a=close]');
  const t = await page.evaluate(() => astral.time()); r.web = t ? new Date(t).toISOString() : ''; r.pc = new Date().toISOString();
  if (verb === 'gone') { await page.click('[data-a=settings]'); await page.click('#modal [data-a=account]'); await page.click('[data-y=gone]'); await page.click('[data-z=yes]'); r.gone = !!await page.waitForSelector('#door.on', { timeout: 60000 }).catch(() => null); }
  if (verb === 'edit') await page.evaluate(() => { const k = 'astral-gate-save-2', [a, b, c, d] = localStorage[k].split('.'); localStorage[k] = [a, +b + 5, 'zz' + c.slice(2), d].join('.'); });
}
console.log(JSON.stringify(r)); await page.waitForTimeout(1500);
if (app) await app.close(); else { await browser.newBrowserCDPSession().then(s => s.send('Browser.close')).catch(() => {}); }
process.exit(0);
