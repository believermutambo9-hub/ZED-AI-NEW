const VALID_TOPICS = new Set(["general", "news", "finance"]);
const VALID_TIME_RANGES = new Set(["day", "week", "month", "year"]);
const VALID_FOOTBALL_FOCUS = new Set([
  "stats", "odds_markets", "injuries", "lineups", "tactics", "odds_xg", "live_scores"
]);

function getServiceConfig() {
  const rawUrl = String(process.env.WEB_SEARCH_SERVICE_URL || "").trim();
  const apiKey = String(process.env.WEB_SEARCH_SERVICE_API_KEY || "").trim();
  if (!rawUrl || !apiKey || /^YOUR_|^MY_/i.test(rawUrl) || /^YOUR_|^MY_/i.test(apiKey)) {
    return { configured: false, reason: "Web Search Service URL or shared API key is not configured." };
  }

  try {
    const parsed = new URL(rawUrl);
    const isLocal = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
    if (
      (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLocal)) ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      return { configured: false, reason: "Web Search Service URL must be a valid HTTPS endpoint." };
    }

    const endpoint = parsed.pathname.replace(/\/+$/, "").endsWith("/api/zed/search")
      ? parsed.toString().replace(/\/+$/, "")
      : new URL("/api/zed/search", parsed.origin).toString();
    return { configured: true, endpoint, apiKey, hostname: parsed.hostname };
  } catch {
    return { configured: false, reason: "Web Search Service URL is invalid." };
  }
}

export function getExternalSearchServiceStatus() {
  const config = getServiceConfig();
  return {
    configured: config.configured,
    endpointConfigured: Boolean(String(process.env.WEB_SEARCH_SERVICE_URL || "").trim()),
    sharedKeyConfigured: Boolean(String(process.env.WEB_SEARCH_SERVICE_API_KEY || "").trim()),
    provider: "dedicated-web-search-service",
    authentication: "server-side bearer token",
    ...(config.configured ? { host: config.hostname } : { reason: config.reason })
  };
}

export async function searchExternalWeb({
  query,
  topic = "general",
  timeRange = null,
  mode = "general",
  focus,
  deepAnalysis,
  maxResults = 8,
  bypassCache = false
} = {}) {
  const cleanQuery = typeof query === "string" ? query.trim().slice(0, 500) : "";
  if (!cleanQuery) throw new Error("A non-empty web search query is required.");

  const config = getServiceConfig();
  if (!config.configured) {
    throw new Error(config.reason || "The dedicated Web Search Service is not configured.");
  }

  const normalizedTopic = VALID_TOPICS.has(String(topic).toLowerCase())
    ? String(topic).toLowerCase()
    : "general";
  const normalizedTimeRange = VALID_TIME_RANGES.has(String(timeRange || "").toLowerCase())
    ? String(timeRange).toLowerCase()
    : null;
  const normalizedMode = mode === "football" ? "football" : "general";
  const normalizedFocus = VALID_FOOTBALL_FOCUS.has(String(focus || "").toLowerCase())
    ? String(focus).toLowerCase()
    : undefined;

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`
    },
    body: JSON.stringify({
      query: cleanQuery,
      mode: normalizedMode,
      topic: normalizedTopic,
      timeRange: normalizedTimeRange,
      focus: normalizedFocus,
      deepAnalysis: typeof deepAnalysis === "boolean" ? deepAnalysis : undefined,
      maxResults: Math.min(Math.max(Number(maxResults) || 8, 1), 10),
      bypassCache: Boolean(bypassCache)
    }),
    signal: AbortSignal.timeout(18_000)
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== "object") {
    const status = response.status;
    throw new Error(status === 401
      ? "The Web Search Service rejected its shared key. Check the staging secret configuration."
      : status === 503
        ? "The Web Search Service is not ready or has not been configured."
        : `The Web Search Service returned HTTP ${status}.`);
  }

  const sources = Array.isArray(data.sources)
    ? data.sources.slice(0, 10).map(item => ({
        title: String(item?.title || "Untitled").slice(0, 300),
        url: String(item?.url || "").slice(0, 1600),
        snippet: String(item?.snippet || item?.content || "").slice(0, 1800),
        publishedAt: item?.publishedAt ? String(item.publishedAt).slice(0, 100) : null,
        provider: String(item?.provider || data.provider || "web").slice(0, 100),
        verified: item?.verified === true,
        corroboratedBy: Array.isArray(item?.corroboratedBy)
          ? item.corroboratedBy.filter(value => typeof value === "string").slice(0, 6)
          : []
      })).filter(item => /^https?:\/\//i.test(item.url))
    : [];

  return {
    ok: data.ok === true && sources.length > 0,
    query: String(data.query || cleanQuery).slice(0, 500),
    mode: String(data.mode || normalizedMode),
    topic: String(data.topic || normalizedTopic),
    timeRange: data.timeRange || normalizedTimeRange,
    provider: String(data.provider || "dedicated-web-search-service").slice(0, 160),
    providersUsed: Array.isArray(data.providersUsed) ? data.providersUsed.slice(0, 8) : [],
    cached: data.cached === true,
    deepSearchUsed: data.deepSearchUsed === true,
    verifiedArticleCount: Number.isFinite(Number(data.verifiedArticleCount))
      ? Number(data.verifiedArticleCount)
      : 0,
    llmContext: String(data.llmContext || "").slice(0, 24000),
    sources,
    latencyMs: Number.isFinite(Number(data.latencyMs)) ? Number(data.latencyMs) : null,
    error: data.ok === true && sources.length > 0 ? null : String(data.error || "No usable search sources were returned.")
  };
}
