# UserProof for Claude Code, Codex and Cursor
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-getuserproof-userproof-a8c6ca80/badge.svg)](https://www.tensorblock.co/mcp/servers/github-getuserproof-userproof-a8c6ca80)


[![GetUserProof/userproof MCP server](https://glama.ai/mcp/servers/GetUserProof/userproof/badges/score.svg)](https://glama.ai/mcp/servers/GetUserProof/userproof)

UserProof finds where real visitors drop off on your website, points your coding agent to the exact file and line to fix, verifies whether the fix lifted conversions afterward, and mints a shareable Verified Fix Verdict card. https://getuserproof.com

- **Day-0 live scan with zero signup:** call `scan_site` on any live URL (even before creating an account) for an 8-second real 390x667 iPhone + desktop browser check of dead clicks, off-screen/covered CTAs, tap targets, JS runtime errors, and missing conversion paths.
- **1-click PostHog & Microsoft Clarity import:** call `import_sessions` with a read-only token (used once in memory, never stored) to turn your last 14 days of sessions into ranked code fixes on day one.
- **Verified conversion verdicts:** call `check_fix` and `share_fix_verdict` to get difference-in-differences conversion math and a public `/verdict/<id>` proof card. See live examples at https://getuserproof.com/proof.

## Install

### Claude Code

```
/plugin marketplace add GetUserProof/userproof
/plugin install userproof@userproof
/userproof:setup
```

### Codex

```
codex mcp add userproof -- npx -y github:GetUserProof/userproof
codex "Read https://getuserproof.com/setup.md and follow it to set up UserProof for this project."
```

### Cursor

Add to `~/.cursor/mcp.json` under `mcpServers`:

```json
"userproof": { "command": "npx", "args": ["-y", "github:GetUserProof/userproof"] }
```

Then ask the agent: "Read https://getuserproof.com/setup.md and follow it to set up UserProof for this project."

Setup creates your account, adds the tracking snippet to your site, and proves it records. Even before setup, you can ask your agent to run `scan_site` on any URL.

## What data it collects

- Your email and site domain, sent to `api.getuserproof.com` at signup.
- Visitor behavior on your site (page views, clicks, scrolls, errors; field values never recorded, no cookies) sent by the snippet to `ingest.getuserproof.com`.
- The plugin itself reads only `.userproof` in your repo and your API key (`~/.config/userproof/key`, mode 600). It never uploads your source code.

No separate global install is needed: the MCP server ships inside the plugin as one bundled file (`plugin/mcp/server.mjs`, also runnable via `npx -y github:GetUserProof/userproof` or `npx -y userproof`) and requires Node 18+.
