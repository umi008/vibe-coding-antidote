#!/usr/bin/env node
// Builds diapos.html from the src/ pieces. No dependencies.
//
//   node build.mjs              -> cover + agenda + every non-underscore slide file
//   node build.mjs --samples    -> also includes src/slides/_*.html (component samples)
//   node build.mjs --out <file> -> write somewhere else (default: diapos.html)
//   node build.mjs --linked     -> keep assets/ references instead of embedding them
//   node build.mjs --lang en    -> build only one language (es | en); default builds both
//
// Languages: Spanish sources live in src/ and build to ./diapos.html + ./quiz-sesion-N.html.
// English sources live in src/en/ (head.html, tail.html, slides/, quizzes/) and build to
// en/slides.html + en/quiz-session-N.html. The sprite and assets/ are shared.
//
// Quizzes: src/quizzes/quiz-sesion-N.html (linked sources) -> ./quiz-sesion-N.html (self-contained),
// built together with the deck unless --out / --files / --samples is used.
//   node build.mjs --quizzes-only -> rebuild only the quizzes (leaves diapos.html alone)
//
// By default the output is self-contained: assets/*.css, assets/*.js and the images referenced
// from assets/ are embedded, so diapos.html works when copied, emailed or opened in a previewer
// without its assets/ folder. (Google Fonts stay remote; offline falls back to system fonts.)
//
// Concatenation order: src/head.html, src/sprite.svg.html, src/slides/*.html (sorted by
// filename, underscore files last), src/tail.html.
//
// Exit code is non-zero when a slide lacks id / data-session / data-title, slide ids or
// any id attribute are duplicated, a data-goto target does not exist, or no slide is found.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const SLIDES_DIR = path.join(SRC, 'slides');
const VALID_SESSIONS = new Set(['0', '1', '2', '3', '4', '5']);
export const LANGS = {
  es: { src: SRC, out: ROOT, deck: 'diapos.html' },
  en: { src: path.join(SRC, 'en'), out: path.join(ROOT, 'en'), deck: 'slides.html' },
};

/** Lists slide files in build order. Underscore files (samples) go last and need `samples`. */
export function listSlideFiles(slidesDir = SLIDES_DIR, { samples = false } = {}) {
  if (!existsSync(slidesDir)) return [];
  const files = readdirSync(slidesDir).filter((f) => f.endsWith('.html'));
  const isSample = (f) => f.startsWith('_');
  return files
    .filter((f) => samples || !isSample(f))
    .sort((a, b) => (isSample(a) - isSample(b)) || (a < b ? -1 : a > b ? 1 : 0));
}

/** Parses an HTML attribute string into a plain object. */
export function parseAttrs(attrString) {
  const attrs = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(attrString))) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

const lineOf = (text, offset) => text.slice(0, offset).split('\n').length;

/**
 * Finds slides (elements whose class list contains the token "slide") in one file.
 * Returns { slides, errors, warnings } where each slide has id, session, block, title, line.
 */
export function parseSlideFile(html, file) {
  const slides = [];
  const errors = [];
  const warnings = [];
  const tagRe = /<([a-zA-Z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let m;
  while ((m = tagRe.exec(html))) {
    const [, tagName, attrString] = m;
    const attrs = parseAttrs(attrString);
    const classes = (attrs.class || '').split(/\s+/);
    if (!classes.includes('slide')) continue;
    const line = lineOf(html, m.index);
    const where = `${file}:${line}`;
    const slide = {
      tag: tagName.toLowerCase(),
      id: attrs.id || '',
      session: attrs['data-session'],
      block: attrs['data-block'],
      title: attrs['data-title'],
      file,
      line,
    };
    if (slide.tag !== 'section') errors.push(`${where} slide must be a <section class="slide"> (found <${slide.tag}>)`);
    if (!slide.id) errors.push(`${where} slide is missing id`);
    if (slide.session === undefined) errors.push(`${where} slide is missing data-session`);
    else if (!VALID_SESSIONS.has(slide.session)) errors.push(`${where} data-session="${slide.session}" must be 0-5 (0 = intro)`);
    if (!slide.title || !slide.title.trim()) errors.push(`${where} slide is missing data-title`);
    // repaso / fin slides intentionally show only the session in the chip
    if (slide.session && slide.session !== '0' && !slide.block && !/-(repaso|fin)$/.test(slide.id || '')) {
      warnings.push(`${where} session ${slide.session} slide has no data-block (the chip will show only the session)`);
    }
    slides.push(slide);
  }
  return { slides, errors, warnings };
}

/** Reports every id="..." that appears more than once across the given files (ids must be global). */
function duplicateIds(fileTexts) {
  const seen = new Map();
  const errors = [];
  for (const { file, text } of fileTexts) {
    const re = /\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(text))) {
      const id = m[1] ?? m[2];
      const where = `${file}:${lineOf(text, m.index)}`;
      if (seen.has(id)) errors.push(`${where} duplicate id "${id}" (first at ${seen.get(id)})`);
      else seen.set(id, where);
    }
  }
  return errors;
}

/** Validates the slide files and returns { errors, warnings, slides }. */
export function validateDeck(fileSlides) {
  const errors = [];
  const warnings = [];
  const slides = [];
  for (const { file, text } of fileSlides) {
    const parsed = parseSlideFile(text, file);
    errors.push(...parsed.errors);
    warnings.push(...parsed.warnings);
    slides.push(...parsed.slides);
  }
  if (slides.length === 0) errors.push('no slides found (expected <section class="slide"> elements in src/slides/*.html)');

  const seenSlideIds = new Map();
  for (const s of slides) {
    if (!s.id) continue;
    if (seenSlideIds.has(s.id)) errors.push(`${s.file}:${s.line} duplicate slide id "${s.id}" (first at ${seenSlideIds.get(s.id)})`);
    else seenSlideIds.set(s.id, `${s.file}:${s.line}`);
  }

  // data-goto targets: a slide id (error when missing), or "session:N" (resolved to the first
  // slide of session N; a warning while that session has no slides in this build, e.g. intro only).
  const sessionsInBuild = new Set(slides.map((s) => s.session));
  const gotoRe = /data-goto\s*=\s*"([^"]*)"/g;
  for (const { file, text } of fileSlides) {
    let m;
    while ((m = gotoRe.exec(text))) {
      const target = m[1];
      const where = `${file}:${lineOf(text, m.index)}`;
      const session = /^session:([0-5])$/.exec(target);
      if (session) {
        if (!sessionsInBuild.has(session[1])) warnings.push(`${where} data-goto="${target}": session ${session[1]} has no slides in this build yet`);
      } else if (!seenSlideIds.has(target)) {
        errors.push(`${where} data-goto="${target}" does not match any slide id (or session:0-5)`);
      }
    }
  }
  return { errors, warnings, slides };
}

/** Builds the full deck HTML string. Pure except for reading src/. */
export function buildDeck({ samples = false, root = ROOT, onlyFiles = null, srcDir = path.join(root, 'src') } = {}) {
  const slidesDir = path.join(srcDir, 'slides');
  const rel = (p) => path.relative(root, p).split(path.sep).join('/');
  const head = readFileSync(path.join(srcDir, 'head.html'), 'utf8');
  // The icon sprite is shared: a language folder without its own sprite uses src/sprite.svg.html.
  const spriteFile = [path.join(srcDir, 'sprite.svg.html'), path.join(root, 'src', 'sprite.svg.html')].find((f) => existsSync(f));
  const sprite = spriteFile ? readFileSync(spriteFile, 'utf8') : '';
  const tail = readFileSync(path.join(srcDir, 'tail.html'), 'utf8');
  const files = listSlideFiles(slidesDir, { samples }).filter((f) => !onlyFiles || onlyFiles.includes(f));
  const fileSlides = files.map((f) => ({ file: rel(path.join(slidesDir, f)), text: readFileSync(path.join(slidesDir, f), 'utf8') }));

  const { errors, warnings, slides } = validateDeck(fileSlides);
  const parts = [head, sprite, ...fileSlides.map((f) => f.text), tail];
  const html = parts.join('\n');
  // Ids must be unique across the whole document (shell, sprite and every slide file).
  errors.push(...duplicateIds([{ file: 'src/head.html', text: head }, { file: 'src/sprite.svg.html', text: sprite }, ...fileSlides, { file: 'src/tail.html', text: tail }]));
  const fileCounts = fileSlides.map((f) => ({ file: f.file, slides: parseSlideFile(f.text, f.file).slides.length }));
  return { html, files: fileCounts, slides, errors, warnings };
}

const IMAGE_MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

/** Embeds assets/ CSS, JS and images into the HTML. Throws when a referenced asset is missing. */
export function inlineAssets(html, root = ROOT) {
  const read = (rel) => {
    const file = path.join(root, rel);
    if (!existsSync(file)) throw new Error(`cannot inline missing asset: ${rel}`);
    return file;
  };
  return html
    .replace(/<link\s+rel="stylesheet"\s+href="(assets\/[^"]+\.css)"\s*\/?>/g, (_, rel) =>
      `<style>\n${readFileSync(read(rel), 'utf8').replace(/<\/style/gi, '<\\/style')}\n</style>`)
    .replace(/<script\s+src="(assets\/[^"]+\.js)"\s*><\/script>/g, (_, rel) =>
      `<script>\n${readFileSync(read(rel), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`)
    .replace(/(src|href)="(assets\/[^"]+\.(?:png|jpe?g|gif|webp|svg))"/gi, (_, attr, rel) => {
      const mime = IMAGE_MIME[path.extname(rel).toLowerCase()];
      return `${attr}="data:${mime};base64,${readFileSync(read(rel)).toString('base64')}"`;
    });
}

/** Writes <out>/quiz-*.html from <src>/quizzes/ (embedding assets unless `linked`). */
function buildQuizzes({ linked = false, lang = LANGS.es } = {}) {
  const dir = path.join(lang.src, 'quizzes');
  if (!existsSync(dir)) return;
  mkdirSync(lang.out, { recursive: true });
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.html')).sort()) {
    const html = readFileSync(path.join(dir, f), 'utf8');
    const out = linked ? html : inlineAssets(html);
    const file = path.join(lang.out, f);
    writeFileSync(file, out, 'utf8');
    console.log(`Wrote ${path.relative(ROOT, file)} (${Buffer.byteLength(out)} bytes)`);
  }
}

function main(argv) {
  const langIdx = argv.indexOf('--lang');
  const requested = langIdx >= 0 ? [argv[langIdx + 1]] : Object.keys(LANGS).filter((k) => existsSync(path.join(LANGS[k].src, 'head.html')));
  for (const code of requested) {
    if (!LANGS[code]) { console.error(`Unknown --lang "${code}" (use ${Object.keys(LANGS).join(' | ')})`); process.exit(1); }
    if (requested.length > 1) console.log(`
== ${code} ==`);
    buildLang(argv, LANGS[code]);
  }
}

function buildLang(argv, lang) {
  if (argv.includes('--quizzes-only')) {
    buildQuizzes({ linked: argv.includes('--linked'), lang });
    return;
  }
  const samples = argv.includes('--samples');
  const outIdx = argv.indexOf('--out');
  const outFile = outIdx >= 0 ? path.resolve(argv[outIdx + 1]) : path.join(lang.out, lang.deck);
  // --files a.html,b.html : build only those slide files (parallel writers use this with a private --out)
  const filesIdx = argv.indexOf('--files');
  const onlyFiles = filesIdx >= 0 ? argv[filesIdx + 1].split(',').map((s) => s.trim()).filter(Boolean) : null;
  const result = buildDeck({ samples, onlyFiles, srcDir: lang.src });
  if (!argv.includes('--linked') && !result.errors.length) result.html = inlineAssets(result.html);

  for (const f of result.files) console.log(`${String(f.slides).padStart(3)} slide(s)  ${f.file}`);
  console.log(`Total: ${result.slides.length} slide(s)${samples ? ' (samples included)' : ''}`);
  for (const w of result.warnings) console.warn(`WARN  ${w}`);
  if (result.errors.length) {
    for (const e of result.errors) console.error(`ERROR ${e}`);
    console.error(`Build failed with ${result.errors.length} error(s); ${lang.deck} not written.`);
    process.exit(1);
  }
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, result.html, 'utf8');
  console.log(`Wrote ${path.relative(process.cwd(), outFile) || outFile} (${Buffer.byteLength(result.html)} bytes)`);

  if (outIdx < 0 && !onlyFiles && !samples) buildQuizzes({ linked: argv.includes('--linked'), lang });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
