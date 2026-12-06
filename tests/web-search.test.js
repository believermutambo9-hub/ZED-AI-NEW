import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeTavilyResults,
  normalizeExaResults,
  normalizeSerperResults,
  normalizeGdeltResults,
  buildNewsSearchVariants,
  selectSearchExecutionVariants,
  normalizeBingWebResults,
  isLikelyIrrelevant,
  isClearlyAmericanFootballResult,
  getSearchProviderStatus,
  deduplicateResults,
  isGenericNewsLandingPage,
  isRecentPublisherDatedArticle,
  filterVerifiedSearchResults,
  getWebSearchContext
} from "../web-search.js";

test("normalizes Tavily results into Zed's common evidence shape", () => {
  const results = normalizeTavilyResults({ results: [{
    title: "Arsenal team news",
    url: "https://example.com/arsenal?utm_source=test",
    content: "The latest team update.",
    published_date: "2026-11-28"
  }] });
  assert.equal(results.length, 1);
  assert.equal(results[0].provider, "Tavily");
  assert.equal(results[0].snippet, "The latest team update.");
  assert.equal(results[0].published, "2026-11-28");
});

test("normalizes Exa results and safely handles missing content", () => {
  const results = normalizeExaResults({ results: [{
    title: "Match preview",
    url: "https://example.com/match",
    publishedDate: "2026-11-27"
  }] });
  assert.equal(results.length, 1);
  assert.equal(results[0].provider, "Exa");
  assert.equal(results[0].snippet, "");
});

test("normalizes Serper organic and news results", () => {
  const results = normalizeSerperResults({
    organic: [{ title: "League update", link: "https://example.com/a", snippet: "Update" }],
    news: [{ title: "Latest report", link: "https://example.com/b", date: "2 hours ago", source: "Example News" }]
  });
  assert.equal(results.length, 2);
  assert.equal(results[1].provider, "Serper");
  assert.equal(results[1].source, "Example News");
});

test("normalizes free GDELT global news results and timestamps", () => {
  const results = normalizeGdeltResults({ articles: [{
    title: "Global football report",
    url: "https://example.com/report",
    seendate: "20261128124530",
    domain: "example.com"
  }] });
  assert.equal(results.length, 1);
  assert.equal(results[0].provider, "GDELT");
  assert.equal(results[0].published, "");
  assert.equal(results[0].indexedAt, "2026-11-28T12:45:30Z");
  assert.equal(results[0].dateType, "indexed_or_seen");
});

test("deduplicates results returned by multiple search providers", () => {
  const results = deduplicateResults([
    { title: "A", url: "https://example.com/story?utm_source=one", provider: "Tavily" },
    { title: "A duplicate", url: "https://example.com/story", provider: "Exa" }
  ]);
  assert.equal(results.length, 1);
});

test("reports the new providers as free and only enabled when their keys exist", () => {
  const status = getSearchProviderStatus();
  for (const id of ["tavily", "exa", "serper"]) {
    const provider = status.find(item => item.id === id);
    assert.ok(provider);
    assert.equal(provider.free, true);
    assert.equal(provider.enabled, Boolean({
      tavily: process.env.TAVILY_API_KEY,
      exa: process.env.EXA_API_KEY,
      serper: process.env.SERPER_API_KEY
    }[id]));
  }
});


test("normalizes Bing web search results into publisher-level links", () => {
  const results = normalizeBingWebResults(`
    <li class="b_algo">
      <h2><a href="https://publisher.example/story">A verified report</a></h2>
      <p>Useful search snippet.</p>
    </li>
  `);
  assert.equal(results.length, 1);
  assert.equal(results[0].provider, "Bing Web");
  assert.equal(results[0].url, "https://publisher.example/story");
  assert.equal(results[0].snippet, "Useful search snippet.");
});

test("limits broad football news fan-out while retaining African and international coverage", () => {
  const variants = buildNewsSearchVariants("today's football news");
  const selected = selectSearchExecutionVariants(variants, { broadNews: true, footballNews: true });
  assert.equal(selected.length, 4);
  assert.equal(selected[0], variants[0]);
  assert.ok(selected.some(value => /CAF AFCON African football/i.test(value)));
  assert.ok(selected.some(value => /international soccer national team/i.test(value)));
});

test("rejects publisher technology landing pages, recaps, and section indexes", () => {
  for (const title of [
    "The Latest News in Technology | PCMag",
    "Technology of Business | Latest News & Updates | BBC News",
    "A Recap of WSJ Tech: California 2026, From Silicon Valley to the Pentagon | Technology for Nov. 8 - WSJ",
    "Technology - Axios",
    "FAQs: Digital abuse, trolling, stalking, and other forms of technology-facilitated violence"
  ]) {
    assert.equal(isGenericNewsLandingPage({ title }), true, title);
  }
  assert.equal(isGenericNewsLandingPage({
    title: "OpenAI and Anthropic Confirm Internet Cryptography Weaknesses Found During AI Model Testing"
  }), false);
});

test("broad technology news searches cover distinct current technology sectors", () => {
  const variants = buildNewsSearchVariants("latest technology news");
  const selected = selectSearchExecutionVariants(variants, { broadNews: true, footballNews: false });
  assert.equal(selected.length, 4);
  assert.ok(selected.some(value => /artificial intelligence AI security/i.test(value)));
  assert.ok(selected.some(value => /semiconductor chip manufacturing/i.test(value)));
  assert.ok(selected.some(value => /corporate governance/i.test(value)));
  assert.ok(selected.some(value => /green technology climate/i.test(value)));
});

test("limits ordinary recent-news searches to three focused variants", () => {
  const variants = buildNewsSearchVariants("latest Zambia technology news");
  const selected = selectSearchExecutionVariants(variants, { broadNews: false, footballNews: false });
  assert.equal(selected.length, 3);
  assert.equal(selected[0], variants[0]);
});

test("football news variants target football sources and avoid technology queries", () => {
  const variants = buildNewsSearchVariants("today's football news");
  assert.ok(variants.some(value => /Premier League/i.test(value)));
  assert.ok(variants.some(value => /Champions League/i.test(value)));
  assert.ok(variants.some(value => /world football soccer/i.test(value)));
  assert.ok(!variants.some(value => /technology news/i.test(value)));
});

test("club-specific football news variants retain the club name", () => {
  const variants = buildNewsSearchVariants("Arsenal news today");
  assert.ok(variants.some(value => /Arsenal/i.test(value)));
  assert.ok(variants.some(value => /football soccer news/i.test(value)));
});


test("football news relevance keeps association-football stories and drops US gridiron stories", () => {
  assert.equal(isLikelyIrrelevant({
    title: "Nottingham Forest staring down barrel of new Premier League fine",
    snippet: "Premier League football club update."
  }, "today's football news"), false);

  assert.equal(isLikelyIrrelevant({
    title: "High school football scores: regional playoff results",
    snippet: "American high school football playoff results."
  }, "today's football news"), true);

  assert.equal(isClearlyAmericanFootballResult({
    title: "College Football Today: Rivalry Week Games"
  }), true);
});

test("global football news variants include African and international association football", () => {
  const variants = buildNewsSearchVariants("today's football news");
  assert.ok(variants.some(value => /CAF AFCON African football/i.test(value)));
  assert.ok(variants.some(value => /international soccer national team/i.test(value)));
});


test("web search context enforces the actual verified article count", () => {
  const context = getWebSearchContext({
    resultCount: 2,
    results: [
      { title: "Story one", url: "https://publisher.example/one", verification: { status: "page_retrieved_headline_matched" } },
      { title: "Story two", url: "https://publisher.example/two", verification: { status: "page_retrieved_headline_matched" } }
    ]
  });
  assert.match(context, /Verified publisher-page-matched article count: 2/);
  assert.match(context, /If the user asks for five and only two records are present, explicitly say that only two article pages passed/);
  assert.match(context, /Do not invent, infer, pad, or add stories/);
});


test("latest-news results require a recent absolute publication date from the publisher page", () => {
  const now = new Date("2026-12-05T12:00:00Z");
  assert.equal(isRecentPublisherDatedArticle({ verification: { pagePublishedAt: "2026-12-04T09:30:00Z" }, published: "2026-12-04" }, now), true);
  assert.equal(isRecentPublisherDatedArticle({ verification: { pagePublishedAt: "2026-11-20T09:30:00Z" }, published: "2026-12-04" }, now), false);
  assert.equal(isRecentPublisherDatedArticle({ verification: {}, published: "2026-12-04" }, now), false);
  assert.equal(isRecentPublisherDatedArticle({ verification: { pagePublishedAt: "2026-12-06T09:30:00Z" } }, now), false);
});


test("GENESIS page verification keeps older match evidence without a seven-day news cutoff", () => {
  const historicalPage = {
    title: "Elche CF results and fixtures",
    url: "https://www.espn.com/soccer/team/fixtures/_/id/10299",
    verification: {
      status: "page_retrieved_headline_matched",
      pageRetrieved: true,
      readableTextAvailable: true,
      headlineMatched: true,
      pagePublishedAt: "2026-10-01T10:00:00Z",
      articleText: "Elche CF completed match results and scores."
    }
  };
  const verifiedForPrediction = filterVerifiedSearchResults([historicalPage], {
    newsRequest: true,
    recentRequest: true,
    verifyPages: true
  });
  assert.equal(verifiedForPrediction.length, 1);
  const currentNewsOnly = filterVerifiedSearchResults([historicalPage], {
    newsRequest: true,
    recentRequest: true,
    verifyPages: false
  });
  assert.equal(currentNewsOnly.length, 0);
});

test("GENESIS page verification excludes pages that were not retrieved and headline-matched", () => {
  const candidates = [
    { title: "Search snippet only", url: "https://www.espn.com/soccer/story", verification: { status: "page_unavailable" } },
    { title: "Readable but mismatched", url: "https://www.bbc.com/sport/football/123", verification: { status: "page_retrieved_headline_mismatch" } },
    { title: "Verified page", url: "https://www.reuters.com/sports/soccer/story", verification: { status: "page_retrieved_headline_matched" } }
  ];
  const verified = filterVerifiedSearchResults(candidates, { verifyPages: true });
  assert.deepEqual(verified.map(item => item.title), ["Verified page"]);
});
