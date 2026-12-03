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

  let capabilitySnapshot = null;
  let capabilitySnapshotFetchedAt = 0;

  async function getCapabilitySnapshot({ forceRefresh = false } = {}) {
    const now = Date.now();
    if (!forceRefresh && capabilitySnapshot && now - capabilitySnapshotFetchedAt < 30_000) {
      return capabilitySnapshot;
    }

    try {
      const response = await fetchImpl(`${baseUrl.replace(/\/$/, "")}/api/brain/status`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5_000)
      });
      if (!response.ok) throw new Error(`GENESIS status returned HTTP ${response.status}.`);
      const status = await response.json();
      const capabilities = Array.isArray(status?.capabilities)
        ? status.capabilities.slice(0, 100).map(item => ({
            id: String(item?.id || ""),
            name: String(item?.name || ""),
            domain: String(item?.domain || "unknown"),
            pack: typeof item?.pack === "string" ? item.pack : null,
            description: String(item?.description || "").slice(0, 500),
            boundary: String(item?.boundary || "external_tool_required"),
            available: item?.available === true,
            requiredPermissions: Array.isArray(item?.requiredPermissions)
              ? item.requiredPermissions.filter(value => typeof value === "string").slice(0, 12)
              : [],
            tags: Array.isArray(item?.tags)
              ? item.tags.filter(value => typeof value === "string").slice(0, 20)
              : []
          })).filter(item => item.id && item.name)
        : [];
      const modules = Array.isArray(status?.modules)
        ? status.modules.slice(0, 30).map(item => ({
            kind: String(item?.kind || ""),
            enabled: item?.enabled === true,
            state: typeof item?.state === "string" ? item.state : null
          })).filter(item => item.kind)
        : [];
      const tools = Array.isArray(status?.tools)
        ? status.tools.slice(0, 80).map(item => ({
            name: String(item?.name || ""),
            description: String(item?.description || "").slice(0, 500),
            domain: typeof item?.domain === "string" ? item.domain : null,
            tags: Array.isArray(item?.tags)
              ? item.tags.filter(value => typeof value === "string").slice(0, 20)
              : [],
            parameters: item?.parameters && typeof item.parameters === "object" && !Array.isArray(item.parameters)
              ? item.parameters
              : {},
            requiredPermissions: Array.isArray(item?.requiredPermissions)
              ? item.requiredPermissions.filter(value => typeof value === "string").slice(0, 12)
              : [],
            requiresApproval: item?.requiresApproval === true,
            sandboxed: item?.sandboxed === true
          })).filter(item => item.name)
        : [];
      const integrations = Array.isArray(status?.integrations)
        ? status.integrations.slice(0, 40).map(item => ({
            id: String(item?.id || ""),
            name: String(item?.name || ""),
            category: String(item?.category || "external"),
            description: String(item?.description || "").slice(0, 500),
            configured: item?.configured === true,
            requiredEnvOrOAuth: Array.isArray(item?.requiredEnvOrOAuth)
              ? item.requiredEnvOrOAuth.filter(value => typeof value === "string").slice(0, 12)
              : [],
            requiredPermissions: Array.isArray(item?.requiredPermissions)
              ? item.requiredPermissions.filter(value => typeof value === "string").slice(0, 12)
              : [],
            supportedActions: Array.isArray(item?.supportedActions)
              ? item.supportedActions.filter(value => typeof value === "string").slice(0, 20)
              : [],
            missingRequirementNote: String(item?.missingRequirementNote || "").slice(0, 300)
          })).filter(item => item.id && item.name)
        : [];

      capabilitySnapshot = {
        source: "authenticated_genesis_status",
        retrievedAt: new Date().toISOString(),
        defaultModel: typeof status?.defaultModel === "string" ? status.defaultModel : null,
        defaultThinkingMode: typeof status?.defaultThinkingMode === "string" ? status.defaultThinkingMode : null,
        modules,
        capabilities,
        tools,
        integrations,
        hasApiKeyConfigured: status?.hasApiKeyConfigured === true,
        counts: status?.counts && typeof status.counts === "object" ? status.counts : {}
      };
      capabilitySnapshotFetchedAt = now;
      return capabilitySnapshot;
    } catch (error) {
      if (process.env.NODE_ENV !== "test") {
        console.warn("Zed could not refresh GENESIS capability awareness:", error.message);
      }
      return capabilitySnapshot;
    }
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

      const liveCapabilitySnapshot = await getCapabilitySnapshot();
      const capabilityContext = liveCapabilitySnapshot
        ? [
            "LIVE GENESIS CAPABILITY REGISTRY (authoritative runtime snapshot).",
            "Use only capabilities marked available=true; respect each boundary and requiredPermissions.",
            "Registered Action Tools are callable through the GENESIS Action engine. Use the relevant registered Zed host tool when its live data or service is needed; do not fabricate tool results.",
            "External integrations marked configured=false are not connected. Do not claim to execute their actions; state the exact missing requirement when relevant.",
            "A capability marked unavailable or requiring an external tool/permission is not currently executable by Zed unless the required integration or authorization is explicitly supplied.",
            JSON.stringify(liveCapabilitySnapshot)
          ].join("\n")
        : "GENESIS capability status could not be refreshed; rely only on capabilities actually available inside the current brain dispatch and do not assume host integrations are connected.";
      const boundedCapabilityContext = capabilityContext.slice(0, 18_000);
      const promptBudget = Math.max(0, 120_000 - boundedCapabilityContext.length - 2);
      const enrichedPrompt = `${fullPrompt.slice(0, promptBudget)}\n\n${boundedCapabilityContext}`;

      const payload = {
        intent: enrichedPrompt.slice(0, 12_000),
        payload: {
          source: "zed",
          userRequest: String(userRequest || "").slice(0, 16_000),
          zedFullPrompt: enrichedPrompt,
          ...payloadOverrides,
          genesisCapabilityContext: liveCapabilitySnapshot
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
        if (process.env.NODE_ENV !== "test") {
          const upstreamError = String(data?.error || data?.message || "")
            .replace(/(api[_ -]?key|token|authorization)\\s*[:=]\\s*\\S+/gi, "$1=[redacted]")
            .slice(0, 220);
          console.error("Zed private dispatch rejected:", {
            httpStatus: response.status,
            upstreamError: upstreamError || "No upstream diagnostic was returned."
          });
        }
        throw new Error("Zed could not complete this request. Please try again.");
      }

      const brainStatus = typeof data?.status === "string" ? data.status : "unknown";
      if (brainStatus !== "completed") {
        if (process.env.NODE_ENV !== "test") {
          console.error("Zed private dispatch did not complete:", {
            dispatchStatus: brainStatus,
            verificationPassed: data?.verification?.passed === true,
            outputPresent: typeof data?.output === "string" && data.output.trim().length > 0,
            missingReasonCount: Array.isArray(data?.missingInputs) ? data.missingInputs.length : null
          });
        }
        throw new Error("Zed could not complete the request. Please try again.");
      }

      if (data?.verification?.passed !== true) {
        if (process.env.NODE_ENV !== "test") {
          console.error("Zed private dispatch verification failed:", {
            dispatchStatus: brainStatus,
            verificationPassed: false,
            verificationReasonCount: Array.isArray(data?.verification?.reasons)
              ? data.verification.reasons.length
              : null
          });
        }
        throw new Error("Zed could not verify this response, so it has withheld the result.");
      }

      const answer = typeof data?.output === "string" ? data.output.trim() : "";
      if (!answer) {
        if (process.env.NODE_ENV !== "test") {
          console.error("Zed private dispatch returned no usable answer:", {
            dispatchStatus: brainStatus,
            verificationPassed: data?.verification?.passed === true
          });
        }
        throw new Error("Zed received no usable answer. Please try again.");
      }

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
