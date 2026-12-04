// Tool definitions and the upstream caller for agentlogic-mcp-server.
//
// This module holds no keys, sends no payment headers, and forwards no
// credentials. It translates MCP tools/call requests into plain HTTP
// calls against the five AgentLogic APIs and translates their JSON
// responses back into MCP tool results. Payment handling for x402
// responses is the MCP host or marketplace layer's job, not this
// server's job.

const DEFAULTS = {
  FLAW_AUDIT_BASE_URL: "http://localhost:3000",
  BUSINESS_VERIFY_BASE_URL: "http://localhost:3001",
  FETCH_EXTRACT_BASE_URL: "http://localhost:3002",
  SITE_INTEL_BASE_URL: "http://localhost:3003",
  CHAIN_DATA_BASE_URL: "http://localhost:3004",
};

function stripTrailingSlashes(value) {
  return String(value).replace(/\/+$/, "");
}

export function resolveBaseUrls(env = process.env) {
  return {
    FLAW_AUDIT_BASE_URL: stripTrailingSlashes(
      env.FLAW_AUDIT_BASE_URL || DEFAULTS.FLAW_AUDIT_BASE_URL
    ),
    BUSINESS_VERIFY_BASE_URL: stripTrailingSlashes(
      env.BUSINESS_VERIFY_BASE_URL || DEFAULTS.BUSINESS_VERIFY_BASE_URL
    ),
    FETCH_EXTRACT_BASE_URL: stripTrailingSlashes(
      env.FETCH_EXTRACT_BASE_URL || DEFAULTS.FETCH_EXTRACT_BASE_URL
    ),
    SITE_INTEL_BASE_URL: stripTrailingSlashes(
      env.SITE_INTEL_BASE_URL || DEFAULTS.SITE_INTEL_BASE_URL
    ),
    CHAIN_DATA_BASE_URL: stripTrailingSlashes(
      env.CHAIN_DATA_BASE_URL || DEFAULTS.CHAIN_DATA_BASE_URL
    ),
  };
}

function urlInputSchema() {
  return {
    type: "object",
    properties: {
      url: { type: "string", description: "Website URL to process." },
    },
    required: ["url"],
    additionalProperties: false,
  };
}

const CHAIN_PROPERTY = {
  type: "string",
  description:
    "Chain to read: base (default), ethereum, polygon, arbitrum or optimism.",
};

function chainInputSchema(properties, required) {
  return {
    type: "object",
    properties,
    required,
    additionalProperties: false,
  };
}

// Internal routing metadata is attached alongside the public MCP tool
// shape. src/server.js strips everything except name, description and
// inputSchema when answering tools/list.
export const TOOLS = [
  {
    name: "audit_site",
    description:
      "Run a full website flaw audit. Price: $0.05 USDC on Base via x402. Returns the full flaw report with evidence, score, contact route and follow-on offers.",
    inputSchema: urlInputSchema(),
    price: "$0.05",
    service: "flaw audit API",
    method: "POST",
    baseKey: "FLAW_AUDIT_BASE_URL",
    path: "/audit",
  },
  {
    name: "check_site",
    description:
      "Run a lite website flaw check. Price: $0.01 USDC on Base via x402. Returns a lite flaw summary plus follow-on offers.",
    inputSchema: urlInputSchema(),
    price: "$0.01",
    service: "flaw audit API",
    method: "GET",
    baseKey: "FLAW_AUDIT_BASE_URL",
    path: "/check",
  },
  {
    name: "verify_business",
    description:
      "Verify a business from its website. Price: $0.02 USDC on Base via x402. Returns one composed verification answer covering existence, liveness, flaw class and the published contact route. Optional registry params add a registry block to the same answer: Canada (bn, name, province on the API) and, once deployed, the US pack — country=US with state, entity_id, name, ein, cik or uei adds a usa block with live state registry checks for NY, CO, OR, CT and FL, live federal checks for SEC EDGAR filers and IRS tax-exempt (TEOS) status, a SAM.gov search reference, search_reference blocks for other states, and Delaware status plus EIN/TIN confirmation named as not covered. A registry match is not a government certificate; an EIN is never verified, only corroborated where a register itself publishes it.",
    inputSchema: chainInputSchema(
      {
        url: { type: "string", description: "Website URL to verify." },
        name: { type: "string", description: "Optional legal business name for the registry checks." },
        country: { type: "string", description: "Optional country for the registry packs: US or CA." },
        state: { type: "string", description: "Optional US state or DC code. NY, CO, OR, CT and FL are checked live; other states return search_reference blocks. Without a state, only the federal blocks run." },
        entity_id: { type: "string", description: "Optional US state register entity number (NY DOS ID, CO entity ID, OR registry number, CT account number, FL document number)." },
        ein: { type: "string", description: "Optional US federal EIN, 9 digits. Never a lookup key and never verified; corroborates only where a register publishes it." },
        cik: { type: "string", description: "Optional SEC CIK number; selects the EDGAR filer directly (SEC filers only)." },
        uei: { type: "string", description: "Optional SAM.gov Unique Entity ID, 12 characters (SAM.gov is a search reference in v1)." },
      },
      ["url"]
    ),
    price: "$0.02",
    service: "business verification API",
    method: "GET",
    baseKey: "BUSINESS_VERIFY_BASE_URL",
    path: "/verify",
    argSpec: [
      { name: "url", required: true },
      { name: "name", required: false },
      { name: "country", required: false },
      { name: "state", required: false },
      { name: "entity_id", required: false },
      { name: "ein", required: false },
      { name: "cik", required: false },
      { name: "uei", required: false },
    ],
    toQuery: (args) => ({
      url: args.url,
      ...(args.name ? { name: args.name } : {}),
      ...(args.country ? { country: args.country } : {}),
      ...(args.state ? { state: args.state } : {}),
      ...(args.entity_id ? { entity_id: args.entity_id } : {}),
      ...(args.ein ? { ein: args.ein } : {}),
      ...(args.cik ? { cik: args.cik } : {}),
      ...(args.uei ? { uei: args.uei } : {}),
    }),
  },
  {
    name: "verify_business_deep",
    description:
      "Deep-verify a business: everything verify_business returns, plus OFAC sanctions screening of the supplied name. Price: $0.05 USDC on Base via x402. The sanctions block screens the name against the US Treasury OFAC lists (SDN List and Consolidated Non-SDN Lists) from a dated bulk snapshot, with the snapshot date, age and staleness labelled; matching is normalized-name matching only and each hit states its match basis (exact primary name, exact alias, or partial token containment) and the listed entry's programs. A hit is a flag for human review, not a legal determination that the screened party is a sanctioned party; a clear screen is not a legal determination either. Supply name to run the screen; without a name the block reports that no screen ran. The registry params behave exactly as on verify_business. Built Dec 3, 2026; takes effect when the deep route deploys on the business verification API.",
    inputSchema: chainInputSchema(
      {
        url: { type: "string", description: "Website URL to verify." },
        name: { type: "string", description: "Legal business name: used by the registry checks and screened against the OFAC sanctions lists." },
        country: { type: "string", description: "Optional country for the registry packs: US or CA." },
        state: { type: "string", description: "Optional US state or DC code. Without a state, only the federal blocks run." },
        entity_id: { type: "string", description: "Optional US state register entity number (NY DOS ID, CO entity ID, OR registry number, CT account number, FL document number)." },
        ein: { type: "string", description: "Optional US federal EIN, 9 digits. Never a lookup key and never verified; corroborates only where a register publishes it." },
        cik: { type: "string", description: "Optional SEC CIK number; selects the EDGAR filer directly (SEC filers only)." },
        uei: { type: "string", description: "Optional SAM.gov Unique Entity ID, 12 characters (SAM.gov is a search reference in v1)." },
      },
      ["url"]
    ),
    price: "$0.05",
    service: "business verification API",
    method: "GET",
    baseKey: "BUSINESS_VERIFY_BASE_URL",
    path: "/verify/deep",
    argSpec: [
      { name: "url", required: true },
      { name: "name", required: false },
      { name: "country", required: false },
      { name: "state", required: false },
      { name: "entity_id", required: false },
      { name: "ein", required: false },
      { name: "cik", required: false },
      { name: "uei", required: false },
    ],
    toQuery: (args) => ({
      url: args.url,
      ...(args.name ? { name: args.name } : {}),
      ...(args.country ? { country: args.country } : {}),
      ...(args.state ? { state: args.state } : {}),
      ...(args.entity_id ? { entity_id: args.entity_id } : {}),
      ...(args.ein ? { ein: args.ein } : {}),
      ...(args.cik ? { cik: args.cik } : {}),
      ...(args.uei ? { uei: args.uei } : {}),
    }),
  },
  {
    name: "fetch_page",
    description:
      "Fetch a web page cleaned to markdown. Price: $0.005 USDC on Base via x402. Returns the page content as clean markdown with boilerplate removed.",
    inputSchema: urlInputSchema(),
    price: "$0.005",
    service: "fetch and extract API",
    method: "GET",
    baseKey: "FETCH_EXTRACT_BASE_URL",
    path: "/fetch",
  },
  {
    name: "extract_page",
    description:
      "Extract structured data from a web page. Price: $0.005 USDC on Base via x402. Returns structured JSON about the page, including title, headings, links and contact details.",
    inputSchema: urlInputSchema(),
    price: "$0.005",
    service: "fetch and extract API",
    method: "GET",
    baseKey: "FETCH_EXTRACT_BASE_URL",
    path: "/extract",
  },
  {
    name: "seo_audit",
    description:
      "Run an SEO and meta audit of a web page. Price: $0.05 USDC on Base via x402. Returns title and meta description checks, canonical, robots meta, Open Graph tags, heading structure, image alt coverage, sitemap and robots.txt presence, an issues list and a score.",
    inputSchema: urlInputSchema(),
    price: "$0.05",
    service: "site intel API",
    method: "GET",
    baseKey: "SITE_INTEL_BASE_URL",
    path: "/seo",
  },
  {
    name: "link_check",
    description:
      "Check a web page's links for dead and redirecting URLs. Price: $0.01 USDC on Base via x402. Checks up to 10 links and returns the dead and redirecting ones with status codes.",
    inputSchema: urlInputSchema(),
    price: "$0.01",
    service: "site intel API",
    method: "GET",
    baseKey: "SITE_INTEL_BASE_URL",
    path: "/links",
  },
  {
    name: "tech_stack",
    description:
      "Detect a web page's tech stack from its HTML and response headers. Price: $0.02 USDC on Base via x402. Returns the CMS or platform, analytics tools, common JS libraries and server signals, each with the signals that matched.",
    inputSchema: urlInputSchema(),
    price: "$0.02",
    service: "site intel API",
    method: "GET",
    baseKey: "SITE_INTEL_BASE_URL",
    path: "/stack",
  },
  {
    name: "mail_check",
    description:
      "Check a domain's email authentication from DNS: MX records, SPF, DKIM (best effort, states when not determinable) and DMARC with its policy. Price: $0.005 USDC on Base via x402. Pass the site's URL or domain as url; the upstream endpoint uses its hostname.",
    inputSchema: urlInputSchema(),
    price: "$0.005",
    service: "site intel API",
    method: "GET",
    baseKey: "SITE_INTEL_BASE_URL",
    path: "/mailcheck",
  },
  {
    name: "ai_visibility",
    description:
      "Run an AI visibility readiness audit of a site on a 100-point rubric. Price: $0.05 USDC on Base via x402. Returns earned, checkedMaximum, scaledScore and coveragePct together, per-criterion results, and every criterion that could not be verified from the target's own website (GBP, reviews, directories) as notChecked with a reason. Readiness only, not a ranking guarantee. Optional caller-supplied facts the caller already knows enable extra criteria: name enables the social-profile name consistency check, city enables the city and service-area check, and services (a comma-separated list) enables the dedicated service-page check; criteria whose inputs are not supplied come back notChecked.",
    inputSchema: chainInputSchema(
      {
        url: { type: "string", description: "Website URL to audit." },
        name: { type: "string", description: "Optional business name, as the caller knows it. Enables the social-profile name consistency criterion." },
        city: { type: "string", description: "Optional city the business serves. Enables the city and service-area criterion." },
        services: { type: "string", description: "Optional comma-separated list of the business's core services. Enables the dedicated service-page criterion." },
      },
      ["url"]
    ),
    price: "$0.05",
    service: "site intel API",
    method: "GET",
    baseKey: "SITE_INTEL_BASE_URL",
    path: "/ai-visibility",
    argSpec: [
      { name: "url", required: true },
      { name: "name", required: false },
      { name: "city", required: false },
      { name: "services", required: false },
    ],
    toQuery: (args) => ({
      url: args.url,
      ...(args.name ? { name: args.name } : {}),
      ...(args.city ? { city: args.city } : {}),
      ...(args.services ? { services: args.services } : {}),
    }),
  },
  {
    name: "chain_balance",
    description:
      "Read an address's native token balance on an EVM chain (base, ethereum, polygon, arbitrum, optimism). Price: $0.001 USDC on Base via x402. Returns balanceWei and the decimals-applied balance with the chain's native symbol.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Wallet or contract address, 0x-prefixed, 40 hex characters." },
        chain: CHAIN_PROPERTY,
      },
      ["address"]
    ),
    price: "$0.001",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/balance",
    argSpec: [
      { name: "address", required: true },
      { name: "chain", required: false },
    ],
    toQuery: (args) => ({
      address: args.address,
      ...(args.chain ? { chain: args.chain } : {}),
    }),
  },
  {
    name: "token_balance",
    description:
      "Read an address's balance of one ERC-20 token on an EVM chain. Price: $0.002 USDC on Base via x402. Returns the raw balance and the formatted balance with the token's own decimals applied.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Wallet address holding the token, 0x-prefixed, 40 hex characters." },
        token: { type: "string", description: "ERC-20 token contract address, 0x-prefixed, 40 hex characters." },
        chain: CHAIN_PROPERTY,
      },
      ["address", "token"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/token-balance",
    argSpec: [
      { name: "address", required: true },
      { name: "token", required: true },
      { name: "chain", required: false },
    ],
    toQuery: (args) => ({
      address: args.address,
      token: args.token,
      ...(args.chain ? { chain: args.chain } : {}),
    }),
  },
  {
    name: "token_info",
    description:
      "Read an ERC-20 token's metadata on an EVM chain: name, symbol, decimals and total supply (raw and formatted). Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        token: { type: "string", description: "ERC-20 token contract address, 0x-prefixed, 40 hex characters." },
        chain: CHAIN_PROPERTY,
      },
      ["token"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/token-info",
    argSpec: [
      { name: "token", required: true },
      { name: "chain", required: false },
    ],
    toQuery: (args) => ({
      token: args.token,
      ...(args.chain ? { chain: args.chain } : {}),
    }),
  },
  {
    name: "block_info",
    description:
      "Read the latest block on an EVM chain: number, hash, timestamp, transaction count, base fee, gas used and limit. Price: $0.001 USDC on Base via x402.",
    inputSchema: chainInputSchema({ chain: CHAIN_PROPERTY }, []),
    price: "$0.001",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/block",
    argSpec: [{ name: "chain", required: false }],
    toQuery: (args) => ({ ...(args.chain ? { chain: args.chain } : {}) }),
  },
  {
    name: "tx_lookup",
    description:
      "Look up a transaction on an EVM chain, joined with its receipt: from, to, value, block number, status (success, failed, pending) and gas used. An unknown hash returns found: false. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        hash: { type: "string", description: "Transaction hash, 0x-prefixed, 64 hex characters." },
        chain: CHAIN_PROPERTY,
      },
      ["hash"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/tx",
    argSpec: [
      { name: "hash", required: true },
      { name: "chain", required: false },
    ],
    toQuery: (args) => ({
      hash: args.hash,
      ...(args.chain ? { chain: args.chain } : {}),
    }),
  },
  {
    name: "ens_resolve",
    description:
      "Resolve an ENS name on Ethereum mainnet to its address, or pass an address to reverse-resolve its primary ENS name. A bare label gets .eth appended. Unregistered names return resolved: false. Price: $0.003 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        name: { type: "string", description: "ENS name to resolve, or an address for the reverse lookup." },
      },
      ["name"]
    ),
    price: "$0.003",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/ens",
    argSpec: [{ name: "name", required: true }],
    toQuery: (args) => ({ name: args.name }),
  },
  {
    name: "wallet_profile",
    description:
      "Profile a counterparty wallet before paying it: native balance, outgoing transaction count, non-zero balances of well-known tokens (plus any tokens named in the optional tokens argument), code presence, and a wallet-age estimate honestly derived from the first outgoing transaction block (null with the reason stated when it cannot be derived). A Bitcoin address (legacy, P2SH, SegWit or Taproot) is passed through unchanged and returns the BTC profile instead: balance, transaction count, funded and spent totals, and first/last activity when derivable, with the same honest-limits labelling. A Solana address is passed through unchanged and returns the SOL profile: balance, signature count (a labelled lower bound when the address has a very long history), and first/last activity when derivable, with the same honest-limits labelling. Price: $0.005 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Wallet address to profile: an EVM address (0x-prefixed, 40 hex characters), a Bitcoin address (legacy, P2SH, SegWit or Taproot), or a Solana address (base58, 32-44 characters)." },
        chain: CHAIN_PROPERTY,
        tokens: { type: "string", description: "Optional comma-separated ERC-20 token contract addresses to check in addition to the well-known set." },
      },
      ["address"]
    ),
    price: "$0.005",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/wallet-profile",
    argSpec: [
      { name: "address", required: true },
      { name: "chain", required: false },
      { name: "tokens", required: false },
    ],
    toQuery: (args) => ({
      address: args.address,
      ...(args.chain ? { chain: args.chain } : {}),
      ...(args.tokens ? { tokens: args.tokens } : {}),
    }),
  },
  {
    name: "gas_price",
    description:
      "Read current gas prices on an EVM chain: gas price in wei and gwei, the latest block's base fee, a priority fee suggestion and a suggested max fee. Price: $0.001 USDC on Base via x402.",
    inputSchema: chainInputSchema({ chain: CHAIN_PROPERTY }, []),
    price: "$0.001",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/gas",
    argSpec: [{ name: "chain", required: false }],
    toQuery: (args) => ({ ...(args.chain ? { chain: args.chain } : {}) }),
  },
  {
    name: "btc_balance",
    description:
      "Read a Bitcoin address balance: confirmed balance in sats and BTC, unconfirmed (mempool) balance, funded and spent totals, and transaction count. Legacy, P2SH, SegWit and Taproot addresses are accepted and checksum-validated. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Bitcoin address: legacy (1...), P2SH (3...), SegWit (bc1q...) or Taproot (bc1p...)." },
      },
      ["address"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/btc-balance",
    argSpec: [{ name: "address", required: true }],
    toQuery: (args) => ({ address: args.address }),
  },
  {
    name: "btc_tx",
    description:
      "Look up a Bitcoin transaction: confirmation status, block height, fee and fee rate, size, input and output counts, and total output value. An unknown txid returns found: false. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        txid: { type: "string", description: "Bitcoin transaction id, 64 hex characters." },
      },
      ["txid"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/btc-tx",
    argSpec: [{ name: "txid", required: true }],
    toQuery: (args) => ({ txid: args.txid }),
  },
  {
    name: "btc_fees",
    description:
      "Read recommended Bitcoin fee rates in sat/vB: fastest, half hour, hour, economy and minimum. Price: $0.001 USDC on Base via x402.",
    inputSchema: chainInputSchema({}, []),
    price: "$0.001",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/btc-fees",
    argSpec: [],
    toQuery: () => ({}),
  },
  {
    name: "ln_stats",
    description:
      "Read Lightning Network totals: channel count, node count, total capacity in sats and BTC, average and median channel capacity, and the Tor/clearnet node breakdown. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema({}, []),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/ln-stats",
    argSpec: [],
    toQuery: () => ({}),
  },
  {
    name: "ln_node",
    description:
      "Look up a Lightning Network node by public key: alias, capacity, channel counts, first seen and last updated, and city and country when the node announces them. An unknown pubkey returns found: false. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        pubkey: { type: "string", description: "Lightning node public key: a compressed secp256k1 key, 66 hex characters starting 02 or 03." },
      },
      ["pubkey"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/ln-node",
    argSpec: [{ name: "pubkey", required: true }],
    toQuery: (args) => ({ pubkey: args.pubkey }),
  },
  {
    name: "ln_decode",
    description:
      "Decode a BOLT11 Lightning invoice: payment hash, destination public key, amount in sats when present, timestamp, expiry, and description or description-hash presence. Decoding is fully local to the API; malformed invoices return a clean error. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        invoice: { type: "string", description: "BOLT11 payment request (lnbc... mainnet or lntb... testnet)." },
      },
      ["invoice"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/ln-decode",
    argSpec: [{ name: "invoice", required: true }],
    toQuery: (args) => ({ invoice: args.invoice }),
  },
  {
    name: "btc_txs",
    description:
      "List a Bitcoin address's recent transactions, newest first (limit defaults to 10, maximum 25): txid, confirmation status, block height and time when confirmed, fee, and the value in, value out and net relative to the address when derivable (null for coinbase-style inputs). Legacy, P2SH, SegWit and Taproot addresses are accepted and checksum-validated. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Bitcoin address: legacy (1...), P2SH (3...), SegWit (bc1q...) or Taproot (bc1p...)." },
        limit: { type: "string", description: "Optional maximum number of transactions to return, 1 to 25 (values above 25 are clamped). Defaults to 10." },
      },
      ["address"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/btc-txs",
    argSpec: [
      { name: "address", required: true },
      { name: "limit", required: false },
    ],
    toQuery: (args) => ({
      address: args.address,
      ...(args.limit ? { limit: args.limit } : {}),
    }),
  },
  {
    name: "btc_mempool",
    description:
      "Summarize the Bitcoin mempool: pending transaction count, total virtual size, total fees, and a compact fee-rate histogram summary (bucket count and minimum/maximum rates) without the raw histogram. Price: $0.001 USDC on Base via x402.",
    inputSchema: chainInputSchema({}, []),
    price: "$0.001",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/btc-mempool",
    argSpec: [],
    toQuery: () => ({}),
  },
  {
    name: "token_allowance",
    description:
      "Read an ERC-20 allowance before transacting: how much of a token an owner has approved a spender to move, in raw units and formatted with the token's decimals, plus an unlimited flag when the allowance is at or near max uint256 (an unlimited approval is a standing risk worth knowing about). Works on base, ethereum, polygon, arbitrum and optimism. Price: $0.001 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        token: { type: "string", description: "ERC-20 token contract address." },
        owner: { type: "string", description: "Address that granted the approval." },
        spender: { type: "string", description: "Address approved to spend (a router, exchange or contract)." },
        chain: CHAIN_PROPERTY,
      },
      ["token", "owner", "spender"]
    ),
    price: "$0.001",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/allowance",
    argSpec: [
      { name: "token", required: true },
      { name: "owner", required: true },
      { name: "spender", required: true },
      { name: "chain", required: false },
    ],
    toQuery: (args) => ({
      token: args.token,
      owner: args.owner,
      spender: args.spender,
      ...(args.chain ? { chain: args.chain } : {}),
    }),
  },
  {
    name: "token_price",
    description:
      "Read a token's spot price in USD, computed on-chain from Uniswap V2 and V3 liquidity on the token's chain (no external price API): the price, the pair or pool used, and its reserves as a depth signal. The deepest usable pool wins. A token with no usable pool returns found: false rather than a fabricated price. The response labels the source as on-chain DEX spot and notes that spot prices move and thin pools are manipulable. Works on base and ethereum, and on polygon, arbitrum and optimism where canonical Uniswap pools exist. Price: $0.003 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        token: { type: "string", description: "ERC-20 token contract address to price." },
        chain: CHAIN_PROPERTY,
      },
      ["token"]
    ),
    price: "$0.003",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/token-price",
    argSpec: [
      { name: "token", required: true },
      { name: "chain", required: false },
    ],
    toQuery: (args) => ({
      token: args.token,
      ...(args.chain ? { chain: args.chain } : {}),
    }),
  },
  {
    name: "sol_balance",
    description:
      "Read a Solana address balance: lamports and SOL. Base58 addresses are validated (32-44 characters, decodable to 32 bytes); invalid addresses return a clean error. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Solana address (base58, 32-44 characters)." },
      },
      ["address"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/sol-balance",
    argSpec: [{ name: "address", required: true }],
    toQuery: (args) => ({ address: args.address }),
  },
  {
    name: "sol_tx",
    description:
      "Look up a Solana transaction by signature: slot, block time, fee in lamports and SOL, success or failed status with the error when it failed, and instruction and signer counts. An unknown signature returns found: false. Price: $0.002 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        signature: { type: "string", description: "Solana transaction signature (base58, decodes to 64 bytes)." },
      },
      ["signature"]
    ),
    price: "$0.002",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/sol-tx",
    argSpec: [{ name: "signature", required: true }],
    toQuery: (args) => ({ signature: args.signature }),
  },
  {
    name: "cost_basis",
    description:
      "Get a premium UTXO cost basis and unrealized P&L report for a Bitcoin address: every current UTXO with its amount, creation time, basis price and basis total (traced through lineage: single-input carry-forward, pro-rata fan-in blending, CoinJoin and other provenance breaks flagged with a receipt-price fallback), current value at the live price, unrealized P&L, age and long/short holding flag, plus address totals. Prices are Kraken daily closes; the report labels its honest limits in its notes and is not tax advice. Legacy, P2SH, SegWit and Taproot addresses are accepted and checksum-validated. Price: $0.10 USDC on Base via x402.",
    inputSchema: chainInputSchema(
      {
        address: { type: "string", description: "Bitcoin address: legacy (1...), P2SH (3...), SegWit (bc1q...) or Taproot (bc1p...)." },
      },
      ["address"]
    ),
    price: "$0.10",
    service: "chain data API",
    method: "GET",
    baseKey: "CHAIN_DATA_BASE_URL",
    path: "/cost-basis",
    argSpec: [{ name: "address", required: true }],
    toQuery: (args) => ({ address: args.address }),
  },
];

export const TOOL_MAP = new Map(TOOLS.map((tool) => [tool.name, tool]));

export function listTools() {
  return TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

function toolError(text) {
  return {
    content: [{ type: "text", text }],
    isError: true,
  };
}

function toolSuccess(body) {
  const result = {
    content: [{ type: "text", text: JSON.stringify(body) }],
    isError: false,
  };
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    result.structuredContent = body;
  }
  return result;
}

export async function callTool(name, args, env = process.env) {
  const tool = TOOL_MAP.get(name);
  if (!tool) {
    return toolError(`Unknown tool: ${name}`);
  }

  const safeArgs = args && typeof args === "object" ? args : {};

  const baseUrls = resolveBaseUrls(env);
  const base = baseUrls[tool.baseKey];

  let url;
  if (!tool.toQuery) {
    url = safeArgs.url;
    if (typeof url !== "string" || url.length === 0) {
      return toolError(
        `Tool ${name} requires a string argument named "url". No upstream call was made.`
      );
    }
  }

  let upstreamUrl;
  let fetchOptions;
  if (tool.toQuery) {
    // Tools whose upstream call is built from named arguments rather
    // than a single url (the chain data tools). Required arguments
    // are validated here so a bad call never reaches the upstream.
    for (const spec of tool.argSpec || []) {
      const value = safeArgs[spec.name];
      if (spec.required && (typeof value !== "string" || value.length === 0)) {
        return toolError(
          `Tool ${name} requires a string argument named "${spec.name}". No upstream call was made.`
        );
      }
      if (!spec.required && value !== undefined && typeof value !== "string") {
        return toolError(
          `Tool ${name} argument "${spec.name}" must be a string when provided. No upstream call was made.`
        );
      }
    }
    const query = new URLSearchParams(tool.toQuery(safeArgs));
    upstreamUrl = `${base}${tool.path}?${query.toString()}`;
    fetchOptions = {
      method: "GET",
      signal: AbortSignal.timeout(30000),
    };
  } else if (tool.method === "POST") {
    upstreamUrl = `${base}${tool.path}`;
    fetchOptions = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(30000),
    };
  } else {
    upstreamUrl = `${base}${tool.path}?url=${encodeURIComponent(url)}`;
    fetchOptions = {
      method: "GET",
      signal: AbortSignal.timeout(30000),
    };
  }

  let response;
  try {
    response = await fetch(upstreamUrl, fetchOptions);
  } catch (err) {
    const detail = err && err.message ? err.message : String(err);
    return toolError(
      `Could not reach the ${tool.service} at ${base}: ${detail}`
    );
  }

  let bodyText = "";
  try {
    bodyText = await response.text();
  } catch (err) {
    const detail = err && err.message ? err.message : String(err);
    return toolError(
      `Could not read the response from the ${tool.service} at ${base}: ${detail}`
    );
  }

  let body = null;
  let isJson = false;
  if (bodyText) {
    try {
      body = JSON.parse(bodyText);
      isJson = true;
    } catch {
      isJson = false;
    }
  }

  if (response.status >= 200 && response.status < 300) {
    if (isJson) {
      return toolSuccess(body);
    }
    return {
      content: [{ type: "text", text: bodyText }],
      isError: false,
    };
  }

  if (response.status === 402) {
    const detail = isJson ? ` Upstream body: ${JSON.stringify(body)}` : "";
    return toolError(
      `Upstream endpoint requires x402 payment (USDC on Base). Tool ${name} costs ${tool.price} per call. This server sends no payment headers; payment must be handled by the MCP host or marketplace layer.${detail}`
    );
  }

  const upstreamError =
    isJson && body && typeof body.error === "string" ? body.error : null;
  const detail = upstreamError
    ? ` Upstream error: ${upstreamError}`
    : bodyText
      ? ` Upstream body: ${bodyText}`
      : "";
  return toolError(
    `The ${tool.service} returned HTTP ${response.status} for tool ${name}.${detail}`
  );
}
