import test from "node:test";
import assert from "node:assert/strict";
import {
  getFootballProviderStatus,
  normalizeEspnEvents,
  normalizeFootballDataMatches,
  resolveFootballDataToken,
} from "../features/football-providers.js";

test("provider registry contains only the approved ESPN and football-data.org feeds", () => {
  const status = getFootballProviderStatus();
  assert.deepEqual(status.map(item => item.id).sort(), ["espn", "football-data.org"]);
  assert.equal(status.find(item => item.id === "espn").configured, true);
  assert.equal(status.find(item => item.id === "football-data.org").configured, Boolean(process.env.FOOTBALL_DATA_API_TOKEN));
  assert.ok(status.every(item => item.dailySafetyBudget > 0 && item.minuteSafetyBudget > 0));
});

test("normalizes ESPN events into provider-neutral match records", () => {
  const matches = normalizeEspnEvents({ events: [{
    id: "123",
    date: "2026-11-26T18:00Z",
    league: { name: "Premier League" },
    competitions: [{ status: { type: { name: "STATUS_SCHEDULED" } }, competitors: [
      { homeAway: "home", team: { id: "1", displayName: "Arsenal" }, score: "0" },
      { homeAway: "away", team: { id: "2", displayName: "Chelsea" }, score: "0" }
    ] }]
  }] });
  assert.equal(matches.length, 1);
  assert.equal(matches[0].source, "espn");
  assert.equal(matches[0].home.name, "Arsenal");
  assert.equal(matches[0].away.name, "Chelsea");
});

test("normalizes football-data.org matches without inventing missing scores", () => {
  const matches = normalizeFootballDataMatches({ matches: [{
    id: 456,
    utcDate: "2026-11-26T18:00:00Z",
    status: "SCHEDULED",
    competition: { name: "Premier League" },
    homeTeam: { id: 10, name: "Arsenal FC" },
    awayTeam: { id: 20, name: "Chelsea FC" },
    score: { fullTime: { home: null, away: null } }
  }] });
  assert.equal(matches.length, 1);
  assert.equal(matches[0].source, "football-data.org");
  assert.equal(matches[0].score.home, null);
  assert.equal(matches[0].score.away, null);
});

test("drops malformed provider records", () => {
  assert.deepEqual(normalizeEspnEvents({ events: [{ id: "bad", competitions: [{ competitors: [] }] }] }), []);
  assert.deepEqual(normalizeFootballDataMatches({ matches: [{ id: 1 }] }), []);
});


test("Football-data.org recognises both the canonical and existing Render credential names", () => {
  const originalCanonical = process.env.FOOTBALL_DATA_API_TOKEN;
  const originalRenderName = process.env.FOOTBALLDATA_IO_API_KEY;
  try {
    delete process.env.FOOTBALL_DATA_API_TOKEN;
    process.env.FOOTBALLDATA_IO_API_KEY = "render-name-test-token";
    assert.equal(resolveFootballDataToken(), "render-name-test-token");
    assert.equal(getFootballProviderStatus().find(item => item.id === "football-data.org").configured, true);

    process.env.FOOTBALL_DATA_API_TOKEN = "canonical-test-token";
    assert.equal(resolveFootballDataToken(), "canonical-test-token");
  } finally {
    if (originalCanonical === undefined) delete process.env.FOOTBALL_DATA_API_TOKEN;
    else process.env.FOOTBALL_DATA_API_TOKEN = originalCanonical;
    if (originalRenderName === undefined) delete process.env.FOOTBALLDATA_IO_API_KEY;
    else process.env.FOOTBALLDATA_IO_API_KEY = originalRenderName;
  }
});
