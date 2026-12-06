import test from "node:test";
import assert from "node:assert/strict";
import { createGenesisBrainClient, buildFootballPredictionCard } from "../features/genesis-brain.js";

test("Zed runtime client sends Zed prompts through the authenticated brain dispatch endpoint", async () => {
  let captured;
  const client = createGenesisBrainClient({
    baseUrl: "http://127.0.0.1:10001/",
    token: "test-only-secret",
    fetchImpl: async (url, options) => {
      if (url.endsWith("/api/brain/status")) {
        return new Response(JSON.stringify({
          defaultModel: "gemini-4-hydrogen",
          defaultThinkingMode: "xhigh",
          modules: [{ kind: "reasoning", enabled: true, state: "ready" }],
          capabilities: [{
            id: "cap:oracle_prediction",
            name: "GENESIS Oracle Quantitative Forecasting Pack",
            domain: "prediction",
            description: "Monte Carlo and Bayesian forecasting.",
            boundary: "direct",
            available: true,
            requiredPermissions: [],
            tags: ["prediction", "forecast"]
          }, {
            id: "cap:image_studio",
            name: "Image Synthesis Studio",
            domain: "creative",
            description: "Image generation requiring a paid model.",
            boundary: "permission_required",
            available: false,
            requiredPermissions: ["model:paid_tier"],
            tags: ["image"]
          }],
          tools: [
            { name: "verified_research", description: "Research using verified sources.", domain: "research", tags: ["search"], parameters: { query: { type: "string", required: true } } },
            { name: "zed_web_search", description: "Search Zed's configured web providers.", domain: "research", tags: ["web", "search"], parameters: { query: { type: "string", required: true } }, requiredPermissions: ["network:search"] }
          ],
          integrations: [{
            id: "google_workspace",
            name: "Google Workspace",
            category: "productivity",
            description: "Drive, Docs, Calendar and Gmail",
            configured: false,
            requiredEnvOrOAuth: ["Google Workspace OAuth 2.0 Bearer Token"],
            requiredPermissions: ["automation:execute"],
            supportedActions: ["read_docs", "search_drive"],
            missingRequirementNote: "Requires user OAuth authorization."
          }],
          hasApiKeyConfigured: true,
          counts: { capabilities: 16, actionTools: 7 }
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      captured = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({
        status: "completed",
        output: "Zed is ready.",
        structuredOutput: { confidence: 0.91 },
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  const result = await client.dispatch({ prompt: "Answer the user's question.", userRequest: "Hello", userId: "firebase-user-123", sessionId: "chat-123", targetModules: ["security", "reasoning", "verification"] });
  assert.equal(captured.url, "http://127.0.0.1:10001/api/brain/dispatch");
  assert.equal(captured.options.headers.Authorization, "Bearer test-only-secret");
  assert.ok(captured.body.intent.startsWith("Answer the user's question."));
  assert.match(captured.body.intent, /GENESIS has its live capability and integration status in the task metadata/);
  assert.equal(captured.body.payload.source, "zed");
  assert.equal(captured.body.role, "operator");
  assert.equal(captured.body.mode, "fast");
  assert.equal(captured.body.verifyIndependently, false);
  assert.deepEqual(captured.body.targetModules, ["security", "reasoning", "verification"]);
  assert.equal(captured.body.context.userId, "firebase-user-123");
  assert.equal(captured.body.context.sessionId, "chat-123");
  assert.equal(captured.body.payload.genesisCapabilityContext.defaultModel, "gemini-4-hydrogen");
  assert.equal(captured.body.payload.genesisCapabilityContext.capabilities.length, 2);
  assert.equal(captured.body.payload.genesisCapabilityContext.capabilities[0].available, true);
  assert.equal(captured.body.payload.genesisCapabilityContext.capabilities[1].boundary, "permission_required");
  assert.equal(captured.body.payload.genesisCapabilityContext.tools[0].name, "verified_research");
  assert.equal(captured.body.payload.genesisCapabilityContext.tools[1].requiredPermissions.includes("network:search"), true);
  assert.equal(captured.body.payload.genesisCapabilityContext.integrations[0].configured, false);
  assert.equal(captured.body.payload.genesisCapabilityContext.integrations[0].id, "google_workspace");
  assert.match(captured.body.payload.zedFullPrompt, /GENESIS has its live capability and integration status/);
  assert.match(captured.body.payload.zedFullPrompt, /respect their permission boundaries/);
  assert.equal(result.answer, "Zed is ready.");
  assert.equal(result.provider, "zed");
  assert.equal(result.verification, true);
});

test("Zed runtime client rejects missing credentials before making a request", async () => {
  let called = false;
  const client = createGenesisBrainClient({
    fetchImpl: async () => { called = true; }
  });
  await assert.rejects(
    client.dispatch({ prompt: "Hello", userId: "firebase-user-123" }),
    /Zed's private service credential is not configured/
  );
  assert.equal(called, false);
});

test("Zed runtime client surfaces brain service errors without silently falling back", async () => {
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async () => new Response(JSON.stringify({ error: "Brain unavailable" }), { status: 503 })
  });
  await assert.rejects(
    client.dispatch({ prompt: "Hello", userId: "firebase-user-123" }),
    /Zed could not complete this request/
  );
});

test("Zed runtime client rejects partial results even when an answer is present", async () => {
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async () => new Response(JSON.stringify({
      status: "partial",
      output: "A partial answer.",
      structuredOutput: { confidence: 0.91 },
      verification: { passed: false }
    }), { status: 200, headers: { "content-type": "application/json" } })
  });

  await assert.rejects(
    client.dispatch({ prompt: "Hello", userId: "firebase-user-123" }),
    /Zed could not complete the request/
  );
});

test("Zed runtime client rejects completed results that failed independent verification", async () => {
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async () => new Response(JSON.stringify({
      status: "completed",
      output: "An answer that did not pass verification.",
      structuredOutput: { confidence: 0.91 },
      verification: { passed: false }
    }), { status: 200, headers: { "content-type": "application/json" } })
  });

  await assert.rejects(
    client.dispatch({ prompt: "Hello", userId: "firebase-user-123" }),
    /Zed could not verify this response/
  );
});

test("Zed runtime client rejects dispatch without an authenticated user identity", async () => {
  let called = false;
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async () => { called = true; }
  });
  await assert.rejects(
    client.dispatch({ prompt: "Hello" }),
    /signed-in Zed account/
  );
  assert.equal(called, false);
});


test("Zed continues dispatch when the optional GENESIS capability snapshot is temporarily unavailable", async () => {
  const calls = [];
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async (url) => {
      calls.push(url);
      if (url.endsWith("/api/brain/status")) {
        return new Response(JSON.stringify({ error: "Temporarily unavailable" }), { status: 503 });
      }
      return new Response(JSON.stringify({
        status: "completed",
        output: "Verified response.",
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  const result = await client.dispatch({
    prompt: "Answer safely.",
    userId: "firebase-user-123"
  });

  assert.equal(calls.length, 2);
  assert.ok(calls[0].endsWith("/api/brain/status"));
  assert.ok(calls[1].endsWith("/api/brain/dispatch"));
  assert.equal(result.answer, "Verified response.");
  assert.equal(result.verification, true);
});


test("Zed returns GENESIS Oracle forecast scenarios in the final prediction answer", async () => {
  let dispatchBody;
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async (url, options = {}) => {
      if (url.endsWith("/api/brain/status")) {
        return new Response(JSON.stringify({ modules: [], capabilities: [], tools: [], integrations: [] }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      dispatchBody = JSON.parse(options.body);
      return new Response(JSON.stringify({
        status: "completed",
        output: "I cannot predict because the evidence is incomplete.",
        structuredOutput: { confidence: 0.72 },
        oracleDetails: {
          scenarios: [
            { outcome: "Home win", probability: 0.63, impact: "medium" },
            { outcome: "Draw", probability: 0.22, impact: "low" }
          ],
          risks: ["Away-team lineup not confirmed."],
          overallConfidence: 0.72,
          recommendedNextStep: "Check confirmed lineups before kickoff."
        },
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  const result = await client.dispatch({
    prompt: "Use the GENESIS prediction engine.",
    userRequest: "Predict the verified fixture.",
    userId: "firebase-user-123",
    payload: {
      predictionIntent: true,
      footballEvidence: {
        predictionAvailable: true,
        match: {
          homeTeam: "Arsenal",
          awayTeam: "Chelsea",
          competition: "Premier League",
          kickoffTime: "2026-12-04T20:00:00Z"
        },
        evidence: {
          provider: "Multi-source football evidence",
          sources: ["API-Football v3", "Football-data.org"],
          teamSamples: { home: 5, away: 6 },
          injuriesChecked: true,
          lineupsChecked: false,
          marketOdds: null,
          dataRetrievedAt: "2026-12-03T08:00:00Z"
        },
        missingInputs: ["Confirmed starting lineups not yet available."]
      }
    }
  });

  assert.equal(dispatchBody.payload.predictionIntent, true);
  assert.equal(dispatchBody.mode, "balanced");
  assert.equal(dispatchBody.verifyIndependently, true);
  assert.equal(result.oracleDetails.overallConfidence, 0.72);
  assert.equal(result.confidence, 0.72);
  assert.equal(result.predictionCard.fixture.homeTeam, "Arsenal");
  assert.equal(result.predictionCard.fixture.awayTeam, "Chelsea");
  assert.equal(result.predictionCard.scenarios.length, 2);
  assert.equal(result.predictionCard.confidence, 0.72);
  assert.match(result.answer, /Zed match forecast/);
  assert.doesNotMatch(result.answer, /cannot predict/i);
  assert.match(result.answer, /Home win — 63.0%/);
  assert.match(result.answer, /Zed forecast confidence: 72.0%/);
  assert.match(result.answer, /Away-team lineup not confirmed/);
  assert.match(result.answer, /Fixture: Arsenal vs Chelsea/);
  assert.match(result.answer, /Sources: API-Football v3, Football-data.org/);
  assert.match(result.answer, /Home 5 completed matches; Away 6 completed matches/);
  assert.match(result.answer, /Injury feed: checked/);
  assert.match(result.answer, /Confirmed lineups: not checked/);
  assert.match(result.answer, /Bookmaker odds: unavailable/);
  assert.match(result.answer, /Confirmed starting lineups not yet available/);
});

test("Zed renders a forecast only from GENESIS-returned research-assisted verified evidence", async () => {
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async (url) => {
      if (url.endsWith("/api/brain/status")) {
        return new Response(JSON.stringify({ modules: [], capabilities: [], tools: [], integrations: [] }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      return new Response(JSON.stringify({
        status: "completed",
        output: "Research-assisted forecast.",
        oracleDetails: {
          scenarios: [{ outcome: "Home win", probability: 0.58, impact: "medium" }],
          overallConfidence: 0.67,
          risks: [],
          footballEvidence: {
            predictionAvailable: true,
            match: {
              homeTeam: "Arsenal",
              awayTeam: "Chelsea",
              competition: "Premier League",
              kickoffTime: "2026-12-10T20:00:00Z"
            },
            evidence: {
              provider: "GENESIS preflight via Zed structured football lookups",
              sources: ["ESPN public scoreboard", "ESPN public fixtures"],
              teamSamples: { home: 5, away: 6 },
              home: { form: ["W", "D", "W", "L", "W"] },
              away: { form: ["D", "W", "L", "W", "D"] },
              injuriesChecked: false,
              lineupsChecked: false,
              marketOdds: null
            },
            missingInputs: []
          }
        },
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });
  const result = await client.dispatch({
    prompt: "Use verified football research before forecasting.",
    userId: "firebase-user-123",
    payload: {
      predictionIntent: true,
      footballEvidence: { predictionAvailable: false, match: { homeTeam: "Arsenal", awayTeam: "Chelsea" } }
    }
  });
  assert.match(result.answer, /Zed match forecast/);
  assert.match(result.answer, /Fixture: Arsenal vs Chelsea/);
  assert.match(result.answer, /Home 5 completed matches; Away 6 completed matches/);
  assert.equal(result.predictionCard.fixture.homeTeam, "Arsenal");
  assert.equal(result.predictionCard.evidence.homeSamples, 5);
});

test("Zed clearly reports a withheld Zed football prediction", async () => {
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async (url) => {
      if (url.endsWith("/api/brain/status")) {
        return new Response(JSON.stringify({ modules: [], capabilities: [], tools: [], integrations: [] }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      return new Response(JSON.stringify({
        status: "completed",
        output: "Arsenal are likely to win 2-0.",
        oracleDetails: {
          scenarios: [],
          risks: ["No verified future fixture was found."],
          overallConfidence: 0,
          recommendedNextStep: "Wait for a confirmed fixture."
        },
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  const result = await client.dispatch({
    prompt: "Check the evidence.",
    userId: "firebase-user-123",
    payload: { predictionIntent: true, footballEvidence: { predictionAvailable: false } }
  });

  assert.match(result.answer, /Prediction withheld/);
  assert.doesNotMatch(result.answer, /Arsenal are likely to win 2-0/i);
  assert.match(result.answer, /No verified future fixture/);
  assert.equal(result.predictionCard, null);
});

test("Zed keeps balanced GENESIS thinking for multimodal requests", async () => {
  let dispatchBody;
  const client = createGenesisBrainClient({
    token: "test-only-secret",
    fetchImpl: async (url, options = {}) => {
      if (url.endsWith("/api/brain/status")) {
        return new Response(JSON.stringify({ modules: [], capabilities: [], tools: [], integrations: [] }), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
      }
      dispatchBody = JSON.parse(options.body);
      return new Response(JSON.stringify({
        status: "completed",
        output: "Attachment received.",
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  await client.dispatch({
    prompt: "Inspect this attachment.",
    userId: "firebase-user-123",
    inlineData: { data: "aGVsbG8=", mimeType: "text/plain" }
  });

  assert.equal(dispatchBody.mode, "balanced");
  assert.equal(dispatchBody.attachments.length, 1);
  assert.equal(dispatchBody.verifyIndependently, true);
});


test("prediction card only exposes a complete, coherent 1X2 split and validated form", () => {
  const card = buildFootballPredictionCard({
    scenarios: [
      { outcome: "Home win", probability: 0.6 },
      { outcome: "Draw", probability: 0.25 },
      { outcome: "Away win", probability: 0.15 }
    ],
    overallConfidence: 0.74
  }, {
    predictionAvailable: true,
    match: { homeTeam: "Home FC", awayTeam: "Away FC", competition: "Test League", kickoffTime: "2026-12-10T18:00:00Z" },
    evidence: {
      teamSamples: { home: 5, away: 6 },
      home: { form: "WWDLW" },
      away: { form: "WDLWW" },
      sources: ["Provider One"],
      injuriesChecked: true,
      lineupsChecked: false,
      marketOdds: null
    },
    missingInputs: []
  });
  assert.deepEqual(card.probabilities, { home: 0.6, draw: 0.25, away: 0.15 });
  assert.deepEqual(card.form.home, ["W", "W", "D", "L", "W"]);
  assert.deepEqual(card.form.away, ["W", "D", "L", "W", "W"]);
  assert.equal(card.evidence.homeSamples, 5);
  assert.equal(card.evidence.awaySamples, 6);
  assert.deepEqual(card.sources, ["Provider One"]);
});

test("prediction card rejects incoherent probabilities and unverified fixtures", () => {
  const incoherent = buildFootballPredictionCard({
    scenarios: [
      { outcome: "Home win", probability: 0.8 },
      { outcome: "Draw", probability: 0.3 },
      { outcome: "Away win", probability: 0.2 }
    ]
  }, {
    predictionAvailable: true,
    match: { homeTeam: "Home FC", awayTeam: "Away FC" }
  });
  assert.equal(incoherent.probabilities, null);
  assert.equal(buildFootballPredictionCard({ scenarios: [{ outcome: "Home win", probability: 0.7 }] }, {
    predictionAvailable: false,
    match: { homeTeam: "Home FC", awayTeam: "Away FC" }
  }), null);
});
