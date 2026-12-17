// build-preview.mjs — zero-dependency pre-push HTML preview of README.md.
// Renders the README subset-of-markdown into a GitHub-style approximation
// with two full panels: theme-dark and theme-light. Local review artifact
// only; never committed (see .gitignore). No push is performed by this script.
//
// Usage: node scripts/build-preview.mjs

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const README_PATH = join(ROOT, "README.md");
const OUTPUT_PATH = join(ROOT, "preview.html");

/** Apply the inline markdown subset used by this README: links, bold, italic. */
export function renderInline(text) {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

/**
 * Convert the markdown subset actually used in README.md:
 *  - ATX headings (#..######) -> <h1>..<h6>
 *  - "- " list items -> grouped <ul><li>
 *  - lines starting with "<" (raw inline HTML) -> passed through unchanged
 *    (banner, badge anchors, activity <table>, <br>, <i>, &nbsp; entities)
 *  - everything else -> <p>
 */
export function renderMarkdown(md) {
  const out = [];
  let listOpen = false;
  const closeList = () => {
    if (listOpen) {
      out.push("</ul>");
      listOpen = false;
    }
  };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      closeList();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      closeList();
      const level = Math.min(heading[1].length, 6);
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }
    if (line.startsWith("- ")) {
      if (!listOpen) {
        out.push("<ul>");
        listOpen = true;
      }
      out.push(`<li>${renderInline(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    if (line.startsWith("<")) {
      // Raw inline HTML (banner, <div align>, <br>, <table>, ...) passes through.
      out.push(raw);
      continue;
    }
    out.push(`<p>${renderInline(line)}</p>`);
  }
  closeList();
  return out.join("\n");
}

const CSS = `
  body { margin: 0; background: #6e7796; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.5; }
  .panel { max-width: 1012px; margin: 24px auto; padding: 32px; border-radius: 6px; }
  .theme-dark { background: #0d1117; color: #e6edf3; }
  .theme-light { background: #ffffff; color: #1f2328; }
  .panel h1, .panel h2, .panel h3 { margin-top: 24px; margin-bottom: 16px; font-weight: 600; }
  .panel h2, .panel h3 { padding-bottom: .3em; border-bottom: 1px solid; }
  .theme-dark h2, .theme-dark h3 { border-bottom-color: #3d444d; }
  .theme-light h2, .theme-light h3 { border-bottom-color: #d1d9e0; }
  .panel img { max-width: 100%; }
  .panel table { border-spacing: 0; border-collapse: collapse; }
  .panel td { border: none; padding: 0; }
  .panel a { color: #2f81f7; text-decoration: none; }
  .panel a:hover { text-decoration: underline; }
  .theme-tag { font-weight: 700; letter-spacing: .05em; text-transform: uppercase; font-size: 12px; opacity: .7; margin-bottom: 8px; }
`;

/** Wrap rendered README HTML in the two-panel dark+light preview document. */
export function buildPage(bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>README preview — dark + light</title>
<style>
${CSS}
</style>
</head>
<body>
<section class="panel theme-dark" id="dark">
<div class="theme-tag">Dark — GitHub dark palette</div>
${bodyHtml}
</section>
<section class="panel theme-light" id="light">
<div class="theme-tag">Light — GitHub light palette</div>
${bodyHtml}
</section>
</body>
</html>
`;
}

/** Read README.md with an explicit, actionable error when it is missing. */
export function loadReadme(path) {
  if (!existsSync(path)) {
    throw new Error(`README.md not found at ${path} — run "node scripts/build-preview.mjs" from the repository root.`);
  }
  return readFileSync(path, "utf8");
}

export function main() {
  const md = loadReadme(README_PATH); // throws with clear message -> caught below
  const html = buildPage(renderMarkdown(md));
  writeFileSync(OUTPUT_PATH, html, "utf8");
  console.log(`build-preview: wrote ${OUTPUT_PATH} (${html.length} bytes, dark+light panels)`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    main();
  } catch (err) {
    console.error(`build-preview: ${err.message}`);
    process.exit(1);
  }
}