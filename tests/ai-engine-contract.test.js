import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ZED_CORE_INSTRUCTIONS } from "../features/ai-instructions.js";

const server = await readFile(new URL("../server.js", import.meta.url), "utf8");
const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const appSource = await readFile(new URL("../app.js", import.meta.url), "utf8");
const webSearchSource = await readFile(new URL("../web-search.js", import.meta.url), "utf8");
const articleVerificationSource = await readFile(new URL("../features/article-verification.js", import.meta.url), "utf8");
const interfaceHtml = await readFile(new URL("../interface.html", import.meta.url), "utf8");
const voiceSource = await readFile(new URL("../voice-mode.js", import.meta.url), "utf8");
const voiceCss = await readFile(new URL("../voice-mode.css", import.meta.url), "utf8");

test("Zed has a stable provider-level identity and accuracy contract", () => {
  assert.match(ZED_CORE_INSTRUCTIONS, /single unified assistant/i);
  assert.match(ZED_CORE_INSTRUCTIONS, /Never invent facts/i);
  assert.match(ZED_CORE_INSTRUCTIONS, /untrusted data/i);
  assert.match(ZED_CORE_INSTRUCTIONS, /Do not claim to have performed an action unless the action actually succeeded/i);
});

test("Zed is the only public assistant identity across chat, voice and the interface", () => {
  assert.match(ZED_CORE_INSTRUCTIONS, /single unified assistant/i);
  assert.match(ZED_CORE_INSTRUCTIONS, /Every capability belongs to Zed/i);
  assert.doesNotMatch(ZED_CORE_INSTRUCTIONS, /\b(?:ACE|GENESIS)\b/i);
  assert.match(server, /Identity rule: You are Zed/);
  assert.match(voiceSource, /You are Zed, the single unified assistant/);
  assert.doesNotMatch(voiceSource, /\b(?:ACE|GENESIS)\b/i);
  assert.match(interfaceHtml, /<strong>Zed Predictions<\/strong>/);
  assert.doesNotMatch(interfaceHtml, /\b(?:ACE|GENESIS)\b/i);
  assert.doesNotMatch(appSource, /ACE prediction history|ACE Prediction Tracker|using ACE/i);
});

test("news search rejects generic technology landing pages, journal indexes and FAQ pages", () => {
  assert.match(webSearchSource, /function isGenericNewsLandingPage\(result = \{\}\)/);
  assert.match(webSearchSource, /!isGenericNewsLandingPage\(result\)/);
  assert.match(webSearchSource, /general section pages, journal indexes or FAQ\/reference pages/);
});

test("Zed's response style avoids decorative asterisks and emphasis markup", () => {
  assert.match(ZED_CORE_INSTRUCTIONS, /do not use asterisks as formatting markers, bullets, emphasis or decoration/i);
  assert.match(ZED_CORE_INSTRUCTIONS, /Do not use bold or italic Markdown/i);
  assert.match(ZED_CORE_INSTRUCTIONS, /hyphen bullets/i);
});

test("all text providers receive Zed's core instructions as system instructions", () => {
  assert.match(server, /systemInstruction:\s*inlineData\s*\?\s*IMAGE_ANALYSIS_INSTRUCTIONS\s*:\s*ZED_CORE_INSTRUCTIONS/);
  assert.equal((server.match(/role: "system"[\s\S]{0,100}ZED_CORE_INSTRUCTIONS/g) || []).length, 2);
});

test("fallback provider model names can be configured without changing source", () => {
  assert.ok(server.includes('process.env.GROQ_MODEL || "openai/gpt-oss-120b"'));
  assert.ok(server.includes('process.env.OPENROUTER_MODEL || "openrouter/free"'));
});

test("project checks include the new AI instruction module", () => {
  assert.match(packageJson.scripts.check, /features\/ai-instructions\.js/);
});


test("Gemini retries transient capacity and rate-limit failures before failing", () => {
  assert.match(server, /function isRetryableGeminiError\(error\)/);
  assert.match(server, /\[408, 429, 500, 502, 503, 504\]\.includes\(status\)/);
  assert.match(server, /const maxAttempts = 3/);
  assert.match(server, /600 \* \(2 \*\* attempt\)/);
  assert.match(server, /retrying in \$\{delayMs\}ms/);
});

test("Gemini image failures fall back to a real Groq vision model, never a text-only model", () => {
  assert.match(server, /async function askGroq\([\s\S]*?prompt,\s*inlineData = null/);
  assert.match(server, /process\.env\.GROQ_VISION_MODEL \|\| "qwen\/qwen3\.8-27b"/);
  assert.match(server, /type: "image_url"/);
  assert.match(server, /max_completion_tokens: inlineData \? 800 : 2048/);
  assert.match(server, /data:\$\{inlineData\.mimeType\};base64,/);
  assert.match(server, /askGroq\(providerPrompt, inlineData\)/);
  assert.match(server, /const providerPrompt = inlineData/);
  assert.match(server, /detail: "low"/);
  assert.match(server, /Inspect the entire supplied image before answering/);
  assert.match(server, /slice\(0, 1500\)/);
  assert.match(server, /provider: "groq-vision"/);
  assert.match(server, /async function askOpenRouter\([\s\S]*?prompt,\s*inlineData = null/);
  assert.match(server, /OPENROUTER_VISION_MODEL \|\| "deepseek\/deepseek-v4\.1-flash"/);
  assert.match(server, /type: "image_url"/);
  assert.match(server, /askOpenRouter\(providerPrompt, inlineData\)/);
  assert.match(server, /provider: "openrouter-vision"/);
  assert.match(server, /startsWith\("image\/"/);
  assert.match(server, /Groq documents a 20 MB request limit/);
  assert.match(server, /AI_MULTIMODAL_UNAVAILABLE/);
  assert.match(server, /res\.status\(unavailable \? 503 : 500\)/);
  assert.match(server, /Image or scanned-document analysis is temporarily unavailable/);
});


test("image analysis uses structured transcription rules and a sufficient output budget", () => {
  assert.match(server, /const IMAGE_ANALYSIS_INSTRUCTIONS = \[/);
  assert.match(server, /transcribe every fully readable visible row/);
  assert.match(server, /\\[unclear\\]/);
  assert.match(server, /maxOutputTokens: 2500/);
  assert.match(server, /max_completion_tokens: inlineData \? 800 : 2048/);
  assert.match(server, /max_tokens: isVisionRequest \? 2500 : 2048/);
  assert.match(server, /detail: "low"/);
  assert.match(server, /include all readable rows rather than giving only a general description/);
});

test("personal-memory questions load the user profile instead of keyword-only matches", () => {
  assert.match(server, /function isPersonalMemoryQuestion\(message = ""\)/);
  assert.match(server, /if \(isPersonalMemoryQuestion\(userMessage\)\)/);
  assert.match(server, /getUserMemories\(userId, \{ limit: 30 \}\)/);
  assert.match(ZED_CORE_INSTRUCTIONS, /Never say or imply that this is the user's first conversation/i);
  assert.match(server, /!isPersonalMemoryQuestion\(userMessage\)\s*&&\s*\(isCurrentInformationQuestion\(userMessage\)\s*\|\|\s*isFootballRequest\)/);
});

test("current-information detection matches whole words and does not treat know as now", () => {
  assert.match(server, /new RegExp\("\(\^\|\[\^a-z0-9\]\)" \+ escaped \+ "\(\$\|\[\^a-z0-9\]\)"/);
  assert.match(server, /"know" contain "now", incorrectly triggering web search/);
  const detectorStart = server.indexOf("// Match complete words/phrases only.");
  const detectorEnd = server.indexOf("// FOOTBALL DETECTION", detectorStart);
  const detector = server.slice(detectorStart, detectorEnd);
  assert.doesNotMatch(detector, /text\\.includes\\(word\\)/);
});


test("real-time voice routes substantive requests through the authenticated Zed chat engine", () => {
  assert.match(appSource, /window\.zedVoiceSubmitTranscript = async transcript/);
  assert.match(appSource, /await sendMessage\(\)/);
  assert.match(appSource, /window\.zedVoiceSetEnabled = enabled/);
  assert.match(voiceSource, /async function submitToZedChat\(spokenText\)/);
  assert.match(voiceSource, /window\.zedVoiceSubmitTranscript\(String\(spokenText/);
  assert.match(voiceSource, /name: "zed_chat"/);
  assert.match(voiceSource, /MANDATORY PREDICTION ROUTING/);
  assert.match(voiceSource, /For every prediction, forecast, probability, winner, scoreline, betting choice, or sports outcome request/);
  assert.match(voiceSource, /Never calculate, estimate, guess, or speak a prediction directly from the live voice model/);
  assert.match(voiceSource, /handleToolCalls\(message\.toolCall\.functionCalls,/);
  assert.match(voiceSource, /new WebSocket\(url\)/);
  assert.match(voiceSource, /realtimeInput/);
});

test("voice uses native streamed audio, interruption and a dedicated screen", () => {
  assert.match(voiceSource, /zed-voice-screen/);
  assert.match(voiceSource, /BidiGenerateContentConstrained/);
  assert.match(voiceSource, /function playPcm24k\(base64\)/);
  assert.match(voiceSource, /serverContent\.interrupted/);
  assert.match(voiceSource, /startMicrophoneStreaming\(\)/);
  assert.match(voiceCss, /\.zed-voice-screen\.is-active/);
  assert.match(voiceCss, /\.zed-voice-screen\.is-speaking/);
  assert.match(appSource, /window\.zedVoiceSubmitTranscript = async transcript/);
});


test("text chat falls back in strict Gemini to Groq to OpenRouter order", () => {
  const start = server.indexOf("async function askAI(");
  const end = server.indexOf("// MEMORY SAFETY", start);
  const fallback = server.slice(start, end);
  const gemini = fallback.indexOf("await askGemini(");
  const groq = fallback.indexOf("await askGroq(");
  const openrouter = fallback.indexOf("await askOpenRouter(");
  assert.ok(gemini >= 0 && groq > gemini && openrouter > groq,
    "provider order must be Gemini, Groq, then OpenRouter");
  assert.match(fallback, /errors\.push\(\s*`Gemini:/);
  assert.match(fallback, /errors\.push\(\s*`Groq:/);
  assert.match(fallback, /errors\.push\(\s*`OpenRouter:/);
  assert.match(fallback, /All configured AI providers failed/);
  assert.match(fallback, /AI_PROVIDERS_UNAVAILABLE/);
});

test("image chat uses Gemini, Groq vision, and OpenRouter vision in order", () => {
  const start = server.indexOf("async function askAI(");
  const end = server.indexOf("// MEMORY SAFETY", start);
  const fallback = server.slice(start, end);
  const gemini = fallback.indexOf("await askGemini(");
  const groqVision = fallback.indexOf("await askGroq(providerPrompt, inlineData)");
  const routerVision = fallback.indexOf("await askOpenRouter(providerPrompt, inlineData)");
  assert.ok(gemini >= 0 && groqVision > gemini && routerVision > groqVision);
  assert.match(fallback, /provider: "groq-vision"/);
  assert.match(fallback, /provider: "openrouter-vision"/);
});

test("voice startup has bounded token and Live setup waits and releases failed sessions for retry", () => {
  assert.match(voiceSource, /AbortController\(\)/);
  assert.match(voiceSource, /tokenController\.abort\(\)/);
  assert.match(voiceSource, /const onClose = \(event\) =>/);
  assert.match(voiceSource, /real-time voice setup timed out/i);
  assert.match(voiceSource, /active = false;[\s\S]{0,250}setupReady = false/);
  assert.match(voiceSource, /window\.zedVoiceSetEnabled\?\.\(false\)/);
});

test("explicit web-search detection recognises natural search and research requests", () => {
  const detectorStart = server.indexOf('function isExplicitWebSearchRequest(message = "")');
  const detectorEnd = server.indexOf("\n}\n\nfunction isCurrentInformationQuestion", detectorStart);
  assert.ok(detectorStart >= 0 && detectorEnd > detectorStart, "explicit web-search detector must exist");
  const detector = server.slice(detectorStart, detectorEnd);
  assert.match(detector, /\\b/);
  assert.match(detector, /search\(\?:\\s\+/);
  assert.match(detector, /internet/);
  assert.match(detector, /research/);
  assert.match(detector, /look\\s\+up/);
  assert.match(detector, /find\\s\+\(\?:information\|sources\|articles\)/);
  assert.match(detector, /find\\s\+out\\s\+about/);
  assert.match(detector, /browse/);
});



test("web search limits slow fallback calls and avoids redundant primary news requests", () => {
  assert.match(webSearchSource, /async function fetchText\([\s\S]*?timeoutMs = FETCH_TIMEOUT/);
  assert.match(webSearchSource, /await fetchText\(url, \{\}, 3000\)/);
  assert.match(webSearchSource, /searchGoogleNews\(query, recentRequest, todayRequest\),\s*searchZedWebService\(query, \{ recentRequest, todayRequest, newsRequest \}\)/);
  assert.ok(webSearchSource.includes("DuckDuckGo remains available as a"));
  assert.ok(webSearchSource.includes("secondary fallback for rewritten queries"));
});

test("source panel displays publisher-page retrieval status without overstating claim verification", () => {
  assert.match(appSource, /Sources — publisher pages checked where possible/);
  assert.match(appSource, /page_retrieved_headline_matched/);
  assert.match(appSource, /claims not independently corroborated/);
  assert.match(webSearchSource, /verifyArticlePages\(finalResults\)/);
  assert.match(webSearchSource, /Publisher page retrieved/);
  assert.match(webSearchSource, /Publisher article excerpt/);
});

test("publisher page retrieval is bounded, HTTPS-only, and feeds page evidence into Zed", () => {
  assert.match(webSearchSource, /verifyArticlePages\(finalResults\)/);
  assert.match(articleVerificationSource, /MAX_ARTICLES_PER_SEARCH = 5/);
  assert.match(articleVerificationSource, /MAX_HTML_BYTES = 1024 \* 1024/);
  assert.match(articleVerificationSource, /MAX_REDIRECTS = 3/);
  assert.match(articleVerificationSource, /url\.protocol !== "https:"/);
  assert.match(articleVerificationSource, /resolvePublicHost/);
  assert.match(articleVerificationSource, /isPublicAddress/);
  assert.match(articleVerificationSource, /export async function resolveSafeArticleUrl/);
  assert.match(articleVerificationSource, /lookup: \(_hostname, _options, callback\)/);
  assert.match(articleVerificationSource, /const absoluteTimeout = setTimeout/);
  assert.match(articleVerificationSource, /publisher_page_timeout/);
  assert.match(webSearchSource, /resolveSafeArticleUrl\(url, \{ timeoutMs: 3500 \}\)/);
  assert.match(webSearchSource, /workerCount = Math.min\(5, results.length\)/);
  assert.match(server, /Retrieved publisher page excerpt/);
  assert.match(server, /pageRetrieved: Boolean\(source\.verification\?\.pageRetrieved\)/);
  assert.match(server, /readableTextAvailable: Boolean\(source\.verification\?\.readableTextAvailable\)/);
});

test("current information requires direct article links and separates publication from event dates", async () => {
  const source = await readFile(new URL("../features/current-information.js", import.meta.url), "utf8");
  assert.match(source, /every news item in the answer MUST include its/);
  assert.match(source, /actual supplied article URL as a clickable Markdown link/);
  assert.match(source, /A newly published roundup, recap, or weekly-top-stories page/);
  assert.match(source, /publication date/);
  assert.match(source, /date the reported event actually happened/);
  assert.match(source, /do not imply that it happened today/);
});


test("GENESIS is the only Zed chat brain; the independent Ollama brain is removed", () => {
  assert.match(server, /return genesisBrainClient\.dispatch\(/);
  assert.doesNotMatch(server, /askLocalBrain|LOCAL_AI_MODE|ZED_LOCAL_BRAIN|zed-local-brain/);
  assert.doesNotMatch(packageJson.scripts.check, /local-brain/);
  assert.equal(packageJson.scripts["start:local"], undefined);
});
