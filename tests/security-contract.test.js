import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { zipSync } from "fflate";
import * as XLSX from "xlsx";
import { getFootballRequestType } from "../features/football.js";

const [server, history, memory, app, pkg, html, fileAnalysis, webSearchModule, uiEnhancements, css, genesisPrediction] = await Promise.all([
  readFile(new URL("../server.js", import.meta.url), "utf8"),
  readFile(new URL("../storage/chat-history.js", import.meta.url), "utf8"),
  readFile(new URL("../features/memory.js", import.meta.url), "utf8"),
  readFile(new URL("../app.js", import.meta.url), "utf8"),
  readFile(new URL("../package.json", import.meta.url), "utf8"),
  readFile(new URL("../interface.html", import.meta.url), "utf8"),
  readFile(new URL("../features/file-analysis.js", import.meta.url), "utf8"),
  readFile(new URL("../web-search.js", import.meta.url), "utf8"),
  readFile(new URL("../ui-enhancements.js", import.meta.url), "utf8"),
  readFile(new URL("../styles.css", import.meta.url), "utf8"),
  readFile(new URL("../brain/src/brain/modules/prediction.ts", import.meta.url), "utf8")
]);
const aiInstructions = await readFile(new URL("../features/ai-instructions.js", import.meta.url), "utf8");

test("Gemini Live setup omits unsupported toolConfig and retains the Zed chat function", async () => {
  const serverSource = await readFile(new URL("../server.js", import.meta.url), "utf8");
  const voiceSource = await readFile(new URL("../voice-mode.js", import.meta.url), "utf8");
  assert.doesNotMatch(serverSource, /toolConfig:\s*\{/);
  assert.doesNotMatch(voiceSource, /toolConfig:\s*\{/);
  assert.match(serverSource, /functionDeclarations:\s*\[\{[\s\S]{0,120}name:\s*"zed_chat"/);
  assert.match(voiceSource, /functionDeclarations:\s*\[\{[\s\S]{0,120}name:\s*"zed_chat"/);
});

test("API routes reject missing or invalid Firebase ID tokens", () => {
  assert.match(server, /req\.path\.startsWith\("\/api\/"\)/);
  assert.match(server, /Bearer\\s\+\(\.\+\)/);
  assert.match(server, /verifyIdToken\(match\[1\]\)/);
  assert.match(server, /res\.status\(401\)/);
});


test("new accounts receive fresh conversation IDs instead of a predictable shared key", () => {
  const start = server.indexOf("function getUserConversationId(");
  const end = server.indexOf("function formatHistory(", start);
  const implementation = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.ok(implementation.includes("if (supplied)"));
  assert.ok(implementation.includes('return supplied || "";'));
  assert.ok(!implementation.includes('return `user-${userId}`;'));
});

test("chat saves use a transaction and reject another owner's conversation", () => {
  assert.match(history, /runTransaction\(async transaction/);
  assert.match(history, /existingData\.userId !== safeUserId/);
  assert.match(history, /Conversation ownership mismatch\./);
});

test("new chat creation fails if persistent storage did not confirm the save", () => {
  const start = server.indexOf('app.post(\n  "/api/new-chat"');
  const end = server.indexOf("// DELETE CHAT", start);
  const route = server.slice(start, end);
  assert.match(route, /const persistence =\s*await persistConversation/);
  assert.match(route, /if \(!persistence\?\.persistent\)/);
  assert.match(route, /res\.status\(503\)/);
  assert.ok(route.indexOf("if (!persistence?.persistent)") < route.indexOf("res.json({"));
});

test("chat requests stop if the user message was not persisted", () => {
  const start = server.indexOf('app.post(\n  "/api/chat"');
  const end = server.indexOf("// ============================================================\n// FRONTEND FALLBACK", start);
  const route = server.slice(start, end);
  assert.match(route, /const initialChatPersistence =\s*await persistConversation/);
  assert.match(route, /if \(!initialChatPersistence\?\.persistent\)/);
  assert.match(route, /res\.status\(503\)/);
  assert.match(route, /Your message could not be saved\. Please try again\./);
  assert.ok(route.indexOf("if (!initialChatPersistence?.persistent)") < route.indexOf("// MEMORY: FORGET"));
});

test("chat UI warns when the assistant reply was not saved", () => {
  assert.match(server, /chatPersistent:\s*Boolean\(\s*chatPersistence\?\.persistent/);
  assert.match(app, /data\.chatPersistent === false/);
  assert.match(app, /could not be saved to your chat history/);
});

test("chat deletion verifies ownership inside its transaction", () => {
  assert.match(history, /runTransaction\(async transaction/);
  assert.match(history, /currentDoc\.data\(\)\?\.userId === safeUserId/);
  assert.match(history, /legacyDoc\.data\(\)\?\.userId === safeUserId/);
  assert.match(history, /const currentRef = db\.collection\(COLLECTION\)\.doc\(safeConversationId\)/);
  assert.match(history, /const legacyRef = db\.collection\(LEGACY_COLLECTION\)\.doc\(safeConversationId\)/);
  assert.match(history, /if \(currentOwned\) transaction\.delete\(currentRef\)/);
  assert.match(history, /if \(legacyOwned\) transaction\.delete\(legacyRef\)/);
});

test("public memory deletion requires a matching owner and internal cleanup is private", () => {
  const start = memory.indexOf("export function forgetMemory(");
  const end = memory.indexOf("//", start + 40);
  const implementation = memory.slice(start, end);
  assert.match(implementation, /if \(userId === undefined \|\| userId === null/);
  assert.match(implementation, /memory\.userId !== normalizeUserId\(userId\)/);
  assert.match(implementation, /return deleteMemoryFromCache\(id\)/);
  assert.match(memory, /function deleteMemoryFromCache\(memoryId\)/);
  assert.doesNotMatch(implementation, /userId = null/);
});

test("chat reads return data only after matching the requested owner", () => {
  assert.match(history, /export async function getChat\(userId, conversationId\)/);
  assert.match(history, /if \(data\.userId !== safeUserId\) return null;/);
});

test("memory API uses the authenticated user when deleting a memory", () => {
  assert.match(server, /forgetMemoryAndWait\([\s\S]{0,180}req\.user\.uid/);
});

test("memory lookup rejects a user ID that differs from the authenticated UID", () => {
  assert.match(server, /req\.params\.userId !== req\.user\.uid/);
});

test("uncached conversation IDs must be verified against the authenticated owner's persistent history", () => {
  const chatStart = server.indexOf('app.post(\n  "/api/chat"');
  const chatEnd = server.indexOf("// ============================================================\n// FRONTEND FALLBACK", chatStart);
  const route = server.slice(chatStart, chatEnd);
  const cacheCheck = route.indexOf("!getConversationDetails(conversationId)");
  const ownerLookup = route.indexOf("history.getChat(userId, conversationId)", cacheCheck);
  const freshFallback = route.indexOf('conversationId = "";', ownerLookup);
  const conversationLoad = route.indexOf("getConversation(\n          conversationId", freshFallback);
  assert.ok(cacheCheck >= 0);
  assert.ok(ownerLookup > cacheCheck);
  assert.ok(freshFallback > ownerLookup);
  assert.ok(conversationLoad > freshFallback);
  assert.match(route.slice(cacheCheck, conversationLoad), /if \(!ownedPersistedChat\)/);
});

test("legacy cached conversations are restored only after owner-scoped history verification", () => {
  const chatStart = server.indexOf('app.post(\n  "/api/chat"');
  const chatEnd = server.indexOf("// ============================================================\n// FRONTEND FALLBACK", chatStart);
  const route = server.slice(chatStart, chatEnd);
  const legacyGuard = route.indexOf("!conversation.metadata?.userId");
  const verify = route.indexOf("history.getChat(userId, conversationId)", legacyGuard);
  const assignOwner = route.indexOf("userId\n          };", verify);
  const restoreCall = route.indexOf("await restoreConversation(", verify);
  assert.ok(legacyGuard >= 0);
  assert.ok(verify > legacyGuard);
  assert.ok(assignOwner > verify);
  assert.ok(restoreCall > assignOwner);
  assert.match(route.slice(0, legacyGuard), /Array\.isArray\(conversation\.messages\)[\s\S]*?conversation\.messages\.length > 0/);
});

test("account changes invalidate pending chat and prevent stale data from rendering", () => {
  assert.match(app, /authGeneration: 0/);
  assert.match(app, /const requestGeneration = state\.authGeneration/);
  assert.match(app, /state\.authGeneration !== requestGeneration/);
  assert.match(app, /Discarded a chat response after the signed-in account changed/);
  assert.match(app, /Your Zed account changed during this request/);
  assert.match(app, /removeThinking\(\);[\s\S]{0,100}window\.ZedVoiceMode\?\.stop/);
  assert.match(app, /state\.chats = \[\];[\s\S]{0,180}renderRecentChats\(\)/);
});

test("chat, conversation, and project loads are discarded after account changes", () => {
  assert.match(app, /async function loadChats\(\)[\s\S]*?state\.authGeneration !== requestGeneration/);
  assert.match(app, /async function loadConversation\(conversationId\)[\s\S]*?state\.authGeneration !== requestGeneration/);
  assert.match(app, /async function loadProjects\(\)[\s\S]*?state\.authGeneration !== requestGeneration/);
});

test("memory list and search use only the authenticated Firebase UID", () => {
  assert.match(server, /app\.get\(\s*"\/api\/memory",\s*\(req, res\) => \{[\s\S]{0,180}req\.user\.uid/);
  assert.match(server, /getUserMemories\(\s*userId/);
  assert.match(server, /app\.get\(\s*"\/api\/memory\/search",\s*\(req, res\) => \{[\s\S]{0,180}req\.user\.uid/);
  assert.match(server, /searchMemories\(\s*userId/);
});

test("memory creation assigns the authenticated UID instead of trusting request ownership", () => {
  const start = server.indexOf('app.post(\n  "/api/memory"');
  const end = server.indexOf('// ============================================================', start + 30);
  const route = server.slice(start, end);
  assert.match(route, /const userId =\s*req\.user\.uid/);
  assert.match(route, /remember\(\{[\s\S]*?userId,/);
  assert.doesNotMatch(route, /userId:\s*req\.body\?\.userId/);
});

test("project detail, update, and delete routes verify project ownership", () => {
  assert.match(server, /app\.get\(\s*"\/api\/projects\/:projectId"[\s\S]*?project\.userId !== req\.user\.uid/);
  assert.match(server, /app\.patch\(\s*"\/api\/projects\/:projectId"[\s\S]*?project\.userId !== req\.user\.uid/);
  assert.match(server, /app\.delete\(\s*"\/api\/projects\/:projectId"[\s\S]*?project\.userId !== req\.user\.uid/);
  assert.ok(server.includes("const updated = await updateProject(req.params.projectId"));
  assert.match(server, /const deleted = await deleteProject\(req\.params\.projectId\)/);
});

test("project endpoints hide missing and other users' projects with 404", () => {
  const projectRoutes = server.slice(server.indexOf('app.get(\n  "/api/projects/:projectId"'), server.indexOf('// ============================================================\n// FOOTBALL MEMORY API'));
  assert.equal((projectRoutes.match(/res\.status\(404\)/g) || []).length, 4);
  assert.match(projectRoutes, /Project not found\./);
});

test("project memory creation is scoped to the authenticated user and project", () => {
  assert.match(server, /app\.post\(\s*"\/api\/projects\/:projectId\/memories"[\s\S]*?userId: req\.user\.uid/);
  assert.match(server, /rememberProject\(\{[\s\S]*?projectId: req\.params\.projectId/);
  assert.match(memory, /export function rememberProject\([\s\S]*?project\.userId !==\s*normalizeUserId\(\s*userId\s*\)/);
});

test("project memory API waits for Firestore before confirming a save", () => {
  assert.match(server, /persistMemoryAndWait/);
  const start = server.indexOf('app.post(\n  "/api/projects/:projectId/memories"');
  const end = server.indexOf("// ============================================================\n// FOOTBALL MEMORY API", start);
  const route = server.slice(start, end);
  assert.match(route, /async \(req, res\)/);
  assert.match(route, /await persistMemoryAndWait\(result\.memory\)/);
  assert.match(route, /res\.status\(503\)/);
  assert.ok(route.indexOf("await persistMemoryAndWait") < route.indexOf("return res.status(result.created ? 201 : 200)"));
});

test("project deletion awaits Firestore cleanup before clearing the cache", () => {
  const start = memory.indexOf("export async function deleteProject");
  const end = memory.indexOf("// PROJECT MEMORY", start + 30);
  const implementation = memory.slice(start, end);
  assert.match(implementation, /await Promise\.all\(\[/);
  assert.match(implementation, /firestoreDeleteAndWait\("zedMemories", memoryId\)/);
  assert.match(implementation, /firestoreDeleteAndWait\("zedProjects", id\)/);
  assert.ok(implementation.indexOf("await Promise.all") < implementation.indexOf("memories.delete(memoryId)"));
  assert.ok(implementation.indexOf("await Promise.all") < implementation.indexOf("projects.delete(id)"));
});

test("project delete API waits for persistence and returns retryable failure", () => {
  assert.match(server, /const deleted = await deleteProject\(req\.params\.projectId\)/);
  assert.match(server, /res\.status\(503\)/);
  assert.match(server, /Project deletion could not be completed/);
});

test("project memory cannot be attached by a different user", () => {
  const start = memory.indexOf("export function rememberProject");
  const end = memory.indexOf("// FOOTBALL MEMORY", start + 30);
  const implementation = memory.slice(start, end);
  assert.match(implementation, /project\.userId !==\s*normalizeUserId\(\s*userId\s*\)/);
  assert.match(implementation, /reason:\s*"user-mismatch"/);
});

test("project updates cannot overwrite project ownership", () => {
  const start = server.indexOf('app.patch(\n  "/api/projects/:projectId"');
  const end = server.indexOf('app.delete(\n  "/api/projects/:projectId"', start);
  const route = server.slice(start, end);
  assert.match(route, /project\.userId !== req\.user\.uid/);
  assert.match(route, /updateProject\(req\.params\.projectId, \{[\s\S]*?name: req\.body\?\.name[\s\S]*?description: req\.body\?\.description[\s\S]*?metadata: req\.body\?\.metadata/);
  assert.doesNotMatch(route, /userId:\s*req\.body\?\.userId/);
});

test("project listing is scoped to the authenticated user", () => {
  assert.match(server, /app\.get\(\s*"\/api\/projects"[\s\S]*?getUserProjects\(\s*req\.user\.uid\s*\)/);
});


test("project creation and updates await confirmed Firestore persistence", () => {
  assert.match(memory, /async function firestoreWriteAndWait\([\s\S]*?await firestore[\s\S]*?\.set\(cloneForFirestore\(data\)\)/);
  assert.match(memory, /async function persistProject\([\s\S]*?await firestoreWriteAndWait\([\s\S]*?"zedProjects"/);
  const createStart = memory.indexOf("export async function createProject");
  const createEnd = memory.indexOf("// GET PROJECT", createStart);
  const createImpl = memory.slice(createStart, createEnd);
  assert.match(createImpl, /await persistProject\(project\)/);
  assert.ok(createImpl.indexOf("await persistProject(project)") < createImpl.indexOf("projects.set("));
  const updateStart = memory.indexOf("export async function updateProject");
  const updateEnd = memory.indexOf("// DELETE PROJECT", updateStart);
  assert.match(memory.slice(updateStart, updateEnd), /await persistProject\(project\)/);
});

test("project create and update APIs await persistence and return retryable failures", () => {
  assert.match(server, /app\.post\(\s*"\/api\/projects",\s*async \(req, res\)/);
  assert.match(server, /const project = await createProject\(/);
  assert.match(server, /Project could not be saved\. Please try again\./);
  assert.match(server, /app\.patch\(\s*"\/api\/projects\/:projectId",\s*async \(req, res\)/);
  assert.match(server, /const updated = await updateProject\(/);
  assert.match(server, /Project changes could not be saved\. Please try again\./);
});


test("memory API waits for Firestore persistence before confirming a save", () => {
  assert.match(memory, /export async function persistMemoryAndWait\(memory\)/);
  assert.match(memory, /await firestoreWriteAndWait\("zedMemories", memory\.id, memory\)/);
  const start = server.indexOf('app.post(\n  "/api/memory",');
  const end = server.indexOf("// DELETE ONE MEMORY", start);
  const route = server.slice(start, end);
  assert.match(route, /async \(req, res\) =>/);
  assert.match(route, /await persistMemoryAndWait\(result\.memory\)/);
  assert.match(route, /res\.status\(503\)/);
  assert.ok(route.indexOf("await persistMemoryAndWait") < route.indexOf("return res.json({"));
});


test("individual memory deletion waits for Firestore before removing local memory", () => {
  assert.match(memory, /export async function forgetMemoryAndWait\([\s\S]*?await firestoreDeleteAndWait\("zedMemories", id\)/);
  const start = server.indexOf('app.delete(\n  "/api/memory/:memoryId",');
  const end = server.indexOf("// CLEAR ALL USER MEMORY", start);
  const route = server.slice(start, end);
  assert.match(route, /async \(req, res\) =>/);
  assert.match(route, /await forgetMemoryAndWait\(/);
  assert.match(route, /Memory could not be deleted\. Please try again\./);
});


test("clear-all memory waits for every Firestore delete before clearing local state", () => {
  assert.match(memory, /export async function clearUserMemoryAndWait\(userId\)/);
  assert.match(memory, /await Promise\.all\(\[[\s\S]*?firestoreDeleteAndWait\("zedMemories"/);
  const start = server.indexOf('app.delete(\n  "/api/memory/user/:userId",');
  const end = server.indexOf("// MEMORY SEARCH", start);
  const route = server.slice(start, end);
  assert.match(route, /async \(req, res\) =>/);
  assert.match(route, /await clearUserMemoryAndWait\(req\.user\.uid\)/);
  assert.match(route, /Memory could not be cleared\. Please try again\./);
  assert.match(route, /req\.params\.userId !== req\.user\.uid/);
});


test("delete-all chat history chunks Firestore writes below the 500-write limit", () => {
  assert.match(history, /for \(let start = 0; start < docs\.length; start \+= 450\)/);
  assert.match(history, /docs\.slice\(start, start \+ 450\)/);
  assert.match(history, /await batch\.commit\(\)/);
});


test("chat history UI distinguishes unavailable storage from an empty history", () => {
  assert.match(app, /chatHistoryUnavailable: false/);
  assert.match(app, /data\.persistent === false/);
  assert.match(app, /state\.chatHistoryUnavailable = true/);
  assert.match(app, /Chat history is temporarily unavailable/);
});


test("chat deletion preserves local history when persistent deletion fails", () => {
  const start = server.indexOf('"/api/chat/:conversationId"');
  const end = server.indexOf('"/api/chat/:conversationId"', start + 1);
  const route = server.slice(start, end);
  assert.ok(start >= 0, "delete-chat route must exist");
  assert.match(route, /if \(!history\) \{[\s\S]*?res\.status\(503\)/);
  assert.match(route, /catch \(error\) \{[\s\S]*?res\.status\(503\)/);
  assert.ok(route.indexOf("await history.deleteChat") < route.indexOf("deleteConversation(conversationId)"));
});


test("image generation returns a safe error message instead of internal exception details", () => {
  const start = server.indexOf('"/api/generate-image"');
  const end = server.indexOf('"/api/', start + 8);
  const route = server.slice(start, end);
  assert.match(route, /Image generation is temporarily unavailable/);
  assert.doesNotMatch(route, /error:\\s*error\.message/);
});


test("image generation rejects oversized prompts before calling the provider", () => {
  const start = server.indexOf('"/api/generate-image"');
  const end = server.indexOf('"/api/chat"', start + 8);
  const route = server.slice(start, end);
  assert.match(route, /prompt\.length > 2000/);
  assert.match(route, /Image prompts must be 2,000 characters or fewer/);
  assert.ok(route.indexOf("prompt.length > 2000") < route.indexOf("generateCloudflareImage"));
});


test("AI and memory API failures do not expose raw exception messages", () => {
  assert.match(server, /The AI service is temporarily unavailable/);
  assert.match(server, /The memory request could not be completed/);
  const chatStart = server.indexOf('"/api/chat"');
  const chatEnd = server.indexOf("// ============================================================\\n// FRONTEND FALLBACK", chatStart);
  const chatRoute = server.slice(chatStart, chatEnd);
  assert.match(chatRoute, /The request could not be completed/);
  assert.doesNotMatch(chatRoute, /error:\\s*error\.message/);
});


test("uploaded images are restricted to supported image MIME types", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp", "image/gif"]) {
    assert.ok(fileAnalysis.includes(type));
  }
  assert.match(fileAnalysis, /includes\(mimeType\)/);
  assert.match(fileAnalysis, /This image format is not supported/);
});

test("file uploads reject malformed base64 before decoding", () => {
  assert.match(fileAnalysis, /A-Za-z0-9\+\//);
  assert.match(fileAnalysis, /The uploaded file data is invalid/);
  assert.ok(fileAnalysis.indexOf("The uploaded file data is invalid") < fileAnalysis.indexOf("Buffer.from(base64"));
});


test("uploaded filenames are sanitized and length-limited", () => {
  assert.ok(fileAnalysis.includes("const rawFileName = String("));
  assert.match(fileAnalysis, /\.replace\(\/\[\\u0000-\\u001f\\u007f\]\/g/);
  assert.ok(fileAnalysis.includes(".slice(0, 255)"));
  assert.ok(fileAnalysis.includes('|| "uploaded-file"'));
});


test("uploaded files are checked against their actual signatures", () => {
  assert.ok(fileAnalysis.includes("function detectUploadedSignature(buffer)"));
  assert.ok(fileAnalysis.includes('signature !== "application/pdf"'));
  assert.ok(fileAnalysis.includes("signature !== mimeType"));
  assert.ok(fileAnalysis.includes("file contents do not match the file type"));
});

test("file analysis supports presentations, OpenDocument files, ebooks, and source code", () => {
  assert.ok(fileAnalysis.includes('extension === ".pptx"'));
  assert.ok(fileAnalysis.includes('extension === ".odt" || extension === ".odp" || extension === ".epub"'));
  assert.ok(fileAnalysis.includes('".py", ".java", ".c", ".h", ".cpp"'));
  assert.ok(fileAnalysis.includes("extractOfficeOrEbookText"));
  assert.ok(pkg.includes('"fflate"'));
});

test("legacy binary Office files receive an explicit conversion instruction", () => {
  assert.ok(fileAnalysis.includes("Legacy .doc and .ppt files are not supported yet"));
  assert.ok(fileAnalysis.includes("save as DOCX/PPTX or PDF"));
});

test("JSON request limit accommodates base64 expansion for accepted uploads", () => {
  assert.ok(server.includes('limit: "30mb"'));
  assert.ok(fileAnalysis.includes("buffer.length > 18 * 1024 * 1024"));
});

test("browser upload payload is connected to the authenticated chat request", () => {
  assert.ok(app.includes("readFileAsDataURL("));
  assert.ok(app.includes("file:"));
  assert.ok(app.includes("filePayload"));
  assert.ok(app.includes('headers.set("Authorization", `Bearer ${token}`)'));
  assert.ok(app.includes('"Content-Type":'));
});

test("chat route validates uploads before constructing the AI prompt", () => {
  const routeStart = server.indexOf('app.post(\n  "/api/chat"');
  const routeEnd = server.indexOf("// ============================================================\n// FRONTEND FALLBACK", routeStart);
  const route = server.slice(routeStart, routeEnd);
  assert.ok(routeStart >= 0);
  assert.ok(route.includes("await prepareUploadedFile(req.body.file)"));
  assert.ok(route.indexOf("await prepareUploadedFile") < route.indexOf("const prompt ="));
  assert.ok(route.includes("UPLOADED FILE CONTENT"));
  assert.ok(route.includes("uploadedFile?.inlineData && !uploadedFile.extractedText?.trim()"));
});

test("vision-only uploads are not sent to text-only fallback providers", () => {
  const start = server.indexOf("async function askAI(");
  const end = server.indexOf("// ============================================================\n//", start + 30);
  const ai = server.slice(start, end);
  assert.ok(ai.includes("if (inlineData)"));
  assert.ok(ai.includes("AI_MULTIMODAL_UNAVAILABLE"));
  assert.ok(ai.indexOf("if (inlineData)") < ai.indexOf("await askGroq"));
});


test("uploaded images render as the original image and remain linked in chat history", () => {
  assert.match(app, /message\.imageAttachment\?\.id \|\| message\.image/);
  assert.match(app, /message-uploaded-image/);
  assert.match(app, /URL\.createObjectURL\(selectedImage\)/);
  assert.match(app, /\/api\/library\/.*\/content/);
  assert.ok(app.indexOf("if (message.imageAttachment?.id)") < app.indexOf("else if (message.image)"), "persistent image attachments must take priority over expired blob previews");
  assert.match(app, /response\.blob\(\)/);
  assert.match(server, /app\.get\("\/api\/library\/:fileId\/content"/);
  assert.match(server, /This image could not be saved to your conversation/);
  assert.match(server, /saveLibraryFile\(\{[\s\S]*?dataUrl: req\.body\.file\.data/);
  assert.match(server, /uploadedFile\?\.mimeType\?\.startsWith\("image\/"\)/);
  assert.match(server, /imageAttachment/);
  assert.match(css, /\.message-uploaded-image[\s\S]*?object-fit: contain/);
});

test("browser rejects uploads over the server's 18 MB limit before reading them", () => {
  assert.match(app, /const maxUploadBytes =\s*18 \* 1024 \* 1024/);
  assert.match(app, /if \(file\.size > maxUploadBytes\)/);
  assert.match(app, /state\.selectedFile = null/);
  assert.match(app, /fileInput\.value = ""/);
});

test("file picker advertises formats supported by the server and omits unsupported legacy Office files", () => {
  const picker = html.match(/<input[\s\S]*?id="fileInput"[\s\S]*?>/)?.[0] || "";
  for (const extension of [".pdf", ".txt", ".csv", ".docx", ".xlsx", ".pptx", ".odt", ".odp", ".epub", ".png", ".webp", ".py"]) {
    assert.ok(picker.includes(extension), `file picker should allow ${extension}`);
  }
  assert.doesNotMatch(picker, /\.doc(?:,|")/);
});


import { prepareUploadedFile, detectUploadedSignature, validateZipArchive } from "../features/file-analysis.js";

function dataUrl(bytes, mime = "application/octet-stream") {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

test("functional upload parser extracts UTF-8 text and sanitizes the filename", async () => {
  const result = await prepareUploadedFile({
    name: "../notes\u0000.txt",
    type: "text/plain",
    data: dataUrl(Buffer.from("First line\\nSecond line", "utf8"), "text/plain")
  });
  assert.equal(result.fileName, "notes.txt");
  assert.equal(result.extractedText, "First line\\nSecond line");
  assert.equal(result.mimeType, "text/plain");
});

test("functional upload parser rejects malformed base64", async () => {
  await assert.rejects(
    prepareUploadedFile({ name: "notes.txt", type: "text/plain", data: "data:text/plain;base64,%%%invalid%%%" }),
    /uploaded file data is invalid/
  );
});

test("functional upload parser rejects filename/signature mismatches", async () => {
  await assert.rejects(
    prepareUploadedFile({ name: "fake.pdf", type: "application/pdf", data: dataUrl(Buffer.from("this is not a PDF"), "application/pdf") }),
    /do not match the file type/
  );
});

test("functional upload parser preserves supported images as Gemini inline data", async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const result = await prepareUploadedFile({ name: "photo.png", type: "image/png", data: dataUrl(png, "image/png") });
  assert.equal(result.mimeType, "image/png");
  assert.deepEqual(result.inlineData, { mimeType: "image/png", data: png.toString("base64") });
  assert.equal(result.extractedText, "");
});

test("signature detection identifies PDF, PNG, JPEG and ZIP documents", () => {
  assert.equal(detectUploadedSignature(Buffer.from("%PDF-1.7")), "application/pdf");
  assert.equal(detectUploadedSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectUploadedSignature(Buffer.from([0xff, 0xd8, 0xff, 0x00])), "image/jpeg");
  assert.equal(detectUploadedSignature(Buffer.from([0x50, 0x4b, 0x03, 0x04])), "application/zip");
});


test("ZIP archive validation accepts ordinary archives and rejects expansion bombs", () => {
  const ordinary = zipSync({ "word/document.xml": Buffer.from("<document>hello</document>") });
  const stats = validateZipArchive(Buffer.from(ordinary));
  assert.equal(stats.entryCount, 1);
  assert.ok(stats.totalUncompressedBytes > 0);

  const oversized = zipSync({ "word/document.xml": Buffer.alloc(4096, 65) });
  assert.throws(
    () => validateZipArchive(Buffer.from(oversized), { maxFileBytes: 1024 }),
    /too large to analyse safely/
  );
});

test("uploaded Office documents reject archives with excessive entry counts before extraction", async () => {
  const entries = Object.fromEntries(
    Array.from({ length: 1001 }, (_, index) => [`word/part-${index}.xml`, Buffer.from("x")])
  );
  const archive = zipSync(entries);
  await assert.rejects(
    prepareUploadedFile({
      name: "oversized.docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      data: dataUrl(Buffer.from(archive), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    }),
    /too many files to analyse safely/
  );
});

test("ZIP archive validation rejects malformed archive metadata", () => {
  assert.throws(
    () => validateZipArchive(Buffer.from("not a zip archive")),
    /damaged or unsupported/
  );
});


test("chat route returns a safe client error when upload analysis fails", () => {
  const routeStart = server.indexOf('app.post(\n  "/api/chat"');
  const routeEnd = server.indexOf("// ============================================================\n// FRONTEND FALLBACK", routeStart);
  const route = server.slice(routeStart, routeEnd);
  assert.match(route, /catch \(uploadError\)/);
  assert.match(route, /res\.status\(400\)/);
  assert.match(route, /The uploaded file could not be analysed\. Check the file type, size, and contents\./);
  assert.doesNotMatch(route, /uploadError\.stack/);
});


test("chat UI compresses large images before base64 encoding and preserves non-image limits", () => {
  assert.match(app, /async function optimizeImageForUpload\(file\)/);
  assert.match(app, /const MAX_OUTPUT_BYTES = 12 \* 1024 \* 1024/);
  assert.match(app, /const maxOriginalBytes = isImageUpload \? 30 \* 1024 \* 1024 : 18 \* 1024 \* 1024/);
  assert.match(app, /This file is too large to analyse\. Please choose a file smaller than 18 MB\./);
  const sendStart = app.indexOf("async function sendMessage()");
  const sendEnd = app.indexOf("sendBtn?.addEventListener", sendStart);
  const sendHandler = app.slice(sendStart, sendEnd);
  assert.ok(sendHandler.indexOf("optimizeImageForUpload(requestFile)") < sendHandler.indexOf("readFileAsDataURL(uploadFile)"));
});

 
test("Groq and OpenRouter requests have bounded provider timeouts", () => {
  const groqStart = server.indexOf("async function askGroq(");
  const openRouterStart = server.indexOf("async function askOpenRouter(");
  const fallbackStart = server.indexOf("async function askAI(");
  const groq = server.slice(groqStart, openRouterStart);
  const openRouter = server.slice(openRouterStart, fallbackStart);
  assert.match(groq, /signal:\s*AbortSignal\.timeout\(60_000\)/);
  assert.match(openRouter, /signal:\s*AbortSignal\.timeout\(60_000\)/);
});


test("all-provider failures return a safe message without leaking provider details", () => {
  const fallbackStart = server.indexOf("async function askAI(");
  const fallbackEnd = server.indexOf("// ============================================================\\n// MEMORY SAFETY", fallbackStart);
  const fallback = server.slice(fallbackStart, fallbackEnd);
  assert.match(fallback, /console\.error\("All configured AI providers failed:", errors\)/);
  assert.match(fallback, /All AI services are temporarily unavailable\. Please try again shortly\./);
  assert.match(fallback, /error\.code = "AI_PROVIDERS_UNAVAILABLE"/);
  assert.doesNotMatch(fallback, /throw new Error\(\s*`All AI services failed/);
});


test("authentication failures do not log raw error messages", () => {
  assert.match(server, /console\.warn\("API authentication failed:", error\.code \|\| "TOKEN_VERIFICATION_FAILED"\)/);
  assert.doesNotMatch(server, /console\.warn\("API authentication failed:", error\.code \|\| error\.message\)/);
});


test("persistent deletion fails closed when Firestore is unavailable", () => {
  const start = memory.indexOf("async function firestoreDeleteAndWait(");
  const end = memory.indexOf("async function firestoreWriteAndWait(", start);
  const helper = memory.slice(start, end);

  assert.match(helper, /if \(!id\)\s*\{\s*return;\s*\}/);
  assert.match(helper, /if \(!firestore\)\s*\{\s*throw new Error\("Firestore is unavailable; data was not deleted\."\);\s*\}/);
  assert.ok(helper.indexOf("throw new Error") < helper.indexOf(".collection(collection)"));
});


test("chat history API does not expose internal persistence errors", () => {
  const start = server.indexOf('"Chat list error:"');
  const end = server.indexOf("// ============================================================\n// USER MEMORY API", start);
  const route = server.slice(start, end);

  assert.match(route, /error: "Chat history is temporarily unavailable\. Please try again\."/);
  assert.doesNotMatch(route, /error:\s*error\.message/);
});


test("explicit web-search instructions are detected and bypass the football-data-only gate", () => {
  assert.match(server, /function isExplicitWebSearchRequest\(message = ""\)/);
  const detectorStart = server.indexOf('function isExplicitWebSearchRequest(message = "")');
  const detectorEnd = server.indexOf("\n}\n\nfunction isCurrentInformationQuestion", detectorStart);
  assert.ok(detectorStart >= 0 && detectorEnd > detectorStart);
  const detector = server.slice(detectorStart, detectorEnd);
  for (const term of ["search", "internet", "research", "look", "find", "browse"]) {
    assert.ok(detector.includes(term), "explicit search detector should include " + term);
  }
  assert.match(server, /explicitWebSearch \|\|\s*\([\s\S]{0,100}!isPersonalMemoryQuestion\(userMessage\)[\s\S]{0,100}isCurrentInformationQuestion\(userMessage\)/);
  assert.match(server, /explicitWebSearch \|\|\s*\([\s\S]{0,250}!shouldUseFootballData\(userMessage\)[\s\S]{0,250}!liveDataIntent\.weatherLocation[\s\S]{0,120}!liveDataIntent\.currency/);
  assert.ok(server.indexOf("const explicitWebSearch =") < server.indexOf("if (\n        (\n          explicitWebSearch"));
});

test("web search strips request framing and retains the actual topic", async () => {
  const { cleanSearchIntent } = await import("../web-search.js");
  const query = cleanSearchIntent(
    "Search the web for Arsenal transfer news and give me three reliable sources with clickable links"
  );
  assert.match(query, /Arsenal/i);
  assert.match(query, /transfer/i);
  assert.doesNotMatch(query, /reliable|clickable|sources|search the web/i);
});

test("web search keeps all three providers and parallel failure isolation", () => {
  assert.match(webSearchModule, /searchGoogleNews\(query, recentRequest, todayRequest\)/);
  assert.match(webSearchModule, /searchBingNews\(query, recentRequest, todayRequest\)/);
  assert.match(webSearchModule, /searchDuckDuckGo\(query\)/);
  assert.match(webSearchModule, /Promise\.allSettled\(searches\)/);
  assert.match(webSearchModule, /\.replace\(\/\\s\+\/g, " "\)/);
});

test("exact-today web searches use publication dates and do not launch a second request burst", () => {
  assert.ok(webSearchModule.includes("if (todayRequest)"));
  assert.ok(webSearchModule.includes("formatDateForZambia(date) === todayInZambia"));
  assert.ok(webSearchModule.includes("const exactTodayResults = allResults.filter(isPublishedToday)"));
  assert.ok(webSearchModule.includes("allResults = exactTodayResults"));
  assert.ok(webSearchModule.includes("Bing, GDELT and configured search APIs already return a wider date"));
  assert.ok(webSearchModule.includes("ageDays >= 0 && ageDays <= 7"));
});


test("clear-all memory queries Firestore by owner before clearing local state", () => {
  assert.match(memory, /async function firestoreDeleteUserRecordsAndWait\(collection, userId\)/);
  assert.match(memory, /\.where\("userId", "==", userId\)/);
  assert.match(memory, /for \(let start = 0; start < snapshot\.docs\.length; start \+= 450\)/);
  const start = memory.indexOf("export async function clearUserMemoryAndWait(userId)");
  const end = memory.indexOf("\nexport ", start + 20);
  const route = memory.slice(start, end);
  assert.match(route, /firestoreDeleteUserRecordsAndWait\("zedMemories", normalizedUserId\)/);
  assert.match(route, /firestoreDeleteUserRecordsAndWait\("zedProjects", normalizedUserId\)/);
});

test("chat API suppresses football source links and validates generic web-source links", () => {
  const start = server.indexOf('app.post(\n  "/api/chat"');
  const end = server.indexOf("// ============================================================\n// FRONTEND FALLBACK", start);
  const route = server.slice(start, end);
  assert.match(route, /webSources:\s*\(!isFootballRequest \|\| isFootballNews\) && Array\.isArray\(searchData\?\.results\)/);
  assert.match(route, /const currentInformation = searchData && \(!isFootballRequest \|\| isFootballNews\)/);
  assert.match(route, /const newsIntelligence =\s*searchData && isFootballNews/);
  assert.match(route, /currentNewsOutputContract/);
  assert.match(route, /const webEvidence = searchData && \(!isFootballRequest \|\| isFootballNews\)/);
  assert.match(route, /For football data and prediction requests, use retrieved web results as supporting evidence/);
  assert.match(route, /const assistantAnswer = isFootballRequest/);
  assert.ok(route.includes(".replace(/https?:\\/\\/"));
  assert.match(route, /Keep the answer compact and results-focused/);
  assert.match(route, /Prediction withheld/);
  assert.match(route, /\["http:", "https:"\]\.includes\(parsed\.protocol\)/);
  assert.match(route, /\.slice\(0, 12\)/);
});

test("GENESIS football predictions require verified numeric provenance and disclose data limitations", () => {
  assert.match(server, /getFootballPredictionEvidence/);
  assert.match(server, /predictionIntent: true/);
  assert.match(server, /footballEvidence: footballPredictionEvidence/);
  assert.doesNotMatch(server, /getAcePredictionChatData/);
  assert.match(genesisPrediction, /evaluateFootballPredictionEvidence/);
  assert.match(genesisPrediction, /homeSamples >= 5 && awaySamples >= 5/);
  assert.match(genesisPrediction, /Never invent injuries, lineups, bookmaker odds, team statistics, kickoff times, or market prices/);
  assert.match(genesisPrediction, /No football prediction issued/);
  assert.match(genesisPrediction, /const llmOptions: RawMatchupOptionInput\[\] = footballPredictionIntent/);
});

test("chat UI renders web sources as safe clickable links", () => {
  assert.match(app, /Array\.isArray\(message\.webSources\)/);
  assert.match(app, /link\.rel = "noopener noreferrer"/);
  assert.match(app, /link\.textContent = source\.title/);
  assert.match(app, /webSources: Array\.isArray\(data\.webSources\)/);
});


test("memory relevance requires lexical overlap before recency can rank a memory", () => {
  const start = memory.indexOf("export function calculateMemoryRelevance(");
  const end = memory.indexOf("RECENCY SCORE", start);
  const relevance = memory.slice(start, end);
  assert.ok(relevance.includes("if (lexicalScore === 0)"));
  assert.ok(relevance.includes("return 0;"));
});


test("responsive interface exposes theme and removable attachment controls", () => {
  assert.match(html, /id="themeToggle"/);
  assert.match(html, /id="selectedFileChip"/);
  assert.match(html, /<script src="ui-enhancements\.js(?:\?[^"]*)?"><\/script>/);
  assert.match(uiEnhancements, /function applyTheme\(theme, persist = true\)/);
  assert.match(uiEnhancements, /remove-file-button/);
  assert.match(uiEnhancements, /state\.selectedFile = null/);
  assert.match(uiEnhancements, /prefers-reduced-motion/);
});

test("interface enhancement syntax is part of the project check command", () => {
  assert.match(pkg, /node --check ui-enhancements\.js/);
});


test("Zed's system prompt defines its own identity without referencing another assistant", () => {
  assert.match(aiInstructions, /You are Zed, the app's single unified assistant/);
  assert.match(aiInstructions, /Every capability belongs to Zed/);
  assert.doesNotMatch(aiInstructions, /ChatGPT|OpenAI assistant/i);
});

test("conversation search shortcut targets the existing search field", () => {
  assert.match(uiEnhancements, /event\.key\.toLowerCase\(\) === "k"/);
  assert.match(uiEnhancements, /document\.getElementById\("chatSearchInput"\)/);
  assert.match(app, /chatSearchInput/);
});


test("memory tokenization splits words on whitespace and ignores common stop words", () => {
  assert.match(memory, /\.replace\(\/\[\^a-z0-9\\s\]\/g, " "\)/);
  assert.match(memory, /\.split\(\/\\s\+\/\)/);
  assert.match(memory, /!MEMORY_STOP_WORDS\.has\(token\)/);
});

test("server exposes only an explicit frontend asset allowlist", () => {
  assert.match(server, /const PUBLIC_ASSETS = new Set\(/);
  assert.match(server, /"interface\.html"/);
  assert.match(server, /"app\.js"/);
  assert.doesNotMatch(server, /express\.static\(__dirname\s*\)/);
});

test("clear-all memory route imports the exact awaited function it calls", () => {
  assert.match(server, /clearUserMemoryAndWait,/);
  assert.match(server, /await clearUserMemoryAndWait\(req\.user\.uid\)/);
  assert.match(memory, /export async function clearUserMemoryAndWait\(userId\)/);
});

test("user prompt cleanup preserves markup and line breaks", () => {
  const start = server.indexOf('function cleanText(value = "")');
  const end = server.indexOf(String.fromCharCode(10) + "}", start);
  const cleaner = server.slice(start, end);
  assert.ok(!cleaner.includes('<[^>]*>'));
  assert.ok(cleaner.includes("replace(/") && cleaner.includes("trim()"));
});

test("authenticated API and expensive AI endpoints have per-user rate limits", () => {
  assert.match(server, /app\.use\("\/api",/);
  assert.match(server, /req\.path === "\/chat"/);
  assert.match(server, /req\.path === "\/generate-image"/);
  assert.match(server, /max: 30/);
  assert.match(server, /max: 6/);
  assert.match(server, /res\.status\(429\)/);
});

test("sidebar open and close operations synchronize accessibility attributes", () => {
  const start = app.indexOf("function syncSidebarAccessibility()");
  const end = app.indexOf("// ============================================================\n// ACCOUNT", start);
  const sidebar = app.slice(start, end);
  assert.match(sidebar, /aria-expanded/);
  assert.match(sidebar, /syncSidebarAccessibility\(\);/);
  assert.match(sidebar, /function closeSidebar\([\s\S]*?syncSidebarAccessibility\(\)/);
});

test("health endpoint reports the public app name and safe provider readiness", () => {
  assert.match(server, /service:\s*"zed"/);
  assert.match(server, /apiFootball:\s*Boolean\(process\.env\.API_FOOTBALL_KEY \|\| process\.env\.RAPIDAPI_KEY\)/);
  assert.match(server, /searchProviders:\s*getSearchProviderStatus\(\)\.map\(\(\{ id, label, enabled \}\) => \(\{ id, label, enabled \}\)\)/);
  assert.doesNotMatch(server, /searchProviders:[\s\S]{0,250}(?:API_KEY|API_TOKEN)/);
});


test("real-time voice token provisioning is authenticated, single-use, and short-lived", () => {
  assert.match(server, /app\.use\(async \(req, res, next\) => \{[\s\S]*?verifyIdToken\(match\[1\]\)/);
  assert.match(server, /const voiceTokenRateLimit = createUserRateLimiter\([\s\S]*?max: 8/);
  const start = server.indexOf('app.post("/api/voice/token"');
  const end = server.indexOf("// FRONTEND FALLBACK", start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /uses:\s*1/);
  assert.match(route, /newSessionExpireTime:/);
  assert.match(route, /expireTime:/);
  assert.match(route, /liveConnectConstraints:/);
  assert.match(route, /model:\s*"models\/" \+ liveModel/);
  assert.match(route, /token:\s*token\.name/);
  assert.match(route, /new GoogleGenAI\(\{ apiKey: GEMINI_API_KEY \}\)/);
  assert.match(route, /genAI\.authTokens\.create\(\{/);
  assert.match(route, /functionDeclarations:\s*\[\{/);
  assert.doesNotMatch(route, /toolConfig:\s*\{/);
  assert.match(route, /Call zed_chat for anything requiring the user's saved memory/);
  const clientResponse = route.slice(route.indexOf("return res.json({"));
  assert.doesNotMatch(clientResponse, /GEMINI_API_KEY/);
});

test("real-time voice streams native audio and delegates Zed tasks through authenticated chat", async () => {
  const voice = await readFile(new URL("../voice-mode.js", import.meta.url), "utf8");
  assert.match(voice, /BidiGenerateContentConstrained/);
  assert.match(voice, /window\.zedVoiceGetUser\?\.\(\)/);
  assert.match(voice, /async function submitToZedChat\(spokenText\)/);
  assert.match(voice, /window\.zedVoiceSubmitTranscript\(String\(spokenText/);
  assert.match(voice, /function startMicrophoneStreaming\(\)/);
  assert.match(voice, /function playPcm24k\(base64\)/);
  assert.match(voice, /serverContent\.interrupted/);
  assert.match(voice, /name: "zed_chat"/);
  assert.match(voice, /zed-voice-screen/);
  assert.match(app, /window\.zedVoiceSubmitTranscript = async transcript/);
  assert.match(app, /messageInput\.value = spokenText/);
  assert.match(app, /const answer = await sendMessage\(\)/);
  assert.match(app, /return assistantAnswer;/);
  assert.match(app, /return null;/);
  assert.match(app, /Your Zed account changed during the voice request/);
  assert.match(voice, /getIdToken\(\)/);
  assert.doesNotMatch(voice, /getIdToken\(true\)/);
  assert.match(voice, /zedVoiceGetUser\?\.\(\)\?\.uid !== user\.uid/);
  assert.doesNotMatch(voice, /SpeechRecognition|speechSynthesis/);
});

test("Google profile avatar fallback derives initials from whitespace-separated names", () => {
  assert.ok(app.includes('.trim().split(/\\s+/)'));
});


test("XLSX parser extracts spreadsheet rows using the supported SheetJS release", async () => {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([["Name", "Score"], ["Ada", 95]]);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Results");
  const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  const data = "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," + bytes.toString("base64");
  const parsed = await prepareUploadedFile({
    name: "results.xlsx",
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    data
  });
  assert.match(parsed.extractedText, /Ada/);
  assert.match(parsed.extractedText, /95/);
});


test("attachment state is cleared safely across chat and account changes", () => {
  assert.match(app, /function clearSelectedFile\(\)\s*\{[\s\S]*?URL\.revokeObjectURL\(state\.selectedFilePreviewUrl\)/);
  assert.match(app, /function releaseMessagePreviewUrls\(messages = \[\]\)/);
  assert.match(app, /clearSelectedFile\(\);\s*releaseMessagePreviewUrls\(state\.messages\);\s*state\.messages = \[\];/);
  assert.match(app, /clearSelectedFile\(\);\s*renderMessages\(\);/);
});

test("failed chat requests preserve attachments and restore the user's unsent prompt", () => {
  assert.match(app, /let sendSucceeded = false;/);
  assert.match(app, /sendSucceeded = true;/);
  assert.match(app, /const failedMessageIndex = state\.messages\.indexOf\(optimisticUserMessage\)/);
  assert.match(app, /if \(text && messageInput && !messageInput\.value\.trim\(\)\)\s*\{\s*messageInput\.value = text;/);
  assert.match(app, /if \(sendSucceeded\) clearSelectedFile\(\);/);
});


test("legacy chat migration queries only the authenticated user's records", () => {
  assert.match(history, /where\("userId", "==", safeUserId\)/);
  assert.match(history, /where\("metadata\.userId", "==", safeUserId\)/);
  assert.doesNotMatch(history, /db\.collection\(LEGACY_COLLECTION\)\.get\(\)/);
});


test("single-team football analysis resolves the actual team record before fixture lookup", async () => {
  const football = await import("../features/football.js");
  const team = football.getDetectedFootballTeam("Analyse Arsenal's next scheduled match");
  assert.equal(team?.name, "Arsenal");
  assert.match(server, /getDetectedFootballTeam\(userMessage\)/);
  assert.match(server, /getUpcomingTeamFixture\(requestedTeam\.name\)/);
});

test("news search resolves aggregator redirects before enforcing article-level publisher links", () => {
  assert.ok(webSearchModule.includes("if (newsRequest) {"));
  assert.ok(webSearchModule.includes("allResults = await resolveNewsAggregatorResults(allResults)"));
  assert.ok(webSearchModule.includes("deduplicateResults("));
  assert.ok(webSearchModule.includes("isDirectArticleUrl(result.url) && !isGenericNewsLandingPage(result)"));
});

test("GENESIS owns football predictions and receives evidence rather than legacy forecasts", () => {
  assert.match(server, /getFootballPredictionEvidence/);
  assert.match(server, /evidence only; no ACE prediction was calculated/);
  assert.match(server, /predictionIntent: true/);
  assert.match(server, /footballEvidence: footballPredictionEvidence/);
  assert.doesNotMatch(server, /getAcePredictionChatData/);
  assert.match(server, /No verified upcoming fixture could be resolved/);
  assert.match(server, /GENESIS must not issue a match prediction/);
  assert.match(server, /if \(footballDataRequest && footballMode !== "prediction" && !footballNewsRequest\)/);
  assert.match(server, /const isFootballPrediction = footballPredictionIntent \|\| footballMode === "prediction"/);
  assert.match(server, /getFootballRequestType\(query\) === "prediction"/);
  assert.match(server, /Prediction requests must use the structured football evidence supplied to GENESIS/);
  assert.equal(getFootballRequestType("Predict Arsenal vs Chelsea"), "prediction");
  assert.equal(getFootballRequestType("Who will win Arsenal vs Chelsea?"), "prediction");
});


test("next scheduled fixture lookup uses provider-returned teams and kickoff time", async () => {
  const originalEnabled = process.env.API_FOOTBALL_ENABLED;
  process.env.API_FOOTBALL_ENABLED = "true";
  try {
    const calls = [];
    const fetchImpl = async url => {
      calls.push(String(url));
      if (String(url).includes("/teams?search=Arsenal")) {
        return { ok: true, json: async () => ({ response: [{ team: { id: 42, name: "Arsenal" } }] }) };
      }
      if (String(url).includes("/fixtures?team=42&from=")) {
        return {
          ok: true,
          json: async () => ({
            response: [{
              fixture: { id: 9876, date: "2099-08-01T15:00:00+00:00", status: { short: "NS" } },
              league: { name: "Premier League" },
              teams: {
                home: { id: 42, name: "Arsenal" },
                away: { id: 43, name: "Leeds United" }
              }
            }]
          })
        };
      }
      throw new Error("Unexpected provider request");
    };
    const { getUpcomingTeamFixture } = await import("../features/football-intelligence.js");
    const fixture = await getUpcomingTeamFixture("Arsenal", { apiKey: "test-key", fetchImpl, cache: false });
    assert.equal(fixture?.homeTeam, "Arsenal");
    assert.equal(fixture?.awayTeam, "Leeds United");
    assert.equal(fixture?.source, "API-Football v3");
    assert.equal(calls.length, 2);
    const fixtureCall = new URL(calls.find(call => call.includes("/fixtures?")));
    assert.equal(fixtureCall.searchParams.has("next"), false);
    assert.ok(fixtureCall.searchParams.get("from"));
    assert.ok(fixtureCall.searchParams.get("to"));
    assert.equal(fixtureCall.searchParams.get("timezone"), "Africa/Lusaka");
  } finally {
    if (originalEnabled === undefined) delete process.env.API_FOOTBALL_ENABLED;
    else process.env.API_FOOTBALL_ENABLED = originalEnabled;
  }
});


test("chat history survives temporary persistence outages without being replaced by an empty list", () => {
  assert.match(app, /if \(data\.persistent === false\) \{[\s\S]*?state\.chatHistoryUnavailable = true;[\s\S]*?renderRecentChats\(\);[\s\S]*?return;/);
  assert.match(app, /Preserve the last known list on transient network\/provider failures/);
});

test("chat message pane supports touch scrolling on mobile browsers", () => {
  const start = css.indexOf(".chat-area {");
  const end = css.indexOf("}", start);
  const rule = css.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(rule, /overflow-y:\s*auto/);
  assert.match(rule, /min-height:\s*0/);
  assert.match(rule, /-webkit-overflow-scrolling:\s*touch/);
  assert.match(rule, /overscroll-behavior-y:\s*contain/);
});


test("GENESIS web and news tools preserve source, date and provider provenance", () => {
  assert.match(server, /publishedAt: String\(item\?\.published \|\| item\?\.pubDate \|\| item\?\.date \|\| item\?\.publishedAt \|\| ""\)/);
  assert.match(server, /dateLabel: String\(item\?\.dateLabel \|\| ""\)/);
  assert.match(server, /indexedAt: String\(item\?\.indexedAt \|\| ""\)/);
  assert.match(server, /provider: String\(item\?\.provider \|\| ""\)/);
  assert.match(server, /item\?\.snippet \|\| item\?\.summary \|\| item\?\.description/);
});


test("general current-news prompts do not receive football-specific intelligence and enforce count and article links", () => {
  assert.match(server, /const currentInformation = searchData && \(!isFootballRequest \|\| isFootballNews\)/);
  assert.match(server, /const newsIntelligence =\s*searchData && isFootballNews/);
  assert.match(server, /const currentNewsEvidenceCount = Array\.isArray\(searchData\?\.results\)/);
  assert.match(server, /Verified article pages available to this response: \$\{currentNewsEvidenceCount\}/);
  assert.match(server, /state plainly that only three of five passed the page checks/);
  assert.match(server, /clickable Markdown link using its exact supplied article URL/);
  assert.match(server, /A matching headline proves neither the story's factual claims/);
  assert.match(server, /currentNewsOutputContract,/);
});

test("GENESIS provider status includes API-Football readiness and configured alternatives", () => {
  assert.match(server, /intelligence: getFootballIntelligenceStatus\(\)/);
  assert.match(server, /configuredProviders: getFootballProviderStatus\(\)/);
  assert.match(server, /webSearch: getSearchProviderStatus\(\)/);
});


test("Health reports API-Football enabled state without exposing credentials", () => {
  assert.match(server, /apiFootballEnabled:\s*getFootballIntelligenceStatus\(\)\.apiFootballEnabled/);
});
