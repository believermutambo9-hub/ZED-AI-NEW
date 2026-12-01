import test from "node:test";
import assert from "node:assert/strict";
import { createGenesisBrainClient } from "../features/genesis-brain.js";

test("Zed runtime client sends Zed prompts through the authenticated brain dispatch endpoint", async () => {
  let captured;
  const client = createGenesisBrainClient({
    baseUrl: "http://127.0.0.1:10001/",
    token: "test-only-secret",
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) };
      return new Response(JSON.stringify({
        status: "completed",
        output: "Zed is ready.",
        structuredOutput: { confidence: 0.91 },
        verification: { passed: true }
      }), { status: 200, headers: { "content-type": "application/json" } });
    }
  });

  const result = await client.dispatch({ prompt: "Answer the user's question.", userRequest: "Hello", userId: "firebase-user-123", sessionId: "chat-123" });
  assert.equal(captured.url, "http://127.0.0.1:10001/api/brain/dispatch");
  assert.equal(captured.options.headers.Authorization, "Bearer test-only-secret");
  assert.equal(captured.body.intent, "Answer the user's question.");
  assert.equal(captured.body.payload.source, "zed");
  assert.equal(captured.body.role, "operator");
  assert.equal(captured.body.context.userId, "firebase-user-123");
  assert.equal(captured.body.context.sessionId, "chat-123");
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
