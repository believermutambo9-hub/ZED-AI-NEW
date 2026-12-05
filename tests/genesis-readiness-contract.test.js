import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const server = fs.readFileSync(path.join(root, "server.js"), "utf8");

test("GENESIS startup readiness validates a verified dispatch without exact LLM wording", () => {
  assert.match(server, /const answer = String\(result\.answer \|\| ""\)\.trim\(\);/);
  assert.match(server, /if \(!answer \|\| result\.verification !== true\)/);
  assert.doesNotMatch(server, /answer\.includes\("ZED IS READY"\)/);
});
