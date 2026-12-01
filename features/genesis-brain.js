const DEFAULT_BRAIN_URL = "http://127.0.0.1:10001";

export function createGenesisBrainClient({
  baseUrl = DEFAULT_BRAIN_URL,
  token,
  fetchImpl = globalThis.fetch,
  timeoutMs = 120_000
} = {}) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("A fetch implementation is required.");
  }

  return {
    async dispatch({
      prompt,
      userRequest = "",
      userId,
      sessionId,
      inlineData = null,
      payload: payloadOverrides = {},
      mode = "balanced",
      verifyIndependently = true,
      timeoutMs: requestTimeoutMs = timeoutMs
    } = {}) {
      const fullPrompt = String(prompt || "").trim();
      if (!fullPrompt) throw new Error("A non-empty prompt is required.");
      if (!token) throw new Error("The private GENESIS brain token is not configured.");
      const authenticatedUserId = String(userId || "").trim();
      if (!authenticatedUserId || authenticatedUserId.length > 128) {
        throw new Error("A valid authenticated Zed user ID is required for GENESIS dispatch.");
      }

      const payload = {
        intent: fullPrompt.slice(0, 12_000),
        payload: {
          source: "zed",
          userRequest: String(userRequest || "").slice(0, 16_000),
          zedFullPrompt: fullPrompt.slice(0, 120_000),
          ...payloadOverrides
        },
        role: "operator",
        mode,
        verifyIndependently,
        context: {
          userId: authenticatedUserId,
          ...(sessionId ? { sessionId: String(sessionId).slice(0, 128) } : {}),
          metadata: { source: "zed-central-brain" }
        }
      };

      if (inlineData) {
        const dataBase64 = String(inlineData.data || "");
        const mimeType = String(inlineData.mimeType || "");
        if (!/^[a-z]+\/[a-z0-9.+-]+$/i.test(mimeType) || !dataBase64 || dataBase64.length > 6_000_000) {
          throw new Error("The GENESIS brain cannot accept this media payload; use a supported file under the brain attachment limit.");
        }
        payload.attachments = [{
          name: "zed-upload",
          mimeType,
          dataBase64
        }];
      }

      const response = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/api/brain/dispatch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(requestTimeoutMs)
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || `GENESIS brain request failed (HTTP ${response.status}).`);
      }

      const brainStatus = typeof data?.status === "string" ? data.status : "unknown";
      if (brainStatus !== "completed") {
        throw new Error(`GENESIS brain did not complete the task (status: ${brainStatus}).`);
      }

      if (data?.verification?.passed !== true) {
        throw new Error("GENESIS brain response did not pass independent verification.");
      }

      const answer = typeof data?.output === "string" ? data.output.trim() : "";
      if (!answer) throw new Error("GENESIS brain returned no answer.");

      return {
        answer,
        provider: "genesis-brain",
        brainStatus,
        confidence: data.structuredOutput?.confidence ?? null,
        verification: data.verification.passed
      };
    }
  };
}
