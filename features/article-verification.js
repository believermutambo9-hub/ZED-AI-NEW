import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import https from "node:https";

const USER_AGENT = "Mozilla/5.0 (compatible; ZedArticleCheck/1.0)";
const DEFAULT_TIMEOUT_MS = 5000;
const MAX_HTML_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;
const MAX_ARTICLES_PER_SEARCH = 8;

function ipv4ToNumber(address) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return parts.reduce((value, part) => (value * 256) + part, 0);
}

function isBlockedIPv4(address) {
  const value = ipv4ToNumber(address);
  if (value === null) return true;
  const blocked = [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10],
    ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
    ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24],
    ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
    ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]
  ];
  return blocked.some(([network, bits]) => {
    const base = ipv4ToNumber(network);
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return ((value >>> 0) & mask) === ((base >>> 0) & mask);
  });
}

function ipv6ToBigInt(address) {
  let value = String(address).toLowerCase().split("%")[0];
  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    const ipv4 = ipv4ToNumber(value.slice(lastColon + 1));
    if (ipv4 === null) return null;
    const high = ((ipv4 >>> 16) & 0xffff).toString(16);
    const low = (ipv4 & 0xffff).toString(16);
    value = value.slice(0, lastColon + 1) + high + ":" + low;
  }
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some(group => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.reduce((total, group) => (total << 16n) | BigInt("0x" + group), 0n);
}

export function isPublicAddress(address) {
  const family = isIP(String(address || ""));
  if (family === 4) return !isBlockedIPv4(address);
  if (family !== 6) return false;
  const value = ipv6ToBigInt(address);
  if (value === null) return false;
  // Permit globally routable unicast (2000::/3) only. Exclude documentation,
  // 6to4 and other special-use ranges even if a resolver returns them.
  if ((value >> 125n) !== 1n) return false;
  if ((value >> 96n) === 0x20010db8n) return false; // 2001:db8::/32
  if ((value >> 112n) === 0x2002n) return false; // 2002::/16
  if ((value >> 108n) === 0x3fff0n) return false; // 3fff::/20
  if ((value >> 105n) === 0x200100n) return false; // 2001:0000::/23 special-purpose
  return true;
}

export function validateArticleUrl(input) {
  try {
    const url = new URL(String(input || ""));
    if (url.protocol !== "https:") return { ok: false, reason: "https_required" };
    if (url.username || url.password) return { ok: false, reason: "credentials_not_allowed" };
    if (url.port && url.port !== "443") return { ok: false, reason: "nonstandard_port" };
    if (!url.pathname || url.pathname === "/") return { ok: false, reason: "not_article_path" };
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || host === "localhost" || host.endsWith(".localhost") ||
        host.endsWith(".local") || host.endsWith(".internal") ||
        host.endsWith(".test") || host.endsWith(".invalid")) {
      return { ok: false, reason: "non_public_host" };
    }
    if (isIP(host)) return { ok: false, reason: "ip_literal_not_allowed" };
    url.hash = "";
    url.port = "";
    return { ok: true, url };
  } catch {
    return { ok: false, reason: "invalid_url" };
  }
}

async function resolvePublicHost(hostname, timeoutMs = 1800) {
  let timer;
  try {
    const records = await Promise.race([
      lookup(hostname, { all: true, verbatim: true }),
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("publisher_dns_timeout")), timeoutMs);
      })
    ]);
    if (!records.length || records.some(record => !isPublicAddress(record.address))) {
      throw new Error("Host did not resolve exclusively to public addresses");
    }
    return records[0];
  } finally {
    clearTimeout(timer);
  }
}

async function getPinnedPublicAddress(hostname, resolver, timeoutMs) {
  const address = await resolver(hostname, timeoutMs);
  if (!address || !isPublicAddress(address.address) ||
      ![4, 6].includes(address.family)) {
    throw new Error("Host did not resolve exclusively to public addresses");
  }
  return address;
}

function requestHtml(url, address, timeoutMs, { readBody = true } = {}) {
  return new Promise((resolve, reject) => {
    const request = https.request({
      protocol: "https:",
      hostname: url.hostname,
      port: 443,
      family: address.family,
      path: url.pathname + url.search,
      method: "GET",
      servername: url.hostname,
      lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Encoding": "identity"
      }
    }, response => {
      const status = Number(response.statusCode || 0);
      const location = response.headers.location || "";
      if ([301, 302, 303, 307, 308].includes(status)) {
        response.resume();
        resolve({ status, location });
        return;
      }
      const contentType = String(response.headers["content-type"] || "").toLowerCase();
      if (status !== 200) {
        response.resume();
        reject(new Error("publisher_http_" + status));
        return;
      }
      if (!readBody) {
        response.resume();
        resolve({ status, contentType });
        return;
      }
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        response.resume();
        reject(new Error("publisher_not_html"));
        return;
      }
      const chunks = [];
      let bytes = 0;
      response.on("data", chunk => {
        bytes += chunk.length;
        if (bytes > MAX_HTML_BYTES) {
          request.destroy(new Error("publisher_page_too_large"));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => resolve({
        status,
        html: Buffer.concat(chunks).toString("utf8"),
        contentType
      }));
      response.on("error", reject);
    });
    const absoluteTimeout = setTimeout(
      () => request.destroy(new Error("publisher_page_timeout")),
      timeoutMs
    );
    request.setTimeout(timeoutMs, () => request.destroy(new Error("publisher_page_timeout")));
    request.on("close", () => clearTimeout(absoluteTimeout));
    request.on("error", reject);
    request.end();
  });
}

export async function resolveSafeArticleUrl(input, {
  timeoutMs = 3500,
  resolveHost = resolvePublicHost,
  requestPage = requestHtml
} = {}) {
  let current = input;
  const deadline = Date.now() + Math.max(1000, timeoutMs);
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    const validation = validateArticleUrl(current);
    if (!validation.ok) return { ok: false, reason: validation.reason };
    const url = validation.url;
    try {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) return { ok: false, reason: "publisher_page_timeout" };
      const address = await getPinnedPublicAddress(url.hostname, resolveHost, Math.min(remainingMs, 1800));
      const response = await requestPage(url, address, remainingMs, { readBody: false });
      if (response.status === 200) return { ok: true, url: url.href };
      if (![301, 302, 303, 307, 308].includes(response.status) ||
          !response.location || redirect === MAX_REDIRECTS) {
        return { ok: false, reason: "publisher_redirect_limit" };
      }
      const next = new URL(response.location, url);
      const nextValidation = validateArticleUrl(next.href);
      if (!nextValidation.ok) return { ok: false, reason: "unsafe_publisher_redirect" };
      current = nextValidation.url.href;
    } catch (error) {
      return { ok: false, reason: String(error?.message || "publisher_redirect_failed").slice(0, 80) };
    }
  }
  return { ok: false, reason: "publisher_redirect_limit" };
}

async function fetchPublisherPage(input, {
  timeoutMs = DEFAULT_TIMEOUT_MS,
  resolveHost = resolvePublicHost,
  requestPage = requestHtml
} = {}) {
  let current = input;
  const deadline = Date.now() + Math.max(1000, timeoutMs);
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    const validation = validateArticleUrl(current);
    if (!validation.ok) throw new Error(validation.reason);
    const url = validation.url;
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new Error("publisher_page_timeout");
    const address = await getPinnedPublicAddress(url.hostname, resolveHost, Math.min(remainingMs, 1800));
    const response = await requestPage(url, address, remainingMs, { readBody: true });
    if (response.status === 200) return { ...response, finalUrl: url.href };
    if (!response.location || redirect === MAX_REDIRECTS) throw new Error("publisher_redirect_limit");
    const next = new URL(response.location, url);
    const nextValidation = validateArticleUrl(next.href);
    if (!nextValidation.ok) throw new Error("unsafe_publisher_redirect");
    current = nextValidation.url.href;
  }
  throw new Error("publisher_redirect_limit");
}

function decodeHtml(value = "") {
  return String(value)
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_match, code) => {
      const number = Number(code);
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : "";
    })
    .replace(/&#x([\da-f]+);/gi, (_match, code) => {
      const number = parseInt(code, 16);
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : "";
    });
}

function readAttribute(tag, name) {
  const match = String(tag).match(new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  return decodeHtml(match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}

function findMeta(html, selectors) {
  const tags = String(html).match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const name = (readAttribute(tag, "property") || readAttribute(tag, "name") || readAttribute(tag, "itemprop")).toLowerCase();
    if (selectors.includes(name)) {
      const content = readAttribute(tag, "content");
      if (content) return content;
    }
  }
  return "";
}

function findJsonLdDate(html) {
  const scripts = String(html).match(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const script of scripts) {
    const raw = script.replace(/^<script\b[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    try {
      const data = JSON.parse(raw);
      const stack = Array.isArray(data) ? [...data] : [data];
      while (stack.length) {
        const item = stack.pop();
        if (!item || typeof item !== "object") continue;
        if (Array.isArray(item)) { stack.push(...item); continue; }
        if (item.datePublished) return String(item.datePublished);
        if (item["@graph"]) stack.push(item["@graph"]);
        if (item.mainEntity) stack.push(item.mainEntity);
      }
    } catch { /* malformed publisher JSON-LD is ignored */ }
  }
  return "";
}

function extractPageText(html) {
  let source = String(html);
  const articleBlocks = [
    ...source.matchAll(/<(article|main)\b[^>]*>([\s\S]*?)<\/\1>/gi)
  ].map(match => match[2]);
  if (articleBlocks.length) {
    source = articleBlocks.sort((a, b) => b.length - a.length)[0];
  }
  source = source
    .replace(/<(script|style|svg|noscript|nav|footer|header|aside|form)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--([\s\S]*?)-->/g, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeHtml(source).replace(/\s+/g, " ").trim().slice(0, 1800);
}

function normalizeTitle(value) {
  return decodeHtml(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function headlineSimilarity(first, second) {
  const a = new Set(normalizeTitle(first).split(/\s+/).filter(word => word.length > 2));
  const b = new Set(normalizeTitle(second).split(/\s+/).filter(word => word.length > 2));
  if (!a.size || !b.size) return 0;
  let overlap = 0;
  for (const word of a) if (b.has(word)) overlap++;
  return overlap / Math.max(a.size, b.size);
}

export function extractArticleMetadata(html) {
  const titleTag = String(html).match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = findMeta(html, ["og:title", "twitter:title"]) ||
    (titleTag ? decodeHtml(titleTag[1]).replace(/\s+/g, " ").trim() : "");
  const publishedAt = findMeta(html, [
    "article:published_time", "datepublished", "date", "parsely-pub-date", "pubdate"
  ]) || findJsonLdDate(html) ||
    (String(html).match(/<time\b[^>]*datetime\s*=\s*["']([^"']+)["']/i)?.[1] || "");
  return {
    title: title.slice(0, 300),
    publishedAt: decodeHtml(publishedAt).slice(0, 100),
    text: extractPageText(html)
  };
}

async function verifyOneArticle(result, options) {
  const validation = validateArticleUrl(result?.url);
  if (!validation.ok) {
    return { ...result, verification: { status: "not_checked", reason: validation.reason } };
  }
  try {
    const page = await fetchPublisherPage(validation.url.href, options);
    const metadata = extractArticleMetadata(page.html);
    const similarity = headlineSimilarity(result?.title || "", metadata.title);
    const headlineMatched = Boolean(metadata.title && similarity >= 0.45);
    const readableTextAvailable = metadata.text.length >= 160;
    return {
      ...result,
      url: page.finalUrl,
      domain: new URL(page.finalUrl).hostname.replace(/^www\./i, ""),
      verification: {
        status: readableTextAvailable && headlineMatched
          ? "page_retrieved_headline_matched"
          : readableTextAvailable
            ? "page_retrieved_headline_mismatch"
            : "page_retrieved_insufficient_text",
        pageRetrieved: true,
        readableTextAvailable,
        headlineMatched,
        headlineSimilarity: Number(similarity.toFixed(2)),
        finalUrl: page.finalUrl,
        pageTitle: metadata.title,
        pagePublishedAt: metadata.publishedAt,
        articleText: metadata.text
      }
    };
  } catch (error) {
    return {
      ...result,
      verification: {
        status: "page_unavailable",
        pageRetrieved: false,
        reason: String(error?.message || "page_fetch_failed").slice(0, 80)
      }
    };
  }
}

export async function verifyArticlePages(results = [], options = {}) {
  const input = Array.isArray(results) ? results : [];
  const limit = Math.max(0, Math.min(MAX_ARTICLES_PER_SEARCH, Number(options.limit) || MAX_ARTICLES_PER_SEARCH));
  const selected = input.slice(0, limit);
  const verified = await Promise.all(selected.map(result =>
    verifyOneArticle(result, {
      timeoutMs: Math.max(1000, Math.min(7000, Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS)),
      resolveHost: options.resolveHost,
      requestPage: options.requestPage
    })
  ));
  return [
    ...verified,
    ...input.slice(limit).map(result => ({
      ...result,
      verification: { status: "not_checked_limit", pageRetrieved: false }
    }))
  ];
}
