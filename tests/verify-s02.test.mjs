// Contract tests for S02 (M001): craft pass whole-page — ordine sezioni, gerarchia,
// alt-policy regression guard, stringhe vietate, integrità del backup README_old.md.
// Zero dipendenze npm: solo node:test + node:fs. Esegui con: node --test tests/verify-s02.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = readFileSync(path.join(root, 'README.md'), 'utf8');

const imgTags = (text) => text.match(/<img[^>]*>/gi) || [];
const altOf = (tag) => (tag.match(/alt\s*=\s*"([^"]*)"/i) || [])[1] ?? '';

test('ordine sezioni: About Me prima di Tech Stack, Tech Stack prima di GitHub Activity', () => {
  const iAbout = readme.indexOf('About Me');
  const iStack = readme.indexOf('Tech Stack');
  const iActivity = readme.indexOf('GitHub Activity');
  assert.ok(iAbout !== -1, 'check ordine sezioni: heading "About Me" non trovato nel README');
  assert.ok(iStack !== -1, 'check ordine sezioni: heading "Tech Stack" non trovato nel README');
  assert.ok(iActivity !== -1, 'check ordine sezioni: heading "GitHub Activity" non trovato nel README');
  assert.ok(iAbout < iStack, 'check ordine sezioni: "About Me" deve precedere "Tech Stack"');
  assert.ok(iStack < iActivity, 'check ordine sezioni: "Tech Stack" deve precedere "GitHub Activity"');
});

test('badge LinkedIn: il badge finale è posizionato dopo la sezione GitHub Activity', () => {
  const iActivity = readme.indexOf('GitHub Activity');
  const iLinkedIn = readme.indexOf('alt="LinkedIn"');
  assert.ok(iActivity !== -1, 'check badge LinkedIn: sezione "GitHub Activity" non localizzabile');
  assert.ok(iLinkedIn !== -1, 'check badge LinkedIn: badge alt="LinkedIn" non trovato nel README');
  assert.ok(iLinkedIn > iActivity, 'check badge LinkedIn: il badge LinkedIn deve stare dopo la sezione GitHub Activity');
});

test('banner: ./assets/banner.svg è la prima img del README', () => {
  const imgs = imgTags(readme);
  assert.ok(imgs.length > 0, 'check banner: nessun tag <img> trovato nel README');
  const firstBannerIdx = readme.indexOf('<img src="./assets/banner.svg"');
  assert.ok(firstBannerIdx !== -1, 'check banner: img ./assets/banner.svg non trovata nel README');
  for (const tag of imgs) {
    if (tag.includes('./assets/banner.svg')) continue;
    assert.ok(readme.indexOf(tag) > firstBannerIdx, `check banner: img non-banner prima del banner: ${tag}`);
  }
});

test('gerarchia: esattamente 3 heading ### (About Me, Tech Stack, GitHub Activity) e un solo h2', () => {
  const h3s = readme.match(/^### .*$/gm) || [];
  assert.equal(h3s.length, 3, `check gerarchia: attesi 3 heading ###, trovati ${h3s.length}: ${JSON.stringify(h3s)}`);
  for (const expected of ['About Me', 'Tech Stack', 'GitHub Activity']) {
    assert.ok(
      h3s.some((h) => h.includes(expected)),
      `check gerarchia: heading ### "${expected}" mancante tra gli h3 presenti: ${JSON.stringify(h3s)}`,
    );
  }
  const h2s = readme.match(/<h2[^>]*>/gi) || [];
  assert.equal(h2s.length, 1, `check gerarchia: atteso 1 <h2> nel header, trovati ${h2s.length}`);
  assert.ok(!/<h1[^>]*>/i.test(readme), 'check gerarchia: <h1> non consentito — il nome vive nel banner SVG');
});

test('ritmo: ogni separatore fra le 3 sezioni è un singolo <br> (nessun <br><br>)', () => {
  assert.ok(!readme.includes('<br><br>'), 'check ritmo: sequenza <br><br> presente — il ritmo delle sezioni non è uniformato');
  // Un <br> isolato dopo ogni separatore di sezione (header, About Me, Tech Stack, Activity).
  const brCount = (readme.match(/<br>/g) || []).length;
  assert.ok(brCount >= 4, `check ritmo: separatari <br> insufficienti (${brCount}), attesa almeno 4`);
});

test('alt-policy (regression guard): ogni <img> ha alt non vuoto', () => {
  const imgs = imgTags(readme);
  assert.ok(imgs.length > 0, 'check alt: nessun tag <img> trovato nel README');
  for (const tag of imgs) {
    const alt = altOf(tag);
    assert.ok(alt && alt.trim().length > 0, `check alt: alt vuoto o mancante in: ${tag}`);
  }
});

test('forbidden: assenti capsule-render, wordmark, TODO e TBD nel README.md', () => {
  for (const bad of ['capsule-render', 'wordmark', 'TODO', 'TBD']) {
    assert.ok(!readme.includes(bad), `check forbidden: stringa vietata presente nel README: ${bad}`);
  }
});

test('backup intatto: README_old.md esiste con i marker del backup originale e senza il banner nuovo', () => {
  const oldPath = path.join(root, 'README_old.md');
  assert.ok(existsSync(oldPath), 'check backup: README_old.md non esiste su disco');
  const old = readFileSync(oldPath, 'utf8');
  // Marker specifici del backup (il README_old non contiene capsule-render):
  assert.ok(old.includes('rahuldkjain'), 'check backup: README_old.md privo del marker rahuldkjain — backup presumibilmente toccato');
  assert.ok(old.includes('github-readme-stats'), 'check backup: README_old.md privo del marker github-readme-stats — backup presumibilmente toccato');
  // Il backup non deve essere stato sovrascritto con la nuova pagina.
  assert.ok(!old.includes('./assets/banner.svg'), 'check backup: README_old.md contiene il banner nuovo — backup sovrascritto');
});
