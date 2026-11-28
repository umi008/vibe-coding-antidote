#!/usr/bin/env node
// Playwright checker for the deck. Renders every slide at 1920x1080 with all fragments revealed.
//
//   node tools/check-deck.mjs                  check the real deck (built in memory from src/)
//   node tools/check-deck.mjs --samples        same, including src/slides/_*.html samples
//   node tools/check-deck.mjs --file <html>    check an existing HTML file via file:// (e.g. diapos.html)
//   node tools/check-deck.mjs --only <id|N>    check one slide (slide id or 1-based index)
//   node tools/check-deck.mjs --out <dir>      screenshot directory (default: session scratchpad)
//   node tools/check-deck.mjs --no-shots       skip screenshots
//   node tools/check-deck.mjs --json           machine-readable report on stdout
//
// FAIL (exit 1): (a) element outside the slide box or the 64px safe padding, (b) image not loaded or
//   without a non-empty alt, (c) console error / page error / failed request (fonts are WARN only),
//   engine smoke test (window.deck API), horizontal scroll at phone width.
// WARN (exit 0): more than 60 visible words (notes, code and tables excluded), text contrast below
//   4.5:1 (3:1 for text >= 36px), font-size below 26px, content clipped by overflow:hidden.
// Elements inside [data-bleed] or .notes are not measured for (a).

import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildDeck, ROOT } from '../build.mjs';

const W = 1920;
const H = 1080;
const SAFE = 64;
const WORD_WARN = 60;
const MIN_FONT = 26;
const LARGE_TEXT = 36;
const PHONE = { width: 390, height: 844 };
const DEFAULT_OUT = '/tmp/claude-1000/-home-martin-Desktop-codigo-brainstorm-antidoto-vibecoder/c198860e-c703-466a-a37b-289ed6362e01/scratchpad/shots';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

function parseArgs(argv) {
  const opts = { samples: false, only: null, json: false, out: DEFAULT_OUT, file: null, shots: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--samples') opts.samples = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--no-shots') opts.shots = false;
    else if (a === '--only') opts.only = argv[++i];
    else if (a === '--out') opts.out = path.resolve(argv[++i]);
    else if (a === '--file') opts.file = path.resolve(argv[++i]);
    else if (a === '--help' || a === '-h') {
      console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 22).join('\n'));
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a}`);
      process.exit(2);
    }
  }
  return opts;
}

/** Finds a Chromium binary: CHROME_PATH, then the Playwright cache (newest build first). */
function findChromium() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cache = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!fs.existsSync(cache)) return undefined;
  const dirs = fs
    .readdirSync(cache)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  const candidates = ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium'];
  for (const d of dirs) {
    for (const c of candidates) {
      const p = path.join(cache, d, c);
      if (fs.existsSync(p)) return p;
    }
  }
  return undefined;
}

/** Serves the in-memory deck at / and project files (assets/, images) from the project root. */
function serveDeck(html) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.woff2': 'font/woff2',
  };
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/' || pathname === '/deck.html') {
      res.writeHead(200, { 'content-type': mime['.html'] });
      return res.end(html);
    }
    const file = path.normalize(path.join(ROOT, pathname));
    if (!file.startsWith(ROOT + path.sep)) {
      res.writeHead(403);
      return res.end();
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end('not found');
      }
      res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/**
 * Runs inside the page. Measures one slide (index is 0-based in DOM order).
 * Self-contained on purpose: Playwright serializes this function.
 */
function measureSlide({ index, W, H, SAFE, WORD_WARN, MIN_FONT, LARGE_TEXT }) {
  const sec = document.querySelectorAll('section.slide')[index];
  const out = {
    index,
    id: sec ? sec.id : '',
    title: sec ? sec.dataset.title || '' : '',
    words: 0,
    minFont: null,
    minContrast: null,
    contrastUnknown: 0,
    issues: [],
  };
  if (!sec) {
    out.issues.push({ check: 'structure', level: 'FAIL', message: `no slide at index ${index}` });
    return out;
  }
  const add = (check, level, message) => out.issues.push({ check, level, message });

  const sRect = sec.getBoundingClientRect();
  const scale = sRect.width / W || 1;
  const rel = (r) => ({
    l: (r.left - sRect.left) / scale,
    t: (r.top - sRect.top) / scale,
    r: (r.right - sRect.left) / scale,
    b: (r.bottom - sRect.top) / scale,
  });
  const sel = (el) => {
    const parts = [];
    let n = el;
    while (n && n !== sec && parts.length < 4) {
      let p = n.tagName.toLowerCase();
      if (n.id) p += '#' + n.id;
      else if (n.classList.length) p += '.' + Array.from(n.classList).slice(0, 2).join('.');
      parts.unshift(p);
      n = n.parentElement;
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  };

  // Let images finish (bounded wait) before measuring anything.
  return Promise.all(
    Array.from(sec.querySelectorAll('img')).map((img) =>
      img.complete
        ? null
        : new Promise((res) => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', res, { once: true });
            setTimeout(res, 4000);
          }),
    ),
  ).then(() => {
    // (a) bounding boxes against the safe padding.
    const boxIssues = [];
    for (const el of sec.querySelectorAll('*')) {
      if (el.closest('.notes, [data-bleed]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const b = rel(r);
      const reasons = [];
      const outsideBox = b.l < 0 || b.t < 0 || b.r > W || b.b > H;
      if (outsideBox) reasons.push('outside the 1920x1080 slide box');
      else if (b.l < SAFE || b.t < SAFE || b.r > W - SAFE || b.b > H - SAFE) reasons.push(`outside the ${SAFE}px safe padding`);
      if (reasons.length) {
        boxIssues.push(
          `${sel(el)} [l ${Math.round(b.l)} t ${Math.round(b.t)} r ${Math.round(b.r)} b ${Math.round(b.b)}] ${reasons.join(', ')}`,
        );
      }
    }
    boxIssues.slice(0, 8).forEach((m) => add('bbox', 'FAIL', m));
    if (boxIssues.length > 8) add('bbox', 'FAIL', `${boxIssues.length - 8} more element(s) out of bounds`);

    // (b) images: loaded and with a non-empty alt.
    for (const img of sec.querySelectorAll('img')) {
      const src = img.getAttribute('src');
      if (!img.complete || img.naturalWidth === 0) add('images', 'FAIL', `image did not load: ${src}`);
      if (!(img.getAttribute('alt') || '').trim()) add('images', 'FAIL', `img without a non-empty alt: ${src}`);
    }

    // (d) visible words, excluding speaker notes, code, tables and SVG titles.
    // Walks text nodes instead of cloning: a cloned <img> would request its source again.
    const walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest('.notes, pre, table, script, style, .sr-only, title')) continue;
      out.words += node.textContent.split(/\s+/).filter(Boolean).length;
    }
    if (out.words > WORD_WARN) add('words', 'WARN', `${out.words} visible words (> ${WORD_WARN}); split the slide`);

    // Colour and size helpers.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const rgba = (c) => {
      if (!c) return null;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const lum = ([r, g, b]) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a, b) => {
      const [hi, lo] = lum(a) > lum(b) ? [lum(a), lum(b)] : [lum(b), lum(a)];
      return (hi + 0.05) / (lo + 0.05);
    };
    const backgroundOf = (el) => {
      const layers = [];
      let n = el;
      while (n && n.nodeType === 1) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
        const c = rgba(cs.backgroundColor);
        if (c && c[3] > 0) {
          layers.push(c);
          if (c[3] >= 1) break;
        }
        n = n.parentElement;
      }
      let base = [255, 255, 255];
      for (let i = layers.length - 1; i >= 0; i--) {
        const [r, g, b, a] = layers[i];
        base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)];
      }
      return base;
    };
    const opacityOf = (el) => {
      let o = 1;
      let n = el;
      while (n && n !== sec.parentElement) {
        o *= parseFloat(getComputedStyle(n).opacity);
        n = n.parentElement;
      }
      return o;
    };

    // (e) contrast and (f) font size, per element that owns visible text.
    let worstContrast = null;
    let smallest = null;
    const contrastWarns = [];
    const fontWarns = [];
    const clipWarns = [];
    for (const el of sec.querySelectorAll('*')) {
      if (el.closest('.notes, script, style')) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'hidden' || cs.overflowY === 'hidden' || cs.overflowX === 'clip' || cs.overflowY === 'clip') {
        if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
          clipWarns.push(sel(el));
        }
      }
      if (!own) continue;
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const isSvg = el instanceof SVGElement;
      const fgRaw = isSvg ? cs.fill : cs.color;
      if (isSvg && (fgRaw === 'none' || !fgRaw)) continue;

      let px = parseFloat(cs.fontSize);
      if (isSvg && el.getScreenCTM) {
        const m = el.getScreenCTM();
        if (m) px = (px * m.a) / (sRect.width / W || 1);
      }
      if (smallest === null || px < smallest.px) smallest = { px: Math.round(px * 10) / 10, sel: sel(el) };
      if (px < MIN_FONT) fontWarns.push(`${sel(el)} font-size ${Math.round(px * 10) / 10}px < ${MIN_FONT}px`);

      const fg = rgba(fgRaw);
      if (!fg) continue;
      const bg = backgroundOf(el);
      if (!bg) {
        out.contrastUnknown += 1;
        continue;
      }
      const a = fg[3] * opacityOf(el);
      const blended = [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
      const cr = ratio(blended, bg);
      if (worstContrast === null || cr < worstContrast.ratio) worstContrast = { ratio: Math.round(cr * 100) / 100, sel: sel(el) };
      const need = px >= LARGE_TEXT ? 3 : 4.5;
      if (cr < need) contrastWarns.push(`${sel(el)} contrast ${cr.toFixed(2)}:1 < ${need}:1 (${Math.round(px)}px)`);
    }
    fontWarns.slice(0, 5).forEach((m) => add('font-size', 'WARN', m));
    if (fontWarns.length > 5) add('font-size', 'WARN', `${fontWarns.length - 5} more text element(s) below ${MIN_FONT}px`);
    contrastWarns.slice(0, 5).forEach((m) => add('contrast', 'WARN', m));
    if (contrastWarns.length > 5) add('contrast', 'WARN', `${contrastWarns.length - 5} more low-contrast element(s)`);
    clipWarns.slice(0, 3).forEach((s) => add('clipped', 'WARN', `content clipped by overflow:hidden at ${s}`));

    out.minFont = smallest;
    out.minContrast = worstContrast;
    return out;
  });
}

/** Runs inside the page: exercises the window.deck API and the keyboard. Returns failure messages. */
async function engineSmoke() {
  const problems = [];
  const d = window.deck;
  if (!d) return ['window.deck is not defined'];
  const count = document.querySelectorAll('section.slide').length;
  for (const fn of ['go', 'next', 'prev', 'revealAll', 'setTheme']) {
    if (typeof d[fn] !== 'function') problems.push(`window.deck.${fn} is not a function`);
  }
  if (d.count !== count) problems.push(`deck.count is ${d.count}, expected ${count}`);
  if (count < 2) return problems;
  // exercise a middle slide when the deck has one, otherwise the first (next() needs a following slide)
  const a = count >= 3 ? 2 : 1;
  d.go(a);
  if (d.current !== a) problems.push(`go(${a}) left current at ${d.current}`);
  if (location.hash !== '#/' + a) problems.push(`hash after go(${a}) is "${location.hash}", expected "#/${a}"`);
  d.revealAll();
  const hidden = document.querySelectorAll('section.slide.is-current [data-step]:not(.is-on)').length;
  if (hidden) problems.push(`revealAll() left ${hidden} step(s) hidden`);
  d.next();
  if (d.current !== a + 1) problems.push(`next() from fully revealed slide ${a} went to ${d.current}`);
  d.prev();
  if (d.current !== a) problems.push(`prev() went to ${d.current}, expected ${a}`);
  d.setTheme('dark');
  if (document.documentElement.dataset.theme !== 'dark') problems.push('setTheme("dark") did not set data-theme');
  d.setTheme('light');
  d.go(1);
  return problems;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  let html = null;
  let url;
  let server = null;
  if (opts.file) {
    if (!fs.existsSync(opts.file)) {
      console.error(`No such file: ${opts.file}`);
      process.exit(2);
    }
    url = pathToFileURL(opts.file).href;
  } else {
    const built = buildDeck({ samples: opts.samples });
    if (built.errors.length) {
      for (const e of built.errors) console.error(`ERROR ${e}`);
      console.error('Build errors: fix them before checking.');
      process.exit(1);
    }
    for (const w of built.warnings) console.warn(`WARN  build: ${w}`);
    html = built.html;
    server = await serveDeck(html);
    url = `http://127.0.0.1:${server.address().port}/`;
  }

  const executablePath = findChromium();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--font-render-hinting=none', '--disable-gpu'],
  });

  const deckIssues = [];
  const slidesOut = [];
  let shotsDir = null;
  if (opts.shots) {
    shotsDir = opts.out;
    fs.mkdirSync(shotsDir, { recursive: true });
  }

  try {
    const context = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const page = await context.newPage();
    const consoleErrors = [];
    const failed = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
    page.on('requestfailed', (req) => {
      const host = new URL(req.url()).hostname;
      failed.push({ url: req.url(), reason: req.failure()?.errorText || 'failed', font: FONT_HOSTS.includes(host) });
    });
    page.on('response', (resp) => {
      if (resp.status() >= 400) failed.push({ url: resp.url(), reason: `HTTP ${resp.status()}`, font: FONT_HOSTS.includes(new URL(resp.url()).hostname) });
    });

    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const slideCount = await page.evaluate(() => document.querySelectorAll('section.slide').length);

    if (slideCount === 0) {
      deckIssues.push({ check: 'structure', level: 'FAIL', message: 'no slides found in the rendered deck' });
    } else {
      const smoke = await page.evaluate(engineSmoke);
      smoke.forEach((m) => deckIssues.push({ check: 'engine', level: 'FAIL', message: m }));

      const indexes = [];
      for (let i = 0; i < slideCount; i++) indexes.push(i);
      let selected = indexes;
      if (opts.only) {
        const ids = await page.evaluate(() => Array.from(document.querySelectorAll('section.slide')).map((s) => s.id));
        const wanted = /^\d+$/.test(opts.only) ? Number(opts.only) - 1 : ids.indexOf(opts.only);
        selected = wanted >= 0 && wanted < slideCount ? [wanted] : [];
        if (!selected.length) deckIssues.push({ check: 'structure', level: 'FAIL', message: `--only ${opts.only} matches no slide` });
      }

      for (const i of selected) {
        await page.evaluate((n) => {
          if (!window.deck) return;
          window.deck.go(n + 1);
          window.deck.revealAll();
        }, i);
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
        const m = await page.evaluate(measureSlide, { index: i, W, H, SAFE, WORD_WARN, MIN_FONT, LARGE_TEXT });
        if (shotsDir) {
          const file = path.join(shotsDir, `${String(i + 1).padStart(2, '0')}-${m.id || 'slide'}.png`);
          await page.screenshot({ path: file });
          m.screenshot = file;
        }
        slidesOut.push(m);
      }
    }

    // Phone width: the stage scales, so the page must not scroll horizontally.
    const phone = await browser.newContext({ viewport: PHONE, reducedMotion: 'reduce' });
    const phonePage = await phone.newPage();
    await phonePage.goto(url, { waitUntil: 'load' });
    const overflow = await phonePage.evaluate(() => {
      const de = document.documentElement;
      return de.scrollWidth - de.clientWidth;
    });
    if (overflow > 1) deckIssues.push({ check: 'responsive', level: 'FAIL', message: `horizontal scroll of ${overflow}px at ${PHONE.width}px wide` });
    await phone.close();

    // "Failed to load resource" console lines duplicate the request list below, so skip them here.
    for (const e of consoleErrors.filter((t) => !t.startsWith('Failed to load resource'))) {
      deckIssues.push({ check: 'console', level: 'FAIL', message: e.slice(0, 300) });
    }
    for (const f of failed) {
      const level = f.font ? 'WARN' : 'FAIL';
      deckIssues.push({ check: 'requests', level, message: `${f.reason}: ${f.url.slice(0, 160)}` });
    }
  } finally {
    await browser.close();
    if (server) server.close();
  }

  // Summaries.
  const rank = { PASS: 0, WARN: 1, FAIL: 2 };
  for (const s of slidesOut) {
    s.status = s.issues.reduce((acc, x) => (rank[x.level] > rank[acc] ? x.level : acc), 'PASS');
  }
  const deckStatus = deckIssues.reduce((acc, x) => (rank[x.level] > rank[acc] ? x.level : acc), 'PASS');
  const counts = { PASS: 0, WARN: 0, FAIL: 0 };
  for (const s of slidesOut) counts[s.status] += 1;
  const failCount = slidesOut.filter((s) => s.status === 'FAIL').length + (deckStatus === 'FAIL' ? 1 : 0);

  if (opts.json) {
    console.log(JSON.stringify({ url: opts.file ? url : url.replace(/127\.0\.0\.1:\d+/, 'localhost'), slides: slidesOut, deck: deckIssues, summary: { slides: slidesOut.length, ...counts, deck: deckStatus } }, null, 2));
  } else {
    console.log(`Checked ${slidesOut.length} slide(s)${opts.file ? ` from ${opts.file}` : opts.samples ? ' (with samples)' : ''}:`);
    for (const s of slidesOut) {
      const num = String(s.index + 1).padStart(2, '0');
      const meta = `words ${s.words}  min-font ${s.minFont ? `${s.minFont.px}px` : '-'}  contrast ${s.minContrast ? `${s.minContrast.ratio}:1` : '-'}`;
      console.log(`${s.status.padEnd(4)}  ${num} ${s.id.padEnd(22)} ${meta}`);
      for (const x of s.issues) console.log(`        ${x.level.padEnd(4)} ${x.check}: ${x.message}`);
    }
    if (deckIssues.length) {
      console.log('Deck:');
      for (const x of deckIssues) console.log(`  ${x.level.padEnd(4)} ${x.check}: ${x.message}`);
    }
    console.log(`Summary: ${counts.PASS} PASS, ${counts.WARN} WARN, ${counts.FAIL} FAIL (slides); deck-level: ${deckStatus}`);
    if (shotsDir) console.log(`Screenshots: ${shotsDir}`);
  }
  process.exitCode = failCount > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
