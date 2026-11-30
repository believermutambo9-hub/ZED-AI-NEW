import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const history = await readFile(new URL("../storage/chat-history.js", import.meta.url), "utf8");
const server = await readFile(new URL("../server.js", import.meta.url), "utf8");

test("chat history reports unavailable storage instead of returning a false empty list", () => {
  const start = history.indexOf("export async function getChats(userId)");
  const end = history.indexOf("export async function getChat(", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const getChats = history.slice(start, end);
  assert.match(getChats, /if \(!db\) \{[\s\S]*?error\.code = "CHAT_HISTORY_UNAVAILABLE";[\s\S]*?throw error;/);
  assert.match(getChats, /if \(!safeUserId\)[\s\S]*?throw error;/);
  assert.doesNotMatch(getChats, /if \(!db \|\| !safeUserId\) return \[\]/);
});

test("chat history API turns storage failures into an explicit unavailable state", () => {
  const start = server.indexOf('app.get(\n  "/api/chats"');
  const end = server.indexOf("// ACE PREDICTION TRACKER", start);
  const route = server.slice(start, end);
  assert.match(route, /persistent:\s*false/);
  assert.match(route, /Chat history is temporarily unavailable/);
});
