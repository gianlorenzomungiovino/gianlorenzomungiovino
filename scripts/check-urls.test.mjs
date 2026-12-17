// check-urls.test.mjs — regression tests for scripts/check-urls.mjs.
// node:test + injected fetchImpl: no network, no npm dependencies.
//
// Usage: node --test scripts/check-urls.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { extractUrls, checkUrl, isAntiBotBlock } from "./check-urls.mjs";

const README_FIXTURE = `
<a href="mailto:a@b.com"><img src="https://img.shields.io/badge/Email-D44638?logo=gail&style=for-the-badge" alt="Email"></a>
<img src="./assets/banner.svg" alt="banner">
[Node.js](https://nodejs.org/) e [React](https://react.dev/), Python su https://www.python.org.
`;

test("extractUrls: finds src/href https URLs and generic sweep", () => {
  const urls = extractUrls(README_FIXTURE);
  assert.ok(urls.includes("https://img.shields.io/badge/Email-D44638?logo=gail&style=for-the-badge"));
  assert.ok(urls.includes("https://nodejs.org/"));
  assert.ok(urls.includes("https://react.dev/"));
  assert.ok(urls.includes("https://www.python.org"));
});

test("extractUrls: excludes mailto, local assets, and dedupes", () => {
  const urls = extractUrls(README_FIXTURE);
  assert.ok(!urls.some((u) => u.startsWith("mailto:")));
  assert.ok(!urls.some((u) => u.startsWith("./assets")));
  assert.equal(new Set(urls).size, urls.length);
});

test("extractUrls: empty/URL-free input yields no URLs", () => {
  assert.deepEqual(extractUrls("# Solo testo\nmailto:x@y.z"), []);
});

test("checkUrl: HEAD 200 is returned untouched, single request", () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push({ url, opts });
    return { status: 200, ok: true };
  };
  return checkUrl("https://example.com/x", { fetchImpl }).then((res) => {
    assert.equal(res.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].opts.method, "HEAD");
    assert.equal(calls[0].opts.redirect, "follow");
    assert.ok(calls[0].opts.headers["User-Agent"].includes("Mozilla"));
    assert.ok(calls[0].opts.signal instanceof AbortSignal);
  });
});

test("checkUrl: HEAD 405 falls back to GET", async () => {
  const methods = [];
  const fetchImpl = async (_url, opts) => {
    methods.push(opts.method);
    return opts.method === "HEAD" ? { status: 405, ok: false } : { status: 200, ok: true };
  };
  const res = await checkUrl("https://example.com/x", { fetchImpl });
  assert.deepEqual(methods, ["HEAD", "GET"]);
  assert.ok(res.ok);
});

test("checkUrl: HEAD 501 falls back to GET", async () => {
  const methods = [];
  const fetchImpl = async (_url, opts) => {
    methods.push(opts.method);
    return opts.method === "HEAD" ? { status: 501, ok: false } : { status: 204, ok: true };
  };
  const res = await checkUrl("https://example.com/x", { fetchImpl });
  assert.deepEqual(methods, ["HEAD", "GET"]);
  assert.ok(res.ok);
});

test("checkUrl: non-2xx HEAD is surfaced with its status (404 must not be silenced)", async () => {
  const res = await checkUrl("https://example.com/missing", {
    fetchImpl: async () => ({ status: 404, ok: false }),
  });
  assert.equal(res.ok, false);
  assert.equal(res.status, 404);
});

test("checkUrl: transport error (connection loss) bubbles up to the caller", async () => {
  await assert.rejects(
    () =>
      checkUrl("https://unreachable.test/x", {
        fetchImpl: async () => {
          throw new TypeError("fetch failed");
        },
      }),
    /fetch failed/,
  );
});

test("isAntiBotBlock: linkedin.com 999 is WARN, any other host/status is not", () => {
  assert.equal(isAntiBotBlock("https://www.linkedin.com/in/x", 999), true);
  assert.equal(isAntiBotBlock("https://linkedin.com/in/x", 999), true);
  // same status on another host must still be a hard failure
  assert.equal(isAntiBotBlock("https://example.com/x", 999), false);
  // same host but a real status must not be masked
  assert.equal(isAntiBotBlock("https://www.linkedin.com/in/x", 404), false);
  // lookalike suffix must not match
  assert.equal(isAntiBotBlock("https://evil-linkedin.com/x", 999), false);
});