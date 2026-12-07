// Opens index.html from disk (file://) in headless Chromium, records console errors, takes screenshots.
// Usage: node tests/browser_shots_20261207_160500.mjs <outdir>
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire((process.env.NODE_DEPS || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) + '/');
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2]; const url = 'file://' + path.resolve(here, '..', 'index.html');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto(url); await page.waitForTimeout(2500);
await page.screenshot({ path: out + '/01_learn_intro.png' });
await page.click('#tabPlay'); await page.waitForTimeout(2500);
await page.screenshot({ path: out + '/02_play_start.png' });
console.log('console problems:', errs.length ? '\n' + errs.join('\n') : 'none');
await browser.close();
