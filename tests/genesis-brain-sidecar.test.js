import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("GENESIS sidecar starts privately and rejects unauthenticated brain API requests", async () => {
  const port = 20_000 + (process.pid % 10_000);
  const token = "genesis-sidecar-test-token";
  const serverPath = serverPath;
  assert.ok(fs.existsSync(serverPath), `Pinned BRAIN submodule is missing server.ts. brain directory: ${fs.existsSync(path.join(root, "brain")) ? fs.readdirSync(path.join(root, "brain")).join(", ") : "missing"}`);
  const child = spawn(process.execPath, ["--import", "tsx", path.join(root, "brain", "server.ts")], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      BRAIN_BIND_HOST: "127.0.0.1",
      ZED_BRAIN_INTERNAL_TOKEN: token
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let childOutput = "";
  child.stdout.setEncoding("utf8").on("data", chunk => { childOutput += chunk; });
  child.stderr.setEncoding("utf8").on("data", chunk => { childOutput += chunk; });
  const endpoint = `http://127.0.0.1:${port}/api/brain/status`;
  let ready = false;
  try {
    for (let attempt = 0; attempt < 40; attempt++) {
      if (child.exitCode !== null) {
        throw new Error(`GENESIS sidecar exited during startup (code ${child.exitCode}).\n${childOutput}`);
      }
      try {
        const unauthenticated = await fetch(endpoint, { signal: AbortSignal.timeout(1_000) });
        if (unauthenticated.status === 401) {
          const authenticated = await fetch(endpoint, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(3_000)
          });
          assert.equal(authenticated.status, 200);
          const status = await authenticated.json();
          assert.ok(Array.isArray(status.modules));
          ready = true;
          break;
        }
      } catch {
        // The sidecar is still starting; retry briefly.
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    assert.equal(ready, true, "GENESIS sidecar did not become ready within 10 seconds.");
  } finally {
    child.kill("SIGTERM");
  }
});
