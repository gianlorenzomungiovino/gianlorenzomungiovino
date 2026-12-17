// check-urls.mjs — zero-dependency pre-push integration gate: HEAD 200 on every
// external https:// URL in README.md (src= / href= of img/a, plus a generic
// https:// sweep so nothing escapes). Node 18+ with global fetch, no npm deps.
// Read-only: never modifies README.md, never pushes. Re-runnable as a gate.
//
// Usage: node scripts/check-urls.mjs

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const README_PATH = join(ROOT, "README.md");

/** Browser-like UA to avoid 403s from shields.io / CDN WAFs. */
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Extract every unique https:// URL from markdown:
 *  1. src=/href= attributes of img/a tags
 *  2. a generic sweep for any remaining https:// token (strips trailing punctuation)
 * mailto: and other schemes are intentionally excluded.
 */
export function extractUrls(markdown) {
  const urls = new Set();
  const attrRe = /(?:src|href)\s*=\s*"(https:\/\/[^"]+)"/gi;
  for (const m of markdown.matchAll(attrRe)) urls.add(m[1]);
  const genericRe = /https:\/\/[^\s"'<>()\]]+/g;
  for (const m of markdown.matchAll(genericRe)) {
    urls.add(m[0].replace(/[.,;:!?]+$/, ""));
  }
  return [...urls];
}

/**
 * Probe one URL: HEAD first (redirect-followed), fall back to GET when the
 * endpoint does not support HEAD (405/501). Returns the final Response.
 * Any transport error (DNS, timeout, connection loss) is thrown to the caller.
 */
export async function checkUrl(url, { timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = fetch } = {}) {
  const headers = { "User-Agent": USER_AGENT };
  const options = { redirect: "follow", headers, signal: AbortSignal.timeout(timeoutMs) };
  let res = await fetchImpl(url, { method: "HEAD", ...options });
  if (res.status === 405 || res.status === 501) {
    res = await fetchImpl(url, { method: "GET", ...options });
  }
  return res;
}

/**
 * Known anti-bot false negatives: linkedin.com answers HTTP 999 to any
 * unauthenticated client regardless of method (verified empirically: HEAD 405,
 * profile GET 999, root GET 200). Such a URL is valid; the 999 is a bot block,
 * not a dead link, so it is surfaced as WARN instead of a hard failure.
 */
export function isAntiBotBlock(url, status) {
  return status === 999 && /(^|\.)linkedin\.com$/.test(new URL(url).hostname);
}

async function main() {
  const markdown = readFileSync(README_PATH, "utf8");
  const urls = extractUrls(markdown);
  if (urls.length === 0) {
    console.error("FAIL: no https:// URLs found in README.md");
    process.exit(1);
  }
  console.log(`check-urls: probing ${urls.length} unique https:// URLs (HEAD, GET fallback)`);
  const failures = [];
  const warnings = [];
  for (const url of urls) {
    try {
      const res = await checkUrl(url);
      if (res.ok) {
        console.log(`OK  ${res.status}  ${url}`);
      } else if (isAntiBotBlock(url, res.status)) {
        console.log(`WARN ${res.status}  ${url} (known anti-bot block, link presumed valid)`);
        warnings.push({ url, status: res.status });
      } else {
        console.log(`BAD ${res.status}  ${url}`);
        failures.push({ url, status: res.status, error: null });
      }
    } catch (err) {
      const reason = err?.name === "TimeoutError" ? "timeout" : String(err?.message ?? err);
      console.log(`ERR ------  ${url} (${reason})`);
      failures.push({ url, status: null, error: reason });
    }
  }
  if (failures.length > 0) {
    console.error(`\ncheck-urls: ${failures.length} URL(s) FAILED — fix README.md before pushing:`);
    for (const f of failures) {
      console.error(`  ${f.url} -> ${f.status ?? f.error}`);
    }
    process.exit(1);
  }
  const okCount = urls.length - failures.length - warnings.length;
  console.log(`check-urls: ${okCount} OK, ${warnings.length} warn, ${urls.length} probed`);
  for (const w of warnings) {
    console.log(`  WARN ${w.url} -> ${w.status} (anti-bot; review manually)`);
  }
}

// CLI guard so the module can be imported by tests without probing the network.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}