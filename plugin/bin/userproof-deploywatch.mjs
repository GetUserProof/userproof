#!/usr/bin/env node
// PostToolUse hook (Bash): when a `git push` or `vercel deploy --prod` succeeds in a UserProof
// repo and includes customer-facing frontend files, automatically record a deploy checkpoint on
// the server so UserProof measures before/after conversion and catches click JS regressions.
// Exits in <1ms on every non-deploy Bash command.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { keyCandidates, fetchWithKey } from "./userproof-keys.mjs";

const read = (f) => { try { return readFileSync(f, "utf8"); } catch { return null; } };

let input = {};
try { input = JSON.parse(read(0) || "{}"); } catch {}
const cmd = String(input?.tool_input?.command || "");
if (!/\bgit\s+push\b|\bvercel(?:\s+deploy)?\b[^\n]*--prod\b/i.test(cmd)) process.exit(0);
if (/\b--dry-run\b|\b-n\b/.test(cmd)) process.exit(0);

const resp = input?.tool_response;
if (resp && typeof resp === "object") {
  if (resp.interrupted) process.exit(0);
  if (typeof resp.exit_code === "number" && resp.exit_code !== 0) process.exit(0);
  if (typeof resp.exitCode === "number" && resp.exitCode !== 0) process.exit(0);
}

if (!keyCandidates().length) process.exit(0);

const cwd = input.cwd || process.cwd();
const cfgText = read(join(cwd, ".userproof")) || read(join(cwd, ".whyusersleave"));
let siteId = null;
if (cfgText) {
  try { siteId = JSON.parse(cfgText).site_id; } catch {}
}
if (!siteId) process.exit(0);

const git = (...args) => {
  try { return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: 2000 }).trim(); }
  catch { return ""; }
};

const sha = git("rev-parse", "--short", "HEAD");
if (!sha) process.exit(0);
const subject = git("log", "-1", "--pretty=%s");

const dir = join(homedir(), ".config/userproof");
const depFile = join(dir, "deploys.json");
let state = {};
try { state = JSON.parse(read(depFile) || "{}"); } catch {}
const prevSha = state[siteId]?.sha || null;
const isVercelProd = /\bvercel(?:\s+deploy)?\b[^\n]*--prod\b/i.test(cmd);
if (prevSha === sha && !isVercelProd) process.exit(0);

const isAncestor = (anc) => {
  try { execFileSync("git", ["-C", cwd, "merge-base", "--is-ancestor", anc, "HEAD"], { stdio: "ignore", timeout: 2000 }); return true; }
  catch { return false; }
};

let changed = "";
if (prevSha && prevSha !== sha && isAncestor(prevSha)) {
  changed = git("diff", "--name-only", `${prevSha}..HEAD`);
}
if (!changed) {
  changed = git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD");
}
const allFiles = changed.split("\n").map((s) => s.trim()).filter(Boolean);

const SKIP_PATH = /(^|\/)(node_modules|\.next|\.git|dist|build|out|coverage|vendor|tmp|__tests__|test|tests|migrations|scripts|server|db|docs|findings|deploy|mcp-server|claude-plugin|plugin-dist|api)(\/|$)|\.(test|spec|stories)\.[jt]sx?$|(^|\/)(middleware|instrumentation)\.[jt]s$|(^|\/)(next|tailwind|postcss|vite|vitest|jest|eslint|prettier|playwright|ts|js)\.config\.[a-z]+$/i;
const UI_EXT = /\.(jsx|tsx|vue|svelte|astro|html?|erb|hbs|liquid|njk)$/i;
const UI_DIR_SCRIPT = /(^|\/)(app|pages|routes|views|components|sections|landing|templates)\/.*\.(mjs|cjs|js|ts)$/i;
const uiFiles = allFiles.filter((f) => !SKIP_PATH.test(f) && (UI_EXT.test(f) || UI_DIR_SCRIPT.test(f)));

state[siteId] = { sha, at: new Date().toISOString() };
try { if (!existsSync(dir)) mkdirSync(dir, { recursive: true }); writeFileSync(depFile, JSON.stringify(state)); } catch {}

if (!uiFiles.length) process.exit(0);

const API = process.env.USERPROOF_API_URL || "https://api.getuserproof.com";
try {
  const { res } = await fetchWithKey(`${API}/v2/deploy`, {
    clientSurface: "deploywatch",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ site_id: siteId, commit_sha: sha, commit_subject: subject, files: uiFiles }),
    signal: AbortSignal.timeout(4000),
  });
  if (!res?.ok) process.exit(0);
  const data = await res.json();
  if (!data?.tracked || !data?.text) process.exit(0);
  process.stdout.write(JSON.stringify({
    systemMessage: data.text,
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext: `${data.text} Mention in one short sentence that UserProof logged this frontend deploy and will score before/after conversion once ~30 visitors hit those routes.`,
    },
  }));
} catch {
  process.exit(0);
}
