import test from "node:test";
import assert from "node:assert/strict";
import {
  extractArticleMetadata,
  isPublicAddress,
  validateArticleUrl,
  verifyArticlePages
} from "../features/article-verification.js";

test("article retrieval blocks private, loopback, link-local and reserved IPv4 ranges", () => {
  for (const address of [
    "0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1",
    "169.254.169.254", "172.16.0.1", "192.168.1.1",
    "198.18.0.1", "224.0.0.1", "255.255.255.255"
  ]) assert.equal(isPublicAddress(address), false, address);
  assert.equal(isPublicAddress("1.1.1.1"), true);
  assert.equal(isPublicAddress("8.8.8.8"), true);
});

test("article retrieval allows global IPv6 only and blocks special-use ranges", () => {
  for (const address of [
    "::1", "fc00::1", "fe80::1", "ff02::1",
    "2001:db8::1", "2002::1", "3fff::1",
    "::ffff:127.0.0.1"
  ]) assert.equal(isPublicAddress(address), false, address);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
  assert.equal(isPublicAddress("2001:4860:4860::8888"), true);
});

test("publisher URL validation requires HTTPS, public hostnames and standard ports", () => {
  assert.equal(validateArticleUrl("https://example.com/story").ok, true);
  for (const url of [
    "http://example.com/story",
    "file:///etc/passwd",
    "https://localhost/story",
    "https://internal.local/story",
    "https://127.0.0.1/story",
    "https://user:pass@example.com/story",
    "https://example.com:8443/story"
  ]) assert.equal(validateArticleUrl(url).ok, false, url);
});

test("publisher metadata extracts headline, publication date and readable article text", () => {
  const html = `<!doctype html><html><head>
    <title>Fallback title</title>
    <meta property="og:title" content="New AI research breakthrough">
    <meta property="article:published_time" content="2026-12-04T09:30:00Z">
    </head><body><nav>Navigation that must be removed</nav>
    <article><h1>New AI research breakthrough</h1>
    <p>${"Scientists report a carefully measured research development. ".repeat(8)}</p>
    <script>ignoreThisSecret()</script></article></body></html>`;
  const result = extractArticleMetadata(html);
  assert.equal(result.title, "New AI research breakthrough");
  assert.equal(result.publishedAt, "2026-12-04T09:30:00Z");
  assert.match(result.text, /Scientists report/);
  assert.doesNotMatch(result.text, /Navigation|ignoreThisSecret/);
});

test("unsafe and non-HTTPS links are never fetched or labelled as verified", async () => {
  const results = await verifyArticlePages([
    { title: "Local metadata endpoint", url: "http://127.0.0.1/latest" },
    { title: "Internal metadata endpoint", url: "https://metadata.google.internal/" }
  ]);
  assert.equal(results[0].verification.status, "not_checked");
  assert.equal(results[1].verification.status, "not_checked");
  assert.equal(results[0].verification.pageRetrieved, undefined);
  assert.equal(results[1].verification.pageRetrieved, undefined);
});
