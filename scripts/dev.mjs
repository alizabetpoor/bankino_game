import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planDemoDev } from "../src/server/demo/config.ts";

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const { loadEnvConfig } = createRequire(next)("@next/env");
const inheritedEnv = { ...process.env };
loadEnvConfig(process.cwd(), true);

const { args, localKey } = planDemoDev(process.env, process.argv.slice(2));
const env = { ...inheritedEnv, BANKINO_DEMO_LOCAL_PARENT_KEY: localKey ?? "" };
if (localKey && process.stdin.isTTY && process.stderr.isTTY && !process.env.SSH_CONNECTION) {
  process.stderr.write(`\nBankino local demo parent key (for the terminal operator only): ${localKey}\n\n`);
} else if (localKey) {
  const dir = mkdtempSync(join(tmpdir(), "bankino-demo-key-"));
  process.once("exit", () => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "parent-key");
  writeFileSync(path, `${localKey}\n`, { flag: "wx", mode: 0o600 });
  process.stderr.write(`\nBankino local demo parent key file (for the local operator only): ${path}\n\n`);
}

const child = spawn(process.execPath, [next, ...args], { env, stdio: "inherit" });
const stop = (signal) => child.kill(signal);
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("error", (error) => {
  process.stderr.write(`Unable to start Next.js: ${error.message}\n`);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
