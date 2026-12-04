// ERC-8004 agent registration files for the five AgentLogic
// products, served by this worker so each product's on-chain
// agentURI resolves over plain HTTPS:
//
//   GET /registrations/<slug>.json
//
// Registered on Base in the canonical ERC-8004 Identity Registry
// (0x8004A169FB4a3325136EB29fA0ceB6D2e539a432) on Nov 30, 2026.
// Keep these files truthful: only live endpoints are listed.

const MCP_ENDPOINT = "https://agentlogic-mcp.agentlogic.workers.dev/mcp";

function registration({ name, description, origin, routes }) {
  return {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name,
    description,
    services: [
      { name: "web", endpoint: origin },
      { name: "MCP", endpoint: MCP_ENDPOINT, version: "1.0.0" },
      ...routes.map((route) => ({
        name: `x402:${route}`,
        endpoint: `${origin}${route}`,
        version: "1.0.0",
      })),
    ],
    x402Support: true,
    active: true,
    supportedTrust: ["reputation"],
  };
}

export const REGISTRATIONS = {
  "flaw-audit": registration({
    name: "AgentLogic Flaw Audit API",
    description:
      "Pay-per-call website flaw audit for agents. Send a business website URL and get a structured JSON report of the flaws that cost the business customers, with evidence and a 0-100 score. Paid in USDC on Base via x402.",
    origin: "https://flaw-audit-api.agentlogic.workers.dev",
    routes: ["/audit", "/check", "/verify"],
  }),
  "fetch-extract": registration({
    name: "AgentLogic Fetch and Extract API",
    description:
      "Pay-per-call web page fetch and structured extraction for agents: any page cleaned to readable markdown with boilerplate stripped, or structured fields extracted. Paid in USDC on Base via x402.",
    origin: "https://fetch-extract-api.agentlogic.workers.dev",
    routes: ["/fetch", "/extract"],
  }),
  "business-verify": registration({
    name: "AgentLogic Business Verification API",
    description:
      "Pay-per-call business verification for agents: know your counterparty before you pay. One call returns a composed trust check on a business. Paid in USDC on Base via x402.",
    origin: "https://business-verify-api.agentlogic.workers.dev",
    routes: ["/verify"],
  }),
  "site-intel": registration({
    name: "AgentLogic Site Intel API",
    description:
      "Pay-per-call website intelligence for agents: SEO and meta audit, link profile, tech stack detection and mail configuration checks. Paid in USDC on Base via x402.",
    origin: "https://site-intel-api.agentlogic.workers.dev",
    routes: ["/seo", "/links", "/stack", "/mailcheck"],
  }),
  "chain-data": registration({
    name: "AgentLogic Chain Data API",
    description:
      "Pay-per-call on-chain data reads for agents across Base, Ethereum, Polygon, Arbitrum and Optimism, plus Bitcoin, the Lightning Network and Solana: 28 small composable reads (balances, blocks, logs, contract reads, token transfers, ENS, gas, wallet profiles, BTC, Lightning and Solana reads, and a UTXO cost-basis report). Paid in USDC on Base via x402.",
    origin: "https://chain-data-api.agentlogic.workers.dev",
    routes: [
      "/balance", "/token-balance", "/token-info", "/block", "/tx", "/ens",
      "/gas", "/wallet-profile", "/btc-balance", "/btc-tx", "/btc-block",
      "/btc-fees", "/ln-stats", "/ln-node", "/ln-decode", "/btc-txs",
      "/btc-mempool", "/allowance", "/token-price", "/sol-balance",
      "/sol-tx", "/cost-basis", "/logs", "/contract-read",
      "/token-transfers", "/block-by-number", "/balances", "/btc-utxos",
    ],
  }),
};
