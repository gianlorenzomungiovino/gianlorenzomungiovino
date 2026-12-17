// Negative + boundary tests for scripts/build-preview.mjs (node:test, zero deps).
// Run: node --test scripts/build-preview.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { renderMarkdown, renderInline, buildPage, loadReadme } from "./build-preview.mjs";

test("renders ATX ### heading as h3 with GitHub-like markup", () => {
  const html = renderMarkdown("### 🛠️ Tech Stack");
  assert.equal(html, "<h3>🛠️ Tech Stack</h3>");
});

test("groups consecutive dash list items into a single ul with bold and links", () => {
  const md = [
    "- 🔭 Building **local LLMs**",
    "- 💬 See [GSD](https://github.com/open-gsd/gsd-pi)",
    "",
    "plain text after list",
  ].join("\n");
  const html = renderMarkdown(md);
  assert.match(html, /<ul>/);
  assert.match(html, /<li>🔭 Building <strong>local LLMs<\/strong><\/li>/);
  assert.match(html, /<li>💬 See <a href="https:\/\/github\.com\/open-gsd\/gsd-pi"[^>]*>GSD<\/a><\/li>/);
  assert.match(html, /<\/ul>/);
  assert.match(html, /<p>plain text after list<\/p>/);
});

test("passes raw HTML lines (banner, div, br, table) through unchanged", () => {
  const md = '<div align="center">\n<img src="./assets/banner.svg" alt="banner" />\n</div>\n<br>';
  const html = renderMarkdown(md);
  assert.ok(html.includes('<img src="./assets/banner.svg" alt="banner" />'));
  assert.ok(html.includes("<br>"));
  assert.ok(html.includes('<div align="center">'));
});

test("boundary: empty input renders nothing and opens no ul", () => {
  assert.equal(renderMarkdown(""), "");
  assert.equal(renderMarkdown("\n\n  \n"), "");
});

test("boundary: bold marker without close is left as-is", () => {
  assert.equal(renderInline("broken **bold"), "broken **bold");
});

test("error path: loadReadme throws actionable error for missing README", () => {
  const missing = join("definitely", "not", "here", "README.md");
  assert.throws(() => loadReadme(missing), /README\.md not found at/);
});

test("buildPage emits both theme markers and renders the body twice", () => {
  const page = buildPage("<p>hello</p>");
  assert.match(page, /class="panel theme-dark"/);
  assert.match(page, /class="panel theme-light"/);
  assert.match(page, /background: #0d1117/);
  assert.match(page, /background: #ffffff/);
  const occurrences = page.split("<p>hello</p>").length - 1;
  assert.equal(occurrences, 2, "README body must be rendered once per theme panel");
});