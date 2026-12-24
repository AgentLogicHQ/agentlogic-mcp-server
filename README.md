# AgentLogic MCP Server

[![M8ven Score](https://m8ven.ai/badge/mcp/agentlogichq-agentlogic-mcp-server-vxfsh8?v=dc5bdc39985ce44f03467a9abff44985)](https://m8ven.ai/mcp/agentlogichq-agentlogic-mcp-server-vxfsh8?s=readme)

Thirty-eight MCP tools wrapping the AgentLogic pay-per-call APIs, so any MCP host can audit websites, verify businesses, fetch and extract web pages, run site intelligence checks, and read on-chain data. Every upstream call is paid per call in USDC on Base via the x402 protocol; prices are stated in each tool's description.

- **Remote (hosted, recommended):** MCP Streamable HTTP at `https://agentlogic-mcp.agentlogic.workers.dev/mcp` (stateless, no session). Point any remote-MCP-capable client at that URL.
- **Local (stdio):** `node src/server.js` runs the same tools over stdio with zero runtime dependencies.

## The tools

| Group | Tools | Notes |
| --- | --- | --- |
| Website flaw checks | `agentlogic_audit` · `agentlogic_health_check` | Security headers, tech stack, contact & social info |
| Business verification | `agentlogic_verify_business` · `agentlogic_verify_domain` | Registered names, VAT ID, emails, phones, addresses, social links |
| Web fetch & extract | `agentlogic_fetch` · `agentlogic_extract` | Markdown & structured extraction; the extract tool returns all matching entities (not just the first) |
| Site intelligence | `agentlogic_site_overview` · `agentlogic_site_map` · `agentlogic_site_links` · `agentlogic_site_forms` · `agentlogic_site_seo` | Overview, sitemap, broken links, forms & fields, SEO metadata & Open Graph |
| Chain data | `agentlogic_*` (21 read tools) | Base · ETH · USDC · AERO · EURC · cbBTC: prices, balances, tx history, gas, fees, tokens, NFT collections & ownership, swaps, top holders |

> Pay-per-call: each tool lists its USDC price in its description. Set `AGENTLOGIC_API_KEY` in the Worker or locally before use.

## Run locally

```bash
node src/server.js
```

## Layout

- `src/server.js` — stdio entry point (Node 18+)
- `src/tools.js` — the 38 tool definitions and schemas
- `src/index.js` — Cloudflare Worker entry point (also serves the hosted MCP endpoint)
- `src/utils.js` — shared HTTP helpers
- `wrangler.toml` — Worker config; `wrangler dev` serves the same endpoint locally

Built by [AgentLogic](https://agentlogic.app).
