// agentlogic-mcp-server, remote edition: the same 30 tools as the
// stdio server (src/server.js), served over the MCP Streamable HTTP
// transport as a Cloudflare Worker.
//
// Stateless by design: every POST is an independent JSON-RPC exchange,
// no session is created or tracked, and GET on the MCP endpoint is
// refused (405) because this server never initiates a stream. Tool
// definitions and the upstream caller are shared verbatim with the
// stdio server via ./tools.js; the upstream AgentLogic APIs are the
// live workers.dev deployments, set as plain vars in wrangler.toml.
//
// Payment note, same as the stdio server: this module holds no keys
// and sends no payment headers. The upstream APIs are x402-paid; a
// tools/call that reaches a paywalled route returns the upstream 402
// challenge details as a tool error, and payment handling belongs to
// the MCP host or marketplace layer.

import { callTool, listTools } from "./tools.js";

const SERVER_NAME = "agentlogic-mcp-server";
const SERVER_VERSION = "1.0.0";
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

async function handleMessage(message, env) {
  if (!message || typeof message !== "object" || typeof message.method !== "string") {
    return rpcError(
      message && message.id !== undefined ? message.id : null,
      -32600,
      "Invalid request: missing method"
    );
  }
  // Notifications get no reply.
  if (message.id === undefined || message.id === null) return null;

  const { id, method, params } = message;
  switch (method) {
    case "initialize": {
      const requested =
        params && typeof params.protocolVersion === "string"
          ? params.protocolVersion
          : DEFAULT_PROTOCOL_VERSION;
      return rpcResult(id, {
        protocolVersion: requested,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      });
    }
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, { tools: listTools() });
    case "tools/call": {
      const name = params && typeof params.name === "string" ? params.name : "";
      const args =
        params && params.arguments && typeof params.arguments === "object"
          ? params.arguments
          : {};
      const result = await callTool(name, args, env);
      return rpcResult(id, result);
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...extraHeaders },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return jsonResponse(200, {
        status: "ok",
        service: SERVER_NAME,
        transport: "mcp-streamable-http",
        tools: listTools().length,
      });
    }

    if (url.pathname === "/" && request.method === "GET") {
      return jsonResponse(200, {
        name: SERVER_NAME,
        version: SERVER_VERSION,
        description:
          "Shared MCP server for the AgentLogic pay-per-call APIs (website flaw audit, business verification, fetch and extract, site intel, chain data), paid in USDC on Base via x402.",
        transport: "MCP Streamable HTTP (stateless)",
        mcpEndpoint: "/mcp",
        tools: listTools().length,
        seller: "MyceliaLogic",
      });
    }

    if (url.pathname !== "/mcp") {
      return jsonResponse(404, { ok: false, error: "not found" });
    }

    if (request.method === "GET" || request.method === "DELETE") {
      // Stateless server: no server-initiated stream, no sessions.
      return jsonResponse(405, rpcError(null, -32000, "Method not allowed: this MCP server is stateless"), {
        allow: "POST",
      });
    }

    if (request.method !== "POST") {
      return jsonResponse(405, { ok: false, error: "method not allowed" }, { allow: "POST, GET" });
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(400, rpcError(null, -32700, "Parse error: body is not valid JSON"));
    }

    try {
      if (Array.isArray(payload)) {
        if (payload.length === 0) {
          return jsonResponse(400, rpcError(null, -32600, "Invalid request: empty batch"));
        }
        const responses = [];
        for (const message of payload) {
          const response = await handleMessage(message, env);
          if (response !== null) responses.push(response);
        }
        if (responses.length === 0) return jsonResponse(202, null);
        return jsonResponse(200, responses);
      }
      const response = await handleMessage(payload, env);
      if (response === null) return jsonResponse(202, null);
      return jsonResponse(200, response);
    } catch (err) {
      return jsonResponse(
        200,
        rpcError(
          payload && !Array.isArray(payload) && payload.id !== undefined ? payload.id : null,
          -32603,
          `Internal error: ${err && err.message ? err.message : String(err)}`
        )
      );
    }
  },
};
