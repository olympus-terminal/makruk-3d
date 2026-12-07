// Drives the real page with mouse drags (file://, headless Chromium) and asserts game state via window.__makruk.
// Usage: node tests/browser_interact_20261207_160500.mjs <outdir>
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
const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
let fails = 0;
const check = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const pos = (name, lift) => page.evaluate(([n, l]) => window.__makruk.screenOf(n, l), [name, lift]);
async function drag(from, to, { shot, hold = 0 } = {}) {
  const a = await pos(from, 0.4), b = await pos(to, 0.4);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 30 };
  await page.mouse.move(mid.x, mid.y, { steps: 8 });
  await page.mouse.move(b.x, b.y, { steps: 8 });
  if (shot) await page.screenshot({ path: shot });
  if (hold) await page.waitForTimeout(hold);
  await page.mouse.up(); await page.waitForTimeout(900);
}
const fen = () => page.evaluate(() => window.__makruk.fen());
const toast = () => page.evaluate(() => document.getElementById('toast').textContent);
const panelText = () => page.evaluate(() => document.getElementById('panel').innerText);
await page.goto(url); await page.waitForTimeout(2000);

// ---- Play mode: legal drag, computer reply ----
await page.click('#tabPlay'); await page.waitForTimeout(1500);
const f0 = await fen();
await drag('e3', 'e4', { shot: out + '/03_dragging_bia.png' });
await page.waitForTimeout(2500); // computer thinks (level 3)
const f1 = await fen();
check(f1.split(' ')[1] === 'w' && f1 !== f0 && f1.split('/')[4].includes('P'), `drag e3->e4 played, computer replied (turn back to White): ${f1}`);
check(/4P3/.test(f1.split('/')[4]) || f1.split('/')[4].includes('P'), 'White Bia stands on rank 4');

// ---- Illegal drop explanation: Ma b1 -> b3 ----
const before = await fen();
await drag('b1', 'b4');
check((await fen()) === before, 'illegal drop (Ma b1->b4) leaves the position unchanged');
const t1 = await toast(); check(/Ma/.test(t1) && /L/.test(t1), `explanation shown: "${t1}"`);
// own-piece target: Ma b1 -> c3 where the own Bia stands
await drag('b1', 'c3');
check(/own Bia/.test(await toast()), `own-Bia explanation: "${await toast()}"`);
await drag('a1', 'b1');
const t2 = await toast(); check(/own/.test(t2), `own-piece explanation: "${t2}"`);
// Khon backward-ish / click-to-move: click Ma b1 then c3
const mb = await pos('b1', 0.4); await page.mouse.click(mb.x, mb.y); await page.waitForTimeout(300);
await page.screenshot({ path: out + '/04_selected_ma.png' });
await page.click('[data-view="top"]'); await page.waitForTimeout(1300); // top view: no piece hides d2
const mc = await pos('d2', 0.06); await page.mouse.click(mc.x, mc.y); await page.waitForTimeout(1200);
check((await fen()).split('/')[6].includes('N'), 'click-select Ma then click d2 moved the Ma');
await page.waitForTimeout(3000);
await page.click('[data-view="white"]'); await page.waitForTimeout(1300);
await page.screenshot({ path: out + '/05_play_midgame.png' });

// ---- Learn: Rua lesson (index 2), challenge 1: a1 -> a6 -> f6 ----
await page.click('#tabLearn'); await page.waitForTimeout(800);
await page.click('.chip[data-i="2"]'); await page.waitForTimeout(1200);
await page.screenshot({ path: out + '/06_lesson_rua.png' });
await drag('a1', 'a6'); await drag('a6', 'f6');
check(/Done!/.test(await panelText()), 'Rua challenge 1 completed by two drags');
await page.click('[data-act="next"]'); await page.waitForTimeout(1000);
// challenge 2: Rua must capture g4 (Bia on d4 blocks). Try the illegal slide first.
await drag('a4', 'g4');
check(/jump|way/.test(await toast()), `blocked Rua explanation: "${await toast()}"`);
await drag('a4', 'a5'); await drag('a5', 'g5'); await drag('g5', 'g4');
check(/Done!/.test(await panelText()), 'Rua challenge 2 completed (went around the blocker)');

// ---- Learn: Khun real-rules challenge (lesson index 1, challenge 2): stepping into the Rua's file is refused ----
await page.click('.chip[data-i="1"]'); await page.waitForTimeout(800);
await page.click('[data-act="next"]'); await page.waitForTimeout(800);
const kf = await fen();
await drag('d4', 'e4');
check((await fen()) === kf && /attack/i.test(await toast()), `Khun into attacked file refused: "${await toast()}"`);
await drag('d4', 'c5');
check(/Done!/.test(await panelText()), 'Khun reached c5 safely');

// ---- Learn: promotion (index 7) ----
await page.click('.chip[data-i="7"]'); await page.waitForTimeout(800);
await drag('b3', 'b4'); await drag('b4', 'b5'); await drag('b5', 'b6'); await page.waitForTimeout(1200);
check(/Done!/.test(await panelText()) && (await fen()).includes('M'), `Bia promoted to Met: ${await fen()}`);
await page.screenshot({ path: out + '/07_promoted.png' });

// ---- Learn: check (index 8) block with Ma, then mate puzzles (index 9) ----
await page.click('.chip[data-i="8"]'); await page.waitForTimeout(800);
await page.screenshot({ path: out + '/08_check.png' });
await drag('d3', 'e5');
check(/Done!/.test(await panelText()), 'check lesson: blocked with the Ma');
await page.click('.chip[data-i="9"]'); await page.waitForTimeout(800);
await drag('a1', 'a7'); await page.waitForTimeout(2200);
check(/not|try|escape/i.test(await toast()), `non-mating try rejected: "${await toast()}"`);
await drag('a1', 'a8');
check(/Done!/.test(await panelText()), 'mate puzzle 1 solved (Ra8#)');
await page.screenshot({ path: out + '/09_mate.png' });

console.log('console errors:', errs.length ? errs.join('\n') : 'none');
console.log(fails ? `${fails} FAILURE(S)` : 'ALL BROWSER CHECKS PASSED');
await browser.close(); process.exit(fails ? 1 : 0);
