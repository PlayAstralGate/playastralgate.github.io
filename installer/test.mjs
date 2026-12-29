// Opens a copy of the game on Windows, reads or changes the save, takes a picture. node test.mjs <exe|port:N> <shot.png> [write VALUE | seed | dated | look | edit]
import { _electron, chromium } from 'playwright-core'; import fs from 'fs';
const [, , target, shot, verb, value] = process.argv; let app, page, browser;
if (target.startsWith('port:')) {
  for (let i = 0; i < 60 && !browser; i++) try { browser = await chromium.connectOverCDP('http://127.0.0.1:' + target.slice(5)); } catch { await new Promise(r => setTimeout(r, 1000)); }
  if (!browser) throw new Error('app did not open its test port'); for (let i = 0; i < 60 && !page; i++) { page = browser.contexts()[0]?.pages()[0]; await new Promise(r => setTimeout(r, 500)); }
} else { app = await _electron.launch({ executablePath: target, args: [], timeout: 90000 }); page = await app.firstWindow(); }
await page.waitForFunction(() => location.href.startsWith('game:') && document.readyState === 'complete', null, { timeout: 90000 });
// through the launcher, as a player does. Versions before 1.4.2 have none
if (page.url().includes('launcher')) { const c = page.context(), l = page; await l.waitForSelector('#play', { timeout: 90000 }); await l.waitForTimeout(1500); await l.screenshot({ path: shot.replace('.png', '-launcher.png'), timeout: 60000 }).catch(() => {}); await l.click('#play', { timeout: 90000 }); page = null; for (let i = 0; i < 180 && !page; i++) { page = c.pages().find(p => p.url().includes('index.html')); await new Promise(r => setTimeout(r, 500)); } if (!page) throw new Error('the game did not open from the launcher'); await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 90000 }); }
const before = await page.evaluate(() => localStorage.getItem('install-test'));
if (verb === 'write') await page.evaluate(v => localStorage.setItem('install-test', v), value);
const r = { before, ...await page.evaluate(() => ({ url: location.href, title: document.title, mark: localStorage.getItem('install-test') })) };
if (app) Object.assign(r, await app.evaluate(({ app }) => ({ userData: app.getPath('userData'), store: !!process.windowsStore })));
await page.waitForSelector('#load:not(.on)', { state: 'attached', timeout: 150000 }).then(() => r.loaded = true, () => r.loaded = false);
await page.waitForTimeout(3000); await page.screenshot({ path: shot, timeout: 60000 }).catch(e => r.shot = e.message.slice(0, 80));
// seed: leave a plain save, as version 1.4 did. dated: leave one as version 1.3 did. look: read the menu, the notes and where the date comes from. edit: look, then change the save by hand
if (['seed', 'dated'].includes(verb)) { await page.evaluate(old => { localStorage['astral-gate-save'] = JSON.stringify({ v: 1, jade: 4321, pity5: 41, pity4: 3, pity6: 141, guaranteed: true, ...(old ? {} : { equip: {}, sold: {} }), total: 141, owned: { yexuan: 1, moran: 4, suwan: 3, chiyan: 2, w_jian: 9 }, history: [], rank: 20, tower: { done: 1, st: { '1-1': 7, '1-2': 7 }, team: ['yexuan', 'suwan', 'chiyan'], seen: { intro: 1, f1: 1 } } }); }, verb === 'dated'); r.seeded = verb; }
if (['look', 'edit'].includes(verb)) {
  await page.keyboard.press('Escape'); await page.waitForSelector('#menu.on', { timeout: 120000 }); await page.waitForTimeout(2500); await page.screenshot({ path: shot, timeout: 60000 }).catch(() => {});
  const text = s => page.evaluate(q => document.querySelector(q)?.textContent || '', s); r.jade = +((await text('#menu')).match(/([\d,]+)\s*Earn more/)?.[1] || '').replace(/,/g, ''); r.note = await text('#modal.on'); r.toast = await text('#toast');
  if (r.note) await page.click('#modal [data-a=close]'); await page.click('[data-a=settings]'); r.date = (await text('#modal.on')).match(/(The calendar follows|No connection)[^.]*/)?.[0] || ''; await page.screenshot({ path: shot.replace('.png', '-settings.png'), timeout: 60000 }).catch(() => {}); await page.click('#modal [data-a=close]');
  const t = await page.evaluate(() => astral.time()); r.web = t ? new Date(t).toISOString() : ''; r.pc = new Date().toISOString();
  if (verb === 'edit') await page.evaluate(() => { const k = 'astral-gate-save-2', [a, b, c, d] = localStorage[k].split('.'); localStorage[k] = [a, +b + 5, 'zz' + c.slice(2), d].join('.'); });
}
console.log(JSON.stringify(r)); await page.waitForTimeout(1500);
if (app) await app.close(); else { await browser.newBrowserCDPSession().then(s => s.send('Browser.close')).catch(() => {}); }
process.exit(0);
