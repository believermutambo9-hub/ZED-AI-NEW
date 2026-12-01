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
      if (!token) throw new Error("Zed's private service credential is not configured.");
      const authenticatedUserId = String(userId || "").trim();
      if (!authenticatedUserId || authenticatedUserId.length > 128) {
        throw new Error("A valid signed-in Zed account is required.");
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
          throw new Error("Zed could not process this attachment. Please use a supported file within the upload limit.");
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
        throw new Error(`Zed could not complete this request (HTTP ${response.status}). Please try again.`);
      }

      const brainStatus = typeof data?.status === "string" ? data.status : "unknown";
      if (brainStatus !== "completed") {
        throw new Error(`Zed could not complete the request. Please try again.`);
      }

      if (data?.verification?.passed !== true) {
        throw new Error("Zed could not verify this response, so it has withheld the result.");
      }

      const answer = typeof data?.output === "string" ? data.output.trim() : "";
      if (!answer) throw new Error("Zed received no usable answer. Please try again.");

      return {
        answer,
        provider: "zed",
        brainStatus,
        confidence: data.structuredOutput?.confidence ?? null,
        verification: data.verification.passed
      };
    }
  };
}
