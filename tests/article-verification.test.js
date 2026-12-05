import test from "node:test";
import assert from "node:assert/strict";
import {
  extractArticleMetadata,
  isPublicAddress,
  resolveSafeArticleUrl,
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

test("provider redirects are followed only through validated HTTPS public hosts", async () => {
  const requested = [];
  const result = await resolveSafeArticleUrl("https://news.google.com/rss/articles/example", {
    resolveHost: async hostname => {
      assert.ok(["news.google.com", "publisher.example"].includes(hostname));
      return { address: "1.1.1.1", family: 4 };
    },
    requestPage: async url => {
      requested.push(url.hostname);
      return url.hostname === "news.google.com"
        ? { status: 302, location: "https://publisher.example/technology/story" }
        : { status: 200 };
    }
  });
  assert.equal(result.ok, true);
  assert.equal(result.url, "https://publisher.example/technology/story");
  assert.deepEqual(requested, ["news.google.com", "publisher.example"]);
});

test("provider redirects to private or insecure destinations are blocked before a second request", async () => {
  let requests = 0;
  const result = await resolveSafeArticleUrl("https://news.google.com/rss/articles/example", {
    resolveHost: async () => ({ address: "1.1.1.1", family: 4 }),
    requestPage: async () => {
      requests++;
      return { status: 302, location: "http://127.0.0.1/admin" };
    }
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "unsafe_publisher_redirect");
  assert.equal(requests, 1);
});

test("DNS answers containing private addresses are rejected before opening a socket", async () => {
  let requests = 0;
  const result = await resolveSafeArticleUrl("https://publisher.example/story", {
    resolveHost: async () => ({ address: "169.254.169.254", family: 4 }),
    requestPage: async () => { requests++; return { status: 200 }; }
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "Host did not resolve exclusively to public addresses");
  assert.equal(requests, 0);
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

test("retrieved publisher text and matching headline are labelled accurately", async () => {
  const html = `<html><head>
    <meta property="og:title" content="New AI research breakthrough">
    <meta property="article:published_time" content="2026-12-04T09:30:00Z">
    </head><body><article><p>${"Scientists report a carefully measured research development. ".repeat(8)}</p></article></body></html>`;
  const results = await verifyArticlePages([{
    title: "New AI research breakthrough",
    url: "https://publisher.example/technology/new-ai-research"
  }], {
    resolveHost: async () => ({ address: "1.1.1.1", family: 4 }),
    requestPage: async url => url.pathname === "/technology/new-ai-research"
      ? { status: 302, location: "/canonical-ai-story" }
      : { status: 200, html }
  });
  const verification = results[0].verification;
  assert.equal(verification.status, "page_retrieved_headline_matched");
  assert.equal(verification.pageRetrieved, true);
  assert.equal(verification.headlineMatched, true);
  assert.equal(verification.pageTitle, "New AI research breakthrough");
  assert.equal(results[0].url, "https://publisher.example/canonical-ai-story");
  assert.equal(results[0].domain, "publisher.example");
  assert.equal(verification.pagePublishedAt, "2026-12-04T09:30:00Z");
  assert.match(verification.articleText, /Scientists report/);
});

test("a fetched page with too little readable text is not marked as unavailable", async () => {
  const html = `<html><head><title>Short publisher story</title></head>
    <body><article><p>Only a short excerpt.</p></article></body></html>`;
  const results = await verifyArticlePages([{
    title: "Short publisher story",
    url: "https://publisher.example/short-story"
  }], {
    resolveHost: async () => ({ address: "1.1.1.1", family: 4 }),
    requestPage: async url => ({ status: 200, html, finalUrl: url.href })
  });
  assert.equal(results[0].verification.status, "page_retrieved_insufficient_text");
  assert.equal(results[0].verification.pageRetrieved, true);
  assert.equal(results[0].verification.readableTextAvailable, false);
  assert.equal(results[0].verification.headlineMatched, true);
});

test("publisher headline mismatches and unsafe redirects never receive a matched status", async () => {
  const html = `<html><head><title>Unrelated publisher story</title></head>
    <body><article><p>${"An unrelated article with enough readable text for extraction. ".repeat(8)}</p></article></body></html>`;
  const mismatch = await verifyArticlePages([{
    title: "Different technology announcement",
    url: "https://publisher.example/story"
  }], {
    resolveHost: async () => ({ address: "1.1.1.1", family: 4 }),
    requestPage: async url => ({ status: 200, html, finalUrl: url.href })
  });
  assert.equal(mismatch[0].verification.status, "page_retrieved_headline_mismatch");
  assert.equal(mismatch[0].verification.headlineMatched, false);

  const redirect = await verifyArticlePages([{
    title: "Internal redirect test",
    url: "https://publisher.example/story"
  }], {
    resolveHost: async () => ({ address: "1.1.1.1", family: 4 }),
    requestPage: async () => ({ status: 302, location: "http://127.0.0.1/admin" })
  });
  assert.equal(redirect[0].verification.status, "page_unavailable");
  assert.equal(redirect[0].verification.reason, "unsafe_publisher_redirect");
});

test("article verification never fetches more than five results per search", async () => {
  let fetched = 0;
  const results = await verifyArticlePages(Array.from({ length: 7 }, (_, index) => ({
    title: "Article " + index,
    url: "https://publisher.example/story-" + index
  })), {
    resolveHost: async () => ({ address: "1.1.1.1", family: 4 }),
    requestPage: async url => {
      fetched++;
      return {
        status: 200,
        html: `<html><head><title>${url.pathname.slice(1)}</title></head><body><article><p>${"Readable publisher story text. ".repeat(10)}</p></article></body></html>`,
        finalUrl: url.href
      };
    }
  });
  assert.equal(fetched, 5);
  assert.equal(results[5].verification.status, "not_checked_limit");
  assert.equal(results[6].verification.status, "not_checked_limit");
});
