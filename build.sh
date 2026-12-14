#!/bin/sh
# Regenerates plugin-dist/plugin from claude-plugin/ and mcp-server/. Run from anywhere.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
P="$HERE/plugin"
mkdir -p "$P/mcp" "$P/bin" "$P/skills/setup" "$P/skills/review" "$P/skills/go"
cp "$ROOT/claude-plugin/bin/wul-locate.mjs" "$P/bin/userproof-locate.mjs"
cp "$ROOT/claude-plugin/bin/userproof-brief.mjs" "$P/bin/userproof-brief.mjs"
cp "$ROOT/claude-plugin/bin/userproof-fixwatch.mjs" "$P/bin/userproof-fixwatch.mjs"
cp "$ROOT/claude-plugin/bin/userproof-deploywatch.mjs" "$P/bin/userproof-deploywatch.mjs"
# the one key resolver (source: mcp-server/keys.mjs), next to the hook in both places
cp "$ROOT/mcp-server/keys.mjs" "$ROOT/claude-plugin/bin/userproof-keys.mjs"
cp "$ROOT/mcp-server/keys.mjs" "$P/bin/userproof-keys.mjs"
mkdir -p "$P/hooks" && cp "$ROOT/claude-plugin/hooks/hooks.json" "$P/hooks/hooks.json"
cp "$ROOT/claude-plugin/skills/setup/SKILL.md" "$P/skills/setup/SKILL.md"
cp "$ROOT/claude-plugin/skills/review/SKILL.md" "$P/skills/review/SKILL.md"
cp "$ROOT/claude-plugin/skills/go/SKILL.md" "$P/skills/go/SKILL.md"
cp "$ROOT/claude-plugin/.claude-plugin/plugin.json" "$P/.claude-plugin/plugin.json"
cp "$ROOT/mcp-server/server.json" "$HERE/server.json"
node -e '
const fs = require("fs");
const root = process.argv[1];
const v = JSON.parse(fs.readFileSync(root + "/claude-plugin/.claude-plugin/plugin.json", "utf8")).version;
const checks = [
  ["mcp-server/package.json", JSON.parse(fs.readFileSync(root + "/mcp-server/package.json", "utf8")).version],
  ["plugin-dist/package.json", JSON.parse(fs.readFileSync(root + "/plugin-dist/package.json", "utf8")).version],
  ["marketplace.json", JSON.parse(fs.readFileSync(root + "/plugin-dist/.claude-plugin/marketplace.json", "utf8")).plugins[0].version],
  ["mcp-server/keys.mjs", (fs.readFileSync(root + "/mcp-server/keys.mjs", "utf8").match(/CLIENT_VERSION = "([^"]+)"/) || [])[1]],
];
for (const [name, got] of checks) {
  if (got !== v) { console.error(`version mismatch: ${name} has ${got}, expected ${v}`); process.exit(1); }
}
' "$ROOT"
(cd "$ROOT/mcp-server" && [ -d node_modules ] || npm ci --silent)
cd "$ROOT/mcp-server"
ESBUILD="${ESBUILD_BIN:-}"
if [ -z "$ESBUILD" ] && [ -x "$ROOT/node_modules/.bin/esbuild" ]; then ESBUILD="$ROOT/node_modules/.bin/esbuild"; fi
if [ -z "$ESBUILD" ] && [ -x "$ROOT/../farmtown/node_modules/.bin/esbuild" ]; then ESBUILD="$ROOT/../farmtown/node_modules/.bin/esbuild"; fi
if [ -n "$ESBUILD" ]; then
  "$ESBUILD" index.js --bundle --platform=node --format=esm --target=node18 \
    --banner:js="import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" \
    --outfile="$P/mcp/server.mjs" --log-level=warning
else
  npx --yes esbuild@0.25 index.js --bundle --platform=node --format=esm --target=node18 \
    --banner:js="import { createRequire as __cr } from 'module'; const require = __cr(import.meta.url);" \
    --outfile="$P/mcp/server.mjs" --log-level=warning
fi
echo "built $P ($(wc -c < "$P/mcp/server.mjs") bytes server.mjs)"
