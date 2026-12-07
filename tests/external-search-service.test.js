import test from "node:test";
import assert from "node:assert/strict";
import {
  getExternalSearchServiceStatus,
  searchExternalWeb
} from "../features/external-search-service.js";

const originalUrl = process.env.WEB_SEARCH_SERVICE_URL;
const originalKey = process.env.WEB_SEARCH_SERVICE_API_KEY;
const originalFetch = globalThis.fetch;

function restoreEnv() {
  if (originalUrl === undefined) delete process.env.WEB_SEARCH_SERVICE_URL;
  else process.env.WEB_SEARCH_SERVICE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.WEB_SEARCH_SERVICE_API_KEY;
  else process.env.WEB_SEARCH_SERVICE_API_KEY = originalKey;
}

test("external search reports unconfigured without endpoint or shared key", () => {
  delete process.env.WEB_SEARCH_SERVICE_URL;
  delete process.env.WEB_SEARCH_SERVICE_API_KEY;
  const status = getExternalSearchServiceStatus();
  assert.equal(status.configured, false);
  assert.equal(status.sharedKeyConfigured, false);
});

test("external search sends authenticated general/news filters server-side and normalizes sources", async () => {
  process.env.WEB_SEARCH_SERVICE_URL = "https://search.example.test";
  process.env.WEB_SEARCH_SERVICE_API_KEY = "test-shared-secret";
  let requestUrl = "";
  let requestOptions;

  globalThis.fetch = async (url, options) => {
    requestUrl = String(url);
    requestOptions = options;
    return new Response(JSON.stringify({
      ok: true,
      query: "latest AI regulation",
      mode: "general",
      topic: "news",
      timeRange: "day",
      provider: "duckduckgo",
      providersUsed: ["duckduckgo"],
      sources: [{
        title: "AI regulation update",
        url: "https://publisher.example.test/article",
        snippet: "A current report.",
        publishedAt: "2026-12-07",
        provider: "duckduckgo",
        verified: false
      }],
      llmContext: "[1] AI regulation update",
      latencyMs: 120
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const result = await searchExternalWeb({
      query: "latest AI regulation",
      topic: "news",
      timeRange: "day",
      mode: "general"
    });
    assert.equal(requestUrl, "https://search.example.test/api/zed/search");
    assert.equal(requestOptions.headers.Authorization, "Bearer test-shared-secret");
    const body = JSON.parse(requestOptions.body);
    assert.equal(body.query, "latest AI regulation");
    assert.equal(body.topic, "news");
    assert.equal(body.timeRange, "day");
    assert.equal(result.ok, true);
    assert.equal(result.sources[0].url, "https://publisher.example.test/article");
    assert.equal(result.sources[0].publishedAt, "2026-12-07");
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("external search rejects insecure remote service URLs", async () => {
  process.env.WEB_SEARCH_SERVICE_URL = "http://search.example.test";
  process.env.WEB_SEARCH_SERVICE_API_KEY = "test-shared-secret";
  try {
    await assert.rejects(
      () => searchExternalWeb({ query: "test" }),
      /valid HTTPS endpoint/
    );
  } finally {
    restoreEnv();
  }
});
