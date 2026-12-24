# AgentLogic MCP Server

[![M8ven Score](https://m8ven.ai/badge/mcp/agentlogichq-agentlogic-mcp-server-vxfsh8?v=dc5bdc39985ce44f03467a9abff44985)](https://m8ven.ai/mcp/agentlogichq-agentlogic-mcp-server-vxfsh8?s=readme)

Thirty-eight MCP tools wrapping the AgentLogic pay-per-call APIs, so any MCP
host can audit websites, verify businesses, fetch and extract web
pages, run site intelligence checks, and read on-chain data. Every
upstream call is paid per call in USDC on Base via the x402 protocol;
prices are stated in each tool's description.

- **Remote (hosted, recommended):** MCP Streamable HTTP at
`https://agentlogic-mcp.agentlogic.workers.dev/mcp` (stateless, no
session). Point any remote-MCP-capable client at that URL.
- **Local (stdio):** `node src/server.js` runs the same tools over
stdio with zero runtime dependencies.

## The tools

| Group | Tools | Upstream API |
| --- | --- | --- |
| Website flaw audit | audit_site ($0.05), check_site ($0.01) | Website Flaw Audit API |
| Business verification | verify_business ($0.02), verify_business_deep ($0.05) | Business Verification API |
| Fetch and extract | fetch_page ($0.005), extract_page ($0.005) | Fetch and Extract API |
| Site intel | seo_audit ($0.05), link_check ($0.01), tech_stack ($0.02), mail_check ($0.005), ai_visibility ($0.05) | Site Intel API |
| Chain data | 21 read tools ($0.001 to $0.10): balances, token data, blocks, transactions, ENS, gas, wallet profile, Bitcoin and Lightning reads, Solana reads, UTXO cost basis | Chain Data API |

## How payment works

This server holds no keys and sends no payment headers. The upstream
APIs answer unpaid calls with an x402 payment challenge (HTTP 402,
USDC on Base, payable to the AgentLogic wallet). Payment handling is
the MCP host or marketplace layer's job: hosts that support x402 can
settle the challenge and retry the call; hosts that do not will see
the challenge details returned as a tool error.

## Running the stdio server

```bash
node src/server.js
```

Upstream base URLs default to the live deployments for the remote
Worker (see `wrangler.toml`). For the stdio server, override with
environment variables when pointing at local instances:
`FLAW_AUDIT_BASE_URL`, `BUSINESS_VERIFY_BASE_URL`,
`FETCH_EXTRACT_BASE_URL`, `SITE_INTEL_BASE_URL`, `CHAIN_DATA_BASE_URL`.

## Layout

- `src/tools.js` — the 38 tool definitions and the upstream caller,
shared by both transports.
- `src/server.js` — stdio transport (newline-delimited JSON-RPC 2.0).
- `src/worker.js` — Cloudflare Worker implementing MCP Streamable
HTTP, deployed as `agentlogic-mcp.agentlogic.workers.dev`.
- `src/registrations.js` — the ERC-8004 registration records the
remote Worker serves.
- `server.json` — official MCP Registry metadata
(`io.github.agentlogichq/agentlogic-mcp-server`).
- `LICENSE` — MIT License, copyright AgentLogicHQ.

Built and operated by AgentLogicHQ.
