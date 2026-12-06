const DEFAULT_BRAIN_URL = "http://127.0.0.1:10001";

function formatFootballEvidence(footballEvidence) {
  if (!footballEvidence || typeof footballEvidence !== "object" || Array.isArray(footballEvidence)) {
    return { lines: [], gaps: [] };
  }

  const evidence = footballEvidence.evidence && typeof footballEvidence.evidence === "object"
    ? footballEvidence.evidence
    : {};
  const match = footballEvidence.match && typeof footballEvidence.match === "object"
    ? footballEvidence.match
    : {};
  const fixture = evidence.fixture && typeof evidence.fixture === "object"
    ? evidence.fixture
    : {};
  const homeTeam = match.homeTeam || fixture.homeTeam || fixture.teams?.home?.name;
  const awayTeam = match.awayTeam || fixture.awayTeam || fixture.teams?.away?.name;
  const competition = match.competition || fixture.competition;
  const kickoff = match.kickoffTime || fixture.kickoffTime || fixture.date;
  const lines = [];
  const gaps = Array.isArray(footballEvidence.missingInputs)
    ? footballEvidence.missingInputs.filter(value => typeof value === "string" && value.trim())
    : [];

  if (homeTeam && awayTeam) {
    lines.push(`Fixture: ${String(homeTeam).slice(0, 100)} vs ${String(awayTeam).slice(0, 100)}`);
  }
  if (competition) lines.push(`Competition: ${String(competition).slice(0, 120)}`);
  if (kickoff) lines.push(`Kickoff: ${String(kickoff).slice(0, 80)}`);

  const sources = Array.isArray(evidence.sources)
    ? evidence.sources.map(item => typeof item === "string"
        ? item
        : item && typeof item === "object"
          ? item.name || item.provider || item.source || item.label
          : null).filter(value => typeof value === "string" && value.trim()).slice(0, 8)
    : [];
  const provider = typeof evidence.provider === "string" ? evidence.provider : "";
  const providerNames = [...new Set([...sources, ...(provider && provider !== "Multi-source football evidence" ? [provider] : [])])];
  if (providerNames.length) lines.push(`Sources: ${providerNames.join(", ")}`);
  else if (provider) lines.push(`Provider: ${provider}`);

  const samples = evidence.teamSamples && typeof evidence.teamSamples === "object"
    ? evidence.teamSamples
    : {};
  const homeCount = Number(samples.home ?? evidence.home?.matchesPlayed);
  const awayCount = Number(samples.away ?? evidence.away?.matchesPlayed);
  if (Number.isFinite(homeCount) || Number.isFinite(awayCount)) {
    const homeLabel = Number.isFinite(homeCount) ? homeCount : "not verified";
    const awayLabel = Number.isFinite(awayCount) ? awayCount : "not verified";
    lines.push(`Recent team history: Home ${homeLabel} completed matches; Away ${awayLabel} completed matches.`);
  }

  lines.push(`Injury feed: ${evidence.injuriesChecked === true ? "checked" : "not checked"}`);
  lines.push(`Confirmed lineups: ${evidence.lineupsChecked === true
    ? (Array.isArray(evidence.lineups) && evidence.lineups.length ? "checked; lineup data available" : "checked; confirmed XI unavailable")
    : "not checked"}`);
  const oddsAvailable = Boolean(evidence.marketOdds && (
    typeof evidence.marketOdds !== "object" || Object.keys(evidence.marketOdds).length > 0
  ));
  lines.push(`Bookmaker odds: ${oddsAvailable ? "available in evidence" : "unavailable"}`);
  if (evidence.dataRetrievedAt) lines.push(`Evidence retrieved: ${String(evidence.dataRetrievedAt).slice(0, 80)}`);

  return { lines, gaps };
}

function formatGenesisPrediction(oracleDetails, footballEvidence) {
  if (!oracleDetails || typeof oracleDetails !== "object" || Array.isArray(oracleDetails)) return "";

  const scenarios = Array.isArray(oracleDetails.scenarios)
    ? oracleDetails.scenarios.filter(item => item && typeof item === "object").slice(0, 8)
    : [];
  const risks = Array.isArray(oracleDetails.risks)
    ? oracleDetails.risks.filter(value => typeof value === "string" && value.trim()).slice(0, 6)
    : [];
  const confidence = Number(oracleDetails.overallConfidence);
  const matchup = oracleDetails.matchupSafetyAnalysis && typeof oracleDetails.matchupSafetyAnalysis === "object"
    ? oracleDetails.matchupSafetyAnalysis
    : oracleDetails.matchupAnalysis && typeof oracleDetails.matchupAnalysis === "object"
      ? oracleDetails.matchupAnalysis
      : null;
  const footballSummary = formatFootballEvidence(footballEvidence);
  const allGaps = [...new Set([
    ...risks,
    ...footballSummary.gaps,
    ...(Array.isArray(matchup?.missingLiveDataWarnings)
      ? matchup.missingLiveDataWarnings.filter(value => typeof value === "string")
      : [])
  ])].slice(0, 10);

  if (scenarios.length === 0) {
    if (allGaps.length === 0 && confidence !== 0) return "";
    return [
      "",
      "Zed prediction status: Prediction withheld.",
      ...(matchup?.matchupTitle ? [`Fixture: ${String(matchup.matchupTitle).slice(0, 180)}`] : []),
      ...footballSummary.lines,
      ...(allGaps.length ? [`Missing evidence or risks: ${allGaps.join("; ")}`] : []),
      ...(oracleDetails.recommendedNextStep
        ? [`Next step: ${String(oracleDetails.recommendedNextStep).slice(0, 300)}`]
        : [])
    ].join("\n");
  }

  const lines = [
    "",
    "Zed match forecast (model estimates, not guarantees):"
  ];
  if (matchup?.matchupTitle && !footballSummary.lines.some(line => line.startsWith("Fixture:"))) {
    lines.push(`Fixture: ${String(matchup.matchupTitle).slice(0, 180)}`);
  }
  lines.push(...footballSummary.lines);

  for (const scenario of scenarios) {
    const outcome = String(scenario.outcome || "Scenario").slice(0, 240);
    const probability = Number(scenario.probability);
    const impact = ["low", "medium", "high"].includes(String(scenario.impact || "").toLowerCase())
      ? ` · impact ${String(scenario.impact).toLowerCase()}`
      : "";
    const probabilityLabel = Number.isFinite(probability) && probability >= 0 && probability <= 1
      ? ` — ${(probability * 100).toFixed(1)}%`
      : "";
    lines.push(`- ${outcome}${probabilityLabel}${impact}`);
  }

  if (Number.isFinite(confidence) && confidence >= 0 && confidence <= 1) {
    lines.push(`Zed forecast confidence: ${(confidence * 100).toFixed(1)}%`);
  }
  if (allGaps.length) lines.push(`Risks / evidence gaps: ${allGaps.join("; ")}`);
  return lines.join("\n");
}


export function buildFootballPredictionCard(oracleDetails, footballEvidence) {
  if (!oracleDetails || typeof oracleDetails !== "object" || Array.isArray(oracleDetails) ||
      !footballEvidence || footballEvidence.predictionAvailable !== true) return null;

  const match = footballEvidence.match && typeof footballEvidence.match === "object"
    ? footballEvidence.match
    : {};
  const homeTeam = String(match.homeTeam || "").trim().slice(0, 100);
  const awayTeam = String(match.awayTeam || "").trim().slice(0, 100);
  if (!homeTeam || !awayTeam || homeTeam.toLowerCase() === awayTeam.toLowerCase()) return null;

  const scenarios = Array.isArray(oracleDetails.scenarios)
    ? oracleDetails.scenarios.filter(item => item && typeof item === "object" && typeof item.outcome === "string")
      .slice(0, 6).map(item => {
        const value = item.probability === null || item.probability === undefined || item.probability === ""
          ? Number.NaN
          : Number(item.probability);
        const probability = Number.isFinite(value) && value >= 0 && value <= 1 ? value : null;
        const impact = ["low", "medium", "high"].includes(String(item.impact || "").toLowerCase())
          ? String(item.impact).toLowerCase()
          : null;
        return { outcome: item.outcome.trim().slice(0, 120), probability, impact };
      }).filter(item => item.outcome)
    : [];
  if (!scenarios.length) return null;

  const findOutcome = pattern => scenarios.find(item => pattern.test(item.outcome));
  const home = findOutcome(/^(?:home(?: team)? win|home win \(1\)|1)$/i);
  const draw = findOutcome(/^(?:draw|tie|x)$/i);
  const away = findOutcome(/^(?:away(?: team)? win|away win \(2\)|2)$/i);
  let probabilities = null;
  if (home && draw && away &&
      [home, draw, away].every(item => item.probability !== null)) {
    const total = home.probability + draw.probability + away.probability;
    if (Math.abs(total - 1) <= 0.02) {
      probabilities = { home: home.probability, draw: draw.probability, away: away.probability };
    }
  }

  const evidence = footballEvidence.evidence && typeof footballEvidence.evidence === "object"
    ? footballEvidence.evidence
    : {};
  const count = value => {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isInteger(number) && number >= 0 && number <= 100 ? number : null;
  };
  const samples = evidence.teamSamples && typeof evidence.teamSamples === "object"
    ? evidence.teamSamples
    : {};
  const formValue = value => {
    const form = Array.isArray(value) ? value.join("") : String(value || "");
    return /^[WDL]{5}$/i.test(form) ? form.toUpperCase().split("") : null;
  };
  const sourceNames = Array.isArray(evidence.sources)
    ? evidence.sources.map(item => typeof item === "string"
        ? item
        : item && typeof item === "object"
          ? item.name || item.provider || item.source || item.label
          : "").filter(value => typeof value === "string" && value.trim()).slice(0, 8)
    : [];
  const provider = typeof evidence.provider === "string" ? evidence.provider.trim() : "";
  if (provider && provider !== "Multi-source football evidence") sourceNames.unshift(provider);
  const confidenceValue = oracleDetails.overallConfidence === null || oracleDetails.overallConfidence === undefined
    ? Number.NaN
    : Number(oracleDetails.overallConfidence);
  const confidence = Number.isFinite(confidenceValue) && confidenceValue >= 0 && confidenceValue <= 1
    ? confidenceValue
    : null;
  const kickoffTime = typeof match.kickoffTime === "string" && Number.isFinite(Date.parse(match.kickoffTime))
    ? match.kickoffTime
    : null;
  const risks = [
    ...(Array.isArray(oracleDetails.risks) ? oracleDetails.risks : []),
    ...(Array.isArray(footballEvidence.missingInputs) ? footballEvidence.missingInputs : [])
  ].filter(value => typeof value === "string" && value.trim()).map(value => value.trim().slice(0, 220));
  const uniqueRisks = [...new Set(risks)].slice(0, 5);

  return {
    version: 1,
    fixture: {
      homeTeam,
      awayTeam,
      competition: String(match.competition || "").trim().slice(0, 120),
      kickoffTime
    },
    form: {
      home: formValue(evidence.home?.form),
      away: formValue(evidence.away?.form)
    },
    scenarios,
    probabilities,
    confidence,
    evidence: {
      homeSamples: count(samples.home ?? evidence.home?.matchesPlayed),
      awaySamples: count(samples.away ?? evidence.away?.matchesPlayed),
      injuriesChecked: typeof evidence.injuriesChecked === "boolean" ? evidence.injuriesChecked : null,
      lineupsChecked: typeof evidence.lineupsChecked === "boolean" ? evidence.lineupsChecked : null,
      oddsAvailable: Boolean(evidence.marketOdds && (
        typeof evidence.marketOdds !== "object" || Object.keys(evidence.marketOdds).length > 0
      ))
    },
    sources: [...new Set(sourceNames.map(value => value.trim().slice(0, 80)).filter(Boolean))].slice(0, 8),
    risks: uniqueRisks
  };
}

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
        ? status.capabilities.slice(0, 50).map(item => ({
            id: String(item?.id || ""),
            name: String(item?.name || ""),
            domain: String(item?.domain || "unknown"),
            boundary: String(item?.boundary || "external_tool_required"),
            available: item?.available === true,
            requiredPermissions: Array.isArray(item?.requiredPermissions)
              ? item.requiredPermissions.filter(value => typeof value === "string").slice(0, 8)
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
        ? status.tools.slice(0, 40).map(item => ({
            name: String(item?.name || ""),
            description: String(item?.description || "").slice(0, 240),
            domain: typeof item?.domain === "string" ? item.domain : null,
            tags: Array.isArray(item?.tags)
              ? item.tags.filter(value => typeof value === "string").slice(0, 10)
              : [],
            requiredPermissions: Array.isArray(item?.requiredPermissions)
              ? item.requiredPermissions.filter(value => typeof value === "string").slice(0, 8)
              : [],
            requiresApproval: item?.requiresApproval === true,
            sandboxed: item?.sandboxed === true
          })).filter(item => item.name)
        : [];
      const integrations = Array.isArray(status?.integrations)
        ? status.integrations.slice(0, 20).map(item => ({
            id: String(item?.id || ""),
            name: String(item?.name || ""),
            category: String(item?.category || "external"),
            configured: item?.configured === true,
            requiredEnvOrOAuth: Array.isArray(item?.requiredEnvOrOAuth)
              ? item.requiredEnvOrOAuth.filter(value => typeof value === "string").slice(0, 8)
              : [],
            requiredPermissions: Array.isArray(item?.requiredPermissions)
              ? item.requiredPermissions.filter(value => typeof value === "string").slice(0, 8)
              : [],
            supportedActions: Array.isArray(item?.supportedActions)
              ? item.supportedActions.filter(value => typeof value === "string").slice(0, 12)
              : [],
            missingRequirementNote: String(item?.missingRequirementNote || "").slice(0, 180)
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
      targetModules,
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
      const availableToolNames = liveCapabilitySnapshot?.tools
        ?.filter(item => item.name)
        .map(item => item.name)
        .slice(0, 24) || [];
      const unavailableIntegrations = liveCapabilitySnapshot?.integrations
        ?.filter(item => item.configured !== true)
        .map(item => item.name)
        .slice(0, 12) || [];
      const capabilityContext = liveCapabilitySnapshot
        ? [
            "GENESIS has its live capability and integration status in the task metadata.",
            "Use only registered Action Tools and capabilities marked available=true; respect their permission boundaries.",
            "Never claim an integration is connected when its configured flag is false.",
            availableToolNames.length ? `Registered tools: ${availableToolNames.join(", ")}.` : "No external host tools are currently registered.",
            unavailableIntegrations.length ? `Not connected: ${unavailableIntegrations.join(", ")}.` : ""
          ].filter(Boolean).join("\n")
        : "GENESIS capability status could not be refreshed; use only capabilities available in the current dispatch.";
      const boundedCapabilityContext = capabilityContext.slice(0, 2_500);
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
        ...(Array.isArray(targetModules) && targetModules.length
          ? { targetModules: [...new Set(targetModules.filter(value =>
              typeof value === "string" &&
              ["security", "multimodal", "intelligence", "memory", "human_social", "research", "cyber", "phoenix_recovery", "reasoning", "prediction", "decision", "action", "verification", "evolution", "learning"].includes(value)
            ))] }
          : {}),
        mode: payloadOverrides.predictionIntent === true || inlineData
          ? mode
          : mode === "balanced" ? "fast" : mode,
        // Ordinary chat skips the extra challenger-model pass for lower latency.
        // Predictions and multimodal requests keep independent verification enabled.
        verifyIndependently: payloadOverrides.predictionIntent === true || inlineData
          ? verifyIndependently
          : false,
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

      const oracleDetails = data?.oracleDetails && typeof data.oracleDetails === "object"
        ? data.oracleDetails
        : null;
      const predictionRequested = payloadOverrides.predictionIntent === true;
      const effectiveFootballEvidence = oracleDetails?.footballEvidence && typeof oracleDetails.footballEvidence === "object"
        ? oracleDetails.footballEvidence
        : payloadOverrides.footballEvidence;
      const predictionAppendix = predictionRequested
        ? formatGenesisPrediction(oracleDetails, effectiveFootballEvidence)
        : "";
      let finalAnswer = answer;

      if (predictionRequested) {
        const scenarios = Array.isArray(oracleDetails?.scenarios) ? oracleDetails.scenarios : [];
        if (scenarios.length > 0) {
          finalAnswer = `The verified football evidence supports a forecast.${predictionAppendix}`;
        } else if (oracleDetails) {
          finalAnswer = `The evidence gate did not pass, so Zed is withholding the match forecast.${predictionAppendix || "\nZed prediction status: Prediction withheld."}`;
        } else {
          finalAnswer = "Zed is withholding the prediction because no structured forecast result was returned.";
        }
      }

      return {
        answer: finalAnswer,
        provider: "zed",
        brainStatus,
        confidence: predictionRequested ? (oracleDetails?.overallConfidence ?? null) : (data.structuredOutput?.confidence ?? null),
        verification: data.verification.passed,
        oracleDetails,
        predictionCard: predictionRequested
          ? buildFootballPredictionCard(oracleDetails, effectiveFootballEvidence)
          : null
      };
    }
  };
}
