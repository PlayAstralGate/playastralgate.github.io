// Opens a copy of the game on Windows, reads or changes the save, takes a picture. node test.mjs <exe|port:N> <shot.png> [write VALUE]
import { _electron, chromium } from 'playwright-core'; import fs from 'fs';
const [, , target, shot, verb, value] = process.argv; let app, page, browser;
if (target.startsWith('port:')) {
  for (let i = 0; i < 60 && !browser; i++) try { browser = await chromium.connectOverCDP('http://127.0.0.1:' + target.slice(5)); } catch { await new Promise(r => setTimeout(r, 1000)); }
  if (!browser) throw new Error('app did not open its test port'); for (let i = 0; i < 60 && !page; i++) { page = browser.contexts()[0]?.pages()[0]; await new Promise(r => setTimeout(r, 500)); }
} else { app = await _electron.launch({ executablePath: target, args: [], timeout: 90000 }); page = await app.firstWindow(); }
await page.waitForFunction(() => location.href.startsWith('game:') && document.readyState === 'complete', null, { timeout: 90000 });
const before = await page.evaluate(() => localStorage.getItem('install-test'));
if (verb === 'write') await page.evaluate(v => localStorage.setItem('install-test', v), value);
const r = { before, ...await page.evaluate(() => ({ url: location.href, title: document.title, mark: localStorage.getItem('install-test') })) };
if (app) Object.assign(r, await app.evaluate(({ app }) => ({ userData: app.getPath('userData'), store: !!process.windowsStore })));
await page.waitForSelector('#load:not(.on)', { state: 'attached', timeout: 150000 }).then(() => r.loaded = true, () => r.loaded = false);
await page.waitForTimeout(3000); await page.screenshot({ path: shot, timeout: 60000 }).catch(e => r.shot = e.message.slice(0, 80));
console.log(JSON.stringify(r)); await page.waitForTimeout(1500);
if (app) await app.close(); else { await browser.newBrowserCDPSession().then(s => s.send('Browser.close')).catch(() => {}); }
process.exit(0);
