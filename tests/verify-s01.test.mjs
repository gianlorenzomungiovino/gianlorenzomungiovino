// Contract tests for S01 (M001): banner custom + tech stack a 14 icone.
// Zero dipendenze npm: solo node:test + node:fs. Esegui con: node --test tests/verify-s01.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(path.join(root, 'README.md'), 'utf8');

// Ordine approvato delle 14 icone (icone AI in primo gruppo).
const EXPECTED_ALTS = [
  'llama.cpp',
  'Qdrant',
  'Model Context Protocol',
  'GSD',
  'Claude Code',
  'LangGraph',
  'FastAPI',
  'Python',
  'TypeScript',
  'JavaScript',
  'React',
  'Node.js',
  'PostgreSQL',
  'Docker',
];

const imgTags = (text) => text.match(/<img[^>]*>/gi) || [];
const altOf = (tag) => (tag.match(/alt\s*=\s*"([^"]*)"/i) || [])[1] ?? '';

test('banner: README usa ./assets/banner.svg e non contiene capsule-render', () => {
  assert.ok(readme.includes('./assets/banner.svg'), 'check banner: ./assets/banner.svg non trovato nel README');
  assert.ok(!readme.includes('capsule-render'), 'check banner: riferimento a capsule-render ancora presente nel README');
});

test('alt: ogni tag <img> del README ha attributo alt non vuoto', () => {
  const imgs = imgTags(readme);
  assert.ok(imgs.length > 0, 'check alt: nessun tag <img> trovato nel README');
  for (const tag of imgs) {
    const alt = altOf(tag);
    assert.ok(alt && alt.trim().length > 0, `check alt: alt vuoto o mancante in: ${tag}`);
  }
});

test('stack: esattamente 14 icone con gli alt approvati nell\'ordine', () => {
  const start = readme.indexOf('Tech Stack');
  const end = readme.indexOf('GitHub Activity');
  assert.ok(start !== -1 && end !== -1 && end > start, 'check stack: sezioni Tech Stack / GitHub Activity non localizzabili');
  const stackAlts = imgTags(readme.slice(start, end)).map(altOf);
  assert.equal(stackAlts.length, 14, `check stack: numero di icone errato — attesa 14, trovato ${stackAlts.length}`);
  EXPECTED_ALTS.forEach((expected, i) => {
    assert.equal(stackAlts[i], expected, `check stack: posizione ${i + 1} — attesa alt="${expected}", trovato alt="${stackAlts[i]}"`);
  });
});

test('stack: ogni icona ha width=40 height=40 e il link ha target/_blank rel=noreferrer', () => {
  const start = readme.indexOf('Tech Stack');
  const end = readme.indexOf('GitHub Activity');
  const stackSection = readme.slice(start, end);
  const anchors = stackSection.match(/<a [^>]*>/gi) || [];
  assert.equal(anchors.length, 14, `check stack: numero di <a> errato — attesa 14, trovato ${anchors.length}`);
  for (const anchor of anchors) {
    assert.match(anchor, /target\s*=\s*"_blank"/i, `check stack: <a> senza target="_blank": ${anchor}`);
    assert.match(anchor, /rel\s*=\s*"noreferrer"/i, `check stack: <a> senza rel="noreferrer": ${anchor}`);
  }
  for (const tag of imgTags(stackSection)) {
    assert.match(tag, /width\s*=\s*"?40"?/i, `check stack: <img> senza width=40: ${tag}`);
    assert.match(tag, /height\s*=\s*"?40"?/i, `check stack: <img> senza height=40: ${tag}`);
  }
});

test('forbidden: assenti HTML5, CSS3, Express, Git e la stringa wordmark', () => {
  const lowered = readme.toLowerCase();
  for (const bad of ['alt="html5"', 'alt="css3"', 'alt="express"', 'alt="git"', 'wordmark', 'expressjs', 'git-scm']) {
    assert.ok(!lowered.includes(bad), `check forbidden: pattern vietato presente nel README: ${bad}`);
  }
});

test('banner asset: assets/banner.svg esiste, contiene <style e non contiene <script', () => {
  const bannerPath = path.join(root, 'assets', 'banner.svg');
  assert.ok(existsSync(bannerPath), 'check banner asset: assets/banner.svg non esiste su disco');
  const svg = readFileSync(bannerPath, 'utf8');
  assert.ok(svg.includes('<style'), 'check banner asset: banner.svg privo di <style> (animazioni/fallback mancanti)');
  assert.ok(!svg.includes('<script'), 'check banner asset: banner.svg contiene <script — non consentito');
});

test('asset locali: langchain-logo.png e banner.svg esistono su disco', () => {
  assert.ok(existsSync(path.join(root, 'assets', 'langchain-logo.png')), 'check asset: assets/langchain-logo.png non esiste su disco');
  assert.ok(existsSync(path.join(root, 'assets', 'banner.svg')), 'check asset: assets/banner.svg non esiste su disco');
});

test('sezioni intatte: About Me, Tech Stack, GitHub Activity e badge LinkedIn presenti', () => {
  for (const section of ['About Me', 'Tech Stack', 'GitHub Activity', 'LinkedIn']) {
    assert.ok(readme.includes(section), `check sezioni: "${section}" non più presente nel README`);
  }
});