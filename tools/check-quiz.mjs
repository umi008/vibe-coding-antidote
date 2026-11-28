#!/usr/bin/env node
// Playwright checker for the five interactive quizzes (quiz-sesion-1..5.html).
//
//   node tools/check-quiz.mjs                   check quiz-sesion-1..5.html in the project root
//   node tools/check-quiz.mjs --file <html>...  check given files (the session number comes from the file name)
//   node tools/check-quiz.mjs --out <dir>       screenshot directory (default: session scratchpad/quiz)
//   node tools/check-quiz.mjs --no-shots        skip screenshots
//   node tools/check-quiz.mjs --json            machine-readable report on stdout
//
// Static (per file): quiz-data JSON parses; 6-10 questions; 3-6 distinct options; exactly one correct option;
//   non-empty explanation; SOURCE key positions balanced (no letter above 40% of keys); the header carries
//   data-session, the "Quiz · Sesión N" title, the byline and a link back to diapos.html; the file is
//   self-contained: no external script, no assets/ references, only Google Fonts linked.
// Browser (file://, desktop 1280px, then phone 375px): no console or page errors, no failed local requests
//   (Google Fonts failures are WARN only); options render as a permutation of the data; feedback appears only
//   after "Comprobar" and only after a choice; the verdict matches the chosen option; the score matches the
//   verdicts; keyboard path (Space, Tab, Enter) and visible focus ring; reload resets; "Reintentar" resets and
//   reshuffles; touch targets >= 44px; no horizontal scroll at 375px.
//
// Exit 1 on any FAIL. WARN never fails the run.

import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUT = '/tmp/claude-1000/-home-martin-Desktop-codigo-brainstorm-antidoto-vibecoder/c198860e-c703-466a-a37b-289ed6362e01/scratchpad/quiz';
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 375, height: 812 };
const MIN_QUESTIONS = 6;
const MAX_QUESTIONS = 10;
const MIN_OPTIONS = 3;
const MAX_OPTIONS = 6;
const MAX_SHARE = 0.4;
const TOUCH_MIN = 44;
const EXPLANATION_MAX = 280;
// Per-language expectations: Spanish quiz-sesion-N.html at the root, English en/quiz-session-N.html.
const LANG = {
  es: { file: /quiz-sesion-(\d+)\.html$/, fileLabel: 'quiz-sesion-N.html', session: 'Sesión', byline: 'Por Ulises Millán', deck: 'diapos.html', right: 'Correcto', wrong: 'Incorrecto', of: ' de ' },
  en: { file: /quiz-session-(\d+)\.html$/, fileLabel: 'quiz-session-N.html', session: 'Session', byline: 'By Ulises Millán', deck: 'slides.html', right: 'Correct', wrong: 'Incorrect', of: ' of ' },
};
let L = LANG.es;
const langOf = (name) => (LANG.en.file.test(name) ? LANG.en : LANG.es);
const FONT_HOST = /fonts\.(googleapis|gstatic)\.com/;
const LETTERS = 'ABCDEF';

function parseArgs(argv) {
  const opts = { files: [], out: DEFAULT_OUT, shots: true, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--file') {
      const next = argv[++i];
      if (!next) { console.error('--file needs a path'); process.exit(2); }
      opts.files.push(path.resolve(next));
    } else if (a === '--out') opts.out = path.resolve(argv[++i]);
    else if (a === '--no-shots') opts.shots = false;
    else if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') {
      console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 20).join('\n'));
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a}`);
      process.exit(2);
    }
  }
  if (!opts.files.length) opts.files = [1, 2, 3, 4, 5].map((n) => path.join(ROOT, `quiz-sesion-${n}.html`));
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

function makeReport(file) {
  return { file, name: path.basename(file), session: null, checks: [], questions: 0, newQuestions: 0, distribution: {}, shots: [] };
}

/** Records one check. Status is PASS, or `level` (FAIL by default) when it does not hold. */
function record(rep, name, ok, detail = '', level = 'FAIL') {
  rep.checks.push({ name, status: ok ? 'PASS' : level, detail: ok ? '' : String(detail) });
}

function firstLine(err) {
  return String(err && err.message ? err.message : err).split('\n')[0];
}

function stripTags(s) {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

// ---------- static checks (no browser) ----------

function staticChecks(rep, html) {
  L = langOf(rep.name);
  const n = Number(L.file.exec(rep.name)?.[1]);
  rep.session = Number.isInteger(n) ? n : null;
  record(rep, `file name is ${L.fileLabel} with N = 1..5`, n >= 1 && n <= 5, rep.name);

  // Look after </head>: embedded CSS/JS comments may mention "<body>" literally.
  const bodyTag = /<body\b[^>]*>/i.exec(html.slice(Math.max(0, html.search(/<\/head>/i))))?.[0] ?? '';
  const bodySession = /\sdata-session="(\d+)"/.exec(bodyTag)?.[1];
  record(rep, 'body carries data-session = N', Number(bodySession) === n, `data-session=${bodySession ?? 'missing'}`);

  const title = stripTags(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '');
  record(rep, `<title> names "Quiz · ${L.session} ${n}"`, title.includes(`Quiz · ${L.session} ${n}`), title);

  const h1 = stripTags(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '');
  record(rep, `<h1> starts with "Quiz · ${L.session} ${n} — "`, h1.startsWith(`Quiz · ${L.session} ${n} — `), h1);

  record(rep, `byline "${L.byline}" in the header`, html.includes(L.byline));
  record(rep, `links back to ${L.deck}`, html.includes(`href="${L.deck}"`));

  // Delivered quizzes are self-contained (build.mjs embeds assets/); only Google Fonts stay remote.
  const scripts = [...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/gi)].map((m) => m[1]);
  record(rep, 'no external script (quiz.js embedded)', scripts.length === 0, scripts.join(', ') || 'none');

  const badLinks = [...html.matchAll(/<link\b[^>]*\shref="([^"]+)"/gi)]
    .map((m) => m[1])
    .filter((h) => !(h.startsWith('https://fonts.googleapis.com') || h.startsWith('https://fonts.gstatic.com')));
  record(rep, 'stylesheets embedded (only Google Fonts linked)', badLinks.length === 0, badLinks.join(', '));

  const localRefs = [...html.matchAll(/\s(?:src|href)="(assets\/[^"]*)"/gi)].map((m) => m[1]);
  record(rep, 'no assets/ references left (file works on its own)', localRefs.length === 0, localRefs.join(', '));

  const dataScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => /\sid="quiz-data"/.test(m[1]));
  if (dataScripts.length !== 1) {
    record(rep, 'exactly one <script id="quiz-data">', false, `found ${dataScripts.length}`);
    return null;
  }
  record(rep, 'quiz-data is an application/json script', /type="application\/json"/.test(dataScripts[0][1]));

  let data;
  try {
    data = JSON.parse(dataScripts[0][2]);
  } catch (err) {
    record(rep, 'quiz-data parses as JSON', false, firstLine(err));
    return null;
  }
  record(rep, 'quiz-data parses as JSON', true);

  const qs = data.questions;
  if (!Array.isArray(qs)) {
    record(rep, 'quiz-data.questions is an array', false);
    return null;
  }
  rep.questions = qs.length;
  record(rep, `${MIN_QUESTIONS}-${MAX_QUESTIONS} questions`, qs.length >= MIN_QUESTIONS && qs.length <= MAX_QUESTIONS, `${qs.length} questions`);
  record(rep, 'quiz-data.session matches the file name', data.session === n, `session=${data.session}`);

  const problems = [];
  const long = [];
  qs.forEach((q, i) => {
    const tag = `Q${i + 1}`;
    if (typeof q.prompt !== 'string' || !q.prompt.trim()) problems.push(`${tag} empty prompt`);
    if (!/^\d{2}$/.test(String(q.block))) problems.push(`${tag} block must be two digits`);
    if (typeof q.isNew !== 'boolean') problems.push(`${tag} isNew must be a boolean`);
    if (!Array.isArray(q.options)) {
      problems.push(`${tag} options missing`);
      return;
    }
    if (q.options.length < MIN_OPTIONS || q.options.length > MAX_OPTIONS) problems.push(`${tag} has ${q.options.length} options`);
    const texts = q.options.map((o) => (o && typeof o.text === 'string' ? o.text.trim() : ''));
    if (texts.some((t) => !t)) problems.push(`${tag} empty option text`);
    if (new Set(texts).size !== texts.length) problems.push(`${tag} duplicate option text`);
    const correct = q.options.filter((o) => o && o.correct === true).length;
    const malformed = q.options.filter((o) => !o || typeof o.correct !== 'boolean').length;
    if (correct !== 1 || malformed) problems.push(`${tag} has ${correct} correct options (need exactly 1)`);
    if (typeof q.explanation !== 'string' || !q.explanation.trim()) problems.push(`${tag} empty explanation`);
    else if (q.explanation.length > EXPLANATION_MAX) long.push(`${tag} ${q.explanation.length} chars`);
  });
  record(rep, 'each question: prompt, 3-6 distinct options, exactly one correct, explanation', problems.length === 0, problems.join('; '));
  record(rep, `explanations stay short (<= ${EXPLANATION_MAX} characters)`, long.length === 0, long.join(', '), 'WARN');

  const counts = Object.fromEntries(LETTERS.split('').map((l) => [l, 0]));
  for (const q of qs) {
    const idx = Array.isArray(q.options) ? q.options.findIndex((o) => o && o.correct === true) : -1;
    if (idx >= 0) counts[LETTERS[idx]] += 1;
  }
  rep.distribution = Object.fromEntries(Object.entries(counts).filter(([l, c]) => c > 0 || 'ABCD'.includes(l)));
  const over = Object.entries(counts).filter(([, c]) => c / qs.length > MAX_SHARE).map(([l, c]) => `${l}=${c}`);
  record(rep, 'key positions balanced (no letter above 40% of keys)', over.length === 0, over.join(' '));

  rep.newQuestions = qs.filter((q) => q.isNew === true).length;
  return data;
}

// ---------- browser helpers ----------

function watch(page, env) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') env.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => env.pageErrors.push(err.message));
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (FONT_HOST.test(url)) env.fonts.push(url);
    else env.failed.push(`${url} (${req.failure()?.errorText ?? 'failed'})`);
  });
  page.on('response', (res) => {
    if (res.status() < 400) return;
    if (FONT_HOST.test(res.url())) env.fonts.push(res.url());
    else env.failed.push(`${res.url()} (HTTP ${res.status()})`);
  });
}

async function openPage(browser, rep, viewport, env) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  watch(page, env);
  await page.goto(pathToFileURL(rep.file).href, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});
  const ok = await page.waitForSelector('[data-q]', { timeout: 6000 }).then(() => true, () => false);
  return { context, page, ok };
}

/** Reads every rendered question card in one round trip. */
function snapshot(page) {
  return page.evaluate(() => {
    const isShown = (el) => !!el && !el.hidden && el.getClientRects().length > 0;
    return [...document.querySelectorAll('[data-q]')].map((card) => {
      const feedback = card.querySelector('.q-feedback');
      const check = card.querySelector('.q-btn--check');
      const radios = [...card.querySelectorAll('input[type="radio"]')];
      return {
        texts: [...card.querySelectorAll('.opt__text')].map((e) => e.textContent.trim()),
        legend: !!card.querySelector(':scope > legend'),
        radios: radios.length,
        radiosInLabel: radios.every((r) => !!r.closest('label')),
        checked: radios.filter((r) => r.checked).length,
        radiosDisabled: radios.length > 0 && radios.every((r) => r.disabled),
        feedbackVisible: isShown(feedback),
        verdict: feedback?.querySelector('.q-verdict')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        feedbackText: feedback?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        why: feedback?.querySelector('.q-why')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        checkEnabled: isShown(check) && !check.disabled,
        checkShown: isShown(check),
      };
    });
  });
}

/** Compares two computed colors numerically: Chromium serializes the same color as srgb() or oklab() depending on the path. */
function sameColor(page, a, b) {
  return page.evaluate(([x, y]) => {
    const ctx = document.createElement('canvas').getContext('2d');
    const rgb = (c) => {
      ctx.fillStyle = '#000000';
      ctx.fillStyle = c;
      const hex = ctx.fillStyle;
      return hex.startsWith('#') ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null;
    };
    const p = rgb(x);
    const q = rgb(y);
    if (!p || !q) return x === y;
    return p.every((v, i) => Math.abs(v - q[i]) <= 2);
  }, [a, b]);
}

const optionTexts = (q) => q.options.map((o) => o.text.trim());
const sameMembers = (a, b) => a.length === b.length && [...a].sort().join('\u0001') === [...b].sort().join('\u0001');

function makeShot(page, rep, opts) {
  return async (name, selector) => {
    if (!opts.shots) return;
    fs.mkdirSync(opts.out, { recursive: true });
    const file = path.join(opts.out, `quiz-s${rep.session}-${name}.png`);
    await page.waitForTimeout(320); // let the 200ms entrance animations finish so the shot is not mid-fade
    if (selector) await page.locator(selector).first().screenshot({ path: file });
    else await page.screenshot({ path: file, fullPage: true });
    rep.shots.push(file);
  };
}

/**
 * Answers every question in DOM order. plan(i) returns 'right' or 'wrong'. Checks the feedback rules along the way
 * and returns the number of "Correcto" verdicts seen in the DOM plus every rule that was broken.
 */
async function answerAll(page, data, plan, hooks = {}, from = 0) {
  const N = data.questions.length;
  const issues = [];
  // Resolved selection tint, to prove the error state is not painted over by the session tint.
  const sessSoft = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.background = 'var(--sess-soft)';
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  for (let i = from; i < N; i++) {
    const q = data.questions[i];
    const correctText = q.options.find((o) => o.correct).text.trim();
    const wrongText = q.options.find((o) => !o.correct).text.trim();
    const want = plan(i);
    const before = (await snapshot(page))[i];
    if (before.feedbackVisible || before.checkEnabled || before.checked) issues.push(`Q${i + 1} shows state before a choice`);
    const idx = before.texts.indexOf(want === 'right' ? correctText : wrongText);
    if (idx < 0) {
      issues.push(`Q${i + 1} option text not rendered`);
      continue;
    }
    await page.locator(`[data-q="${i}"] label.opt`).nth(idx).click();
    const picked = (await snapshot(page))[i];
    if (picked.feedbackVisible) issues.push(`Q${i + 1} shows feedback before Comprobar`);
    if (!picked.checkEnabled) issues.push(`Q${i + 1} Comprobar not enabled after a choice`);
    if (hooks.beforeCheck) await hooks.beforeCheck(i);
    await page.locator(`[data-q="${i}"] .q-btn--check`).click();
    const after = (await snapshot(page))[i];
    if (!after.feedbackVisible) issues.push(`Q${i + 1} no feedback after Comprobar`);
    if (after.verdict === L.right !== (want === 'right')) issues.push(`Q${i + 1} verdict "${after.verdict}" for a ${want} choice`);
    if (!after.why.includes(q.explanation.trim())) issues.push(`Q${i + 1} explanation missing`);
    if (want === 'wrong' && !after.feedbackText.includes(correctText)) issues.push(`Q${i + 1} does not name the correct answer`);
    if (!after.radiosDisabled) issues.push(`Q${i + 1} options still editable after the check`);
    if (after.checkShown) issues.push(`Q${i + 1} Comprobar still shown after the check`);
    if (want === 'wrong') {
      await page.waitForTimeout(220); // the 140ms background transition must finish before the color is read
      const tintWrong = await page.locator(`[data-q="${i}"] .opt.is-wrong`).first().evaluate((el) => getComputedStyle(el).backgroundColor);
      if (await sameColor(page, tintWrong, sessSoft)) issues.push(`Q${i + 1} wrong choice painted with the selection tint, not the error tint`);
    }
    const finishDisabled = await page.isDisabled('#q-finish');
    if (i < N - 1 && !finishDisabled) issues.push(`"Ver resultado" enabled after only ${i + 1} of ${N}`);
    if (hooks.afterCheck) await hooks.afterCheck(i);
  }
  const progress = (await page.locator('#q-progress-text').textContent()).replace(/\s+/g, ' ').trim();
  if (!progress.includes(`${N}${L.of}${N}`)) issues.push(`progress reads "${progress}" after all checks`);
  if (await page.isDisabled('#q-finish')) issues.push('"Ver resultado" still disabled after all checks');
  const domHits = (await snapshot(page)).filter((c) => c.verdict === L.right).length;
  return { domHits, issues };
}

async function finishAndCheck(page, rep, N, expected, label) {
  record(rep, `${label}: "Ver resultado" is enabled once every question is checked`, await page.isEnabled('#q-finish'));
  await page.click('#q-finish');
  const shown = await page.locator('#q-result').isVisible();
  record(rep, `${label}: result panel shows`, shown);
  const seal = (await page.locator('#q-result .q-seal__score').textContent()).replace(/\s+/g, '').trim();
  record(rep, `${label}: score reads ${expected}/${N}`, seal === `${expected}/${N}`, `shown "${seal}"`);
  const msg = (await page.locator('#q-msg').textContent()).trim();
  record(rep, `${label}: result has a message`, msg.length > 0);
}

async function deskFlow(page, rep, data, opts) {
  const N = data.questions.length;
  const shot = makeShot(page, rep, opts);
  const s0 = await snapshot(page);
  record(rep, `renders ${N} questions, each a fieldset with legend and a labelled radio group`,
    s0.length === N && s0.every((c) => c.legend && c.radios >= 3 && c.radiosInLabel),
    s0.map((c, i) => `Q${i + 1}:${c.legend ? 'legend' : 'no-legend'}/${c.radios}radios`).join(' '));
  record(rep, 'before any choice: no feedback, Comprobar disabled, nothing checked',
    s0.every((c) => !c.feedbackVisible && !c.checkEnabled && c.checked === 0));
  record(rep, 'before any choice: "Ver resultado" disabled', await page.isDisabled('#q-finish'));
  record(rep, 'rendered options are a permutation of the data options',
    s0.every((c, i) => sameMembers(c.texts, optionTexts(data.questions[i]))));

  // Run 1: alternate right and wrong choices.
  const run1 = await answerAll(page, data, (i) => (i % 2 === 0 ? 'right' : 'wrong'), {
    beforeCheck: async (i) => { if (i === 2) await shot('desk-question', '[data-q="2"]'); },
    afterCheck: async (i) => { if (i === 1) await shot('desk-feedback', '[data-q="1"]'); },
  });
  const expected1 = Math.ceil(N / 2);
  record(rep, 'run 1: feedback only after Comprobar; verdicts and explanations match the choice',
    run1.issues.length === 0, run1.issues.slice(0, 4).join('; '));
  record(rep, `run 1: DOM verdicts give ${expected1} correct`, run1.domHits === expected1, `DOM ${run1.domHits}`);
  await finishAndCheck(page, rep, N, expected1, 'run 1');
  await shot('desk-result', '#q-result');
  await shot('desk-full');

  const best1 = await page.locator('#q-best').evaluate((el) => ({ shown: !el.hidden && el.getClientRects().length > 0, text: el.textContent.replace(/\s+/g, ' ').trim() }));
  if (best1.shown) record(rep, 'best score shows this run', best1.text.includes(`${expected1}${L.of}${N}`), best1.text);
  else record(rep, 'best score line hidden (localStorage unavailable?)', false, 'best-score line not visible', 'WARN');

  // Reload resets everything.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-q]', { timeout: 6000 });
  const sReload = await snapshot(page);
  record(rep, 'reload gives a fresh quiz (no feedback, nothing checked, no result)',
    sReload.length === N && sReload.every((c) => !c.feedbackVisible && c.checked === 0 && !c.checkEnabled) &&
      !(await page.locator('#q-result').isVisible()) && (await page.isDisabled('#q-finish')));

  // Keyboard path on Q1: Space selects, Tab reaches Comprobar, Enter checks.
  await page.locator('[data-q="0"] input[type="radio"]').first().focus();
  const ring = await page.locator('[data-q="0"] label.opt').first().evaluate((el) => getComputedStyle(el).outlineStyle);
  record(rep, 'keyboard: focused option shows a focus ring', ring !== 'none', `outline-style ${ring}`);
  await page.keyboard.press('Space');
  const pickedText = await page.locator('[data-q="0"] input:checked').evaluate((el) => el.closest('label').querySelector('.opt__text').textContent.trim());
  const picked = data.questions[0].options.find((o) => o.text.trim() === pickedText);
  await page.keyboard.press('Tab');
  const onCheck = await page.evaluate(() => {
    const a = document.activeElement;
    return !!a && a.classList.contains('q-btn--check') && a.closest('[data-q="0"]') !== null;
  });
  record(rep, 'keyboard: Space selects an option and Tab reaches Comprobar', onCheck, onCheck ? '' : 'focus did not reach Comprobar');
  await page.keyboard.press('Enter');
  const kb = (await snapshot(page))[0];
  const kbOk = !!picked && kb.feedbackVisible && kb.verdict === (picked.correct ? L.right : L.wrong);
  record(rep, 'keyboard: Enter on Comprobar shows the verdict for the chosen option', kbOk, kb.verdict);

  // Run 2: Q1 keyboard result, every other question wrong.
  const kbHit = picked?.correct ? 1 : 0;
  const run2 = await answerAll(page, data, () => 'wrong', {}, 1);
  record(rep, 'run 2: feedback rules hold for the mouse path', run2.issues.length === 0, run2.issues.slice(0, 4).join('; '));
  const expected2 = kbHit;
  record(rep, `run 2: DOM verdicts give ${expected2} correct`, run2.domHits === expected2, `DOM ${run2.domHits}`);
  await finishAndCheck(page, rep, N, expected2, 'run 2');

  const best2 = await page.locator('#q-best').evaluate((el) => ({ shown: !el.hidden && el.getClientRects().length > 0, text: el.textContent.replace(/\s+/g, ' ').trim() }));
  const bestMax = Math.max(expected1, expected2);
  if (best2.shown) record(rep, 'best score keeps the highest run', best2.text.includes(`${bestMax}${L.of}${N}`), best2.text);

  // Retry resets and reshuffles.
  const ordersBefore = (await snapshot(page)).map((c) => c.texts.join('|'));
  await page.click('#q-retry');
  const sRetry = await snapshot(page);
  record(rep, 'retry hides the result, clears feedback and answers, disables "Ver resultado"',
    !(await page.locator('#q-result').isVisible()) && sRetry.every((c) => !c.feedbackVisible && c.checked === 0 && !c.checkEnabled) &&
      (await page.isDisabled('#q-finish')));
  const progress = (await page.locator('#q-progress-text').textContent()).replace(/\s+/g, ' ').trim();
  record(rep, 'retry resets the progress text', progress.includes(`0${L.of}${N}`), progress);
  const ordersAfter = sRetry.map((c) => c.texts.join('|'));
  const changed = ordersBefore.filter((v, i) => v !== ordersAfter[i]).length;
  record(rep, 'retry reshuffles the options', changed >= 1, `${changed} of ${N} questions reordered`);

  // Run 3: every answer right.
  const run3 = await answerAll(page, data, () => 'right');
  record(rep, 'run 3: feedback rules hold after retry', run3.issues.length === 0, run3.issues.slice(0, 4).join('; '));
  await finishAndCheck(page, rep, N, N, 'run 3');
}

async function phoneFlow(browser, rep, data, env, opts) {
  const N = data.questions.length;
  const { context, page, ok } = await openPage(browser, rep, PHONE, env);
  try {
    if (!ok) {
      record(rep, 'phone: questions render', false, 'no [data-q] card after load');
      return;
    }
    const shot = makeShot(page, rep, opts);
    const m = await page.evaluate(() => {
      const root = document.documentElement;
      const cards = [...document.querySelectorAll('[data-q]')].map((el) => Math.round(el.getBoundingClientRect().width));
      const touch = [...document.querySelectorAll('.opt, .q-btn')]
        .filter((el) => el.getClientRects().length && !el.hidden)
        .map((el) => Math.round(el.getBoundingClientRect().height));
      return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, cards, minTouch: Math.min(...touch) };
    });
    record(rep, 'phone 375px: no horizontal scroll', m.scrollWidth <= m.clientWidth, `scrollWidth ${m.scrollWidth} > ${m.clientWidth}`);
    record(rep, 'phone 375px: question cards fit the width', m.cards.every((w) => w <= m.clientWidth), m.cards.join(', '));
    record(rep, `phone 375px: touch targets >= ${TOUCH_MIN}px`, m.minTouch >= TOUCH_MIN, `smallest ${m.minTouch}px`);

    const run = await answerAll(page, data, (i) => (i % 2 === 1 ? 'wrong' : 'right'), {
      beforeCheck: async (i) => { if (i === 2) await shot('phone-question', '[data-q="2"]'); },
      afterCheck: async (i) => { if (i === 1) await shot('phone-feedback', '[data-q="1"]'); },
    });
    record(rep, 'phone: feedback rules hold', run.issues.length === 0, run.issues.slice(0, 4).join('; '));
    const expected = N - Math.floor(N / 2);
    await finishAndCheck(page, rep, N, expected, 'phone');
    await shot('phone-result', '#q-result');
    const m2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    record(rep, 'phone 375px: no horizontal scroll with the result shown', m2.sw <= m2.cw, `scrollWidth ${m2.sw} > ${m2.cw}`);
  } finally {
    await context.close();
  }
}

async function browserChecks(browser, rep, data, opts) {
  const env = { consoleErrors: [], pageErrors: [], failed: [], fonts: [] };
  const desk = await openPage(browser, rep, DESKTOP, env);
  record(rep, 'questions render from quiz-data (JS)', desk.ok, 'no [data-q] card after load');
  if (desk.ok) {
    try {
      await deskFlow(desk.page, rep, data, opts);
    } catch (err) {
      record(rep, 'desktop flow completes', false, firstLine(err));
    }
  }
  await desk.context.close();
  try {
    await phoneFlow(browser, rep, data, env, opts);
  } catch (err) {
    record(rep, 'phone flow completes', false, firstLine(err));
  }
  record(rep, 'no console errors or page errors', env.consoleErrors.length === 0 && env.pageErrors.length === 0,
    [...env.consoleErrors, ...env.pageErrors].slice(0, 3).join(' | '));
  record(rep, 'no failed local requests', env.failed.length === 0, env.failed.slice(0, 3).join(' | '));
  record(rep, 'Google Fonts loaded (offline is WARN only)', env.fonts.length === 0, `${env.fonts.length} font request(s) failed`, 'WARN');
}

function printReports(reports, opts) {
  let failTotal = 0;
  for (const rep of reports) {
    const fails = rep.checks.filter((c) => c.status === 'FAIL').length;
    const warns = rep.checks.filter((c) => c.status === 'WARN').length;
    const passes = rep.checks.filter((c) => c.status === 'PASS').length;
    failTotal += fails;
    const dist = Object.entries(rep.distribution).map(([l, c]) => `${l}${c}`).join(' ') || 'none';
    console.log(`${fails ? 'FAIL' : 'PASS'}  ${rep.name}  ${rep.questions} questions · new-block ${rep.newQuestions} · key positions ${dist} · ${passes} pass, ${fails} fail, ${warns} warn`);
    for (const c of rep.checks) {
      if (c.status !== 'PASS') console.log(`      ${c.status}  ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
    }
  }
  const passed = reports.filter((r) => r.checks.every((c) => c.status !== 'FAIL')).length;
  console.log(`\nSummary: ${passed}/${reports.length} quizzes PASS`);
  if (opts.shots) console.log(`Screenshots: ${opts.out}`);
  return failTotal;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const reports = [];
  const datas = new Map();
  for (const file of opts.files) {
    const rep = makeReport(file);
    reports.push(rep);
    if (!fs.existsSync(file)) {
      record(rep, 'file exists', false, file);
      continue;
    }
    datas.set(rep, staticChecks(rep, fs.readFileSync(file, 'utf8')));
  }

  let browser = null;
  try {
    browser = await chromium.launch({ executablePath: findChromium(), headless: true, args: ['--font-render-hinting=none', '--disable-gpu'] });
  } catch (err) {
    for (const rep of reports) record(rep, 'Chromium launches', false, firstLine(err));
  }
  if (browser) {
    for (const rep of reports) {
      const data = datas.get(rep);
      if (!data) {
        record(rep, 'browser checks skipped (static checks failed)', false, 'no usable quiz-data');
        continue;
      }
      try {
        L = langOf(rep.name);
        await browserChecks(browser, rep, data, opts);
      } catch (err) {
        record(rep, 'browser run completes', false, firstLine(err));
      }
    }
    await browser.close();
  }

  if (opts.json) console.log(JSON.stringify(reports, null, 2));
  else printReports(reports, opts);
  const failed = reports.some((r) => r.checks.some((c) => c.status === 'FAIL'));
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
