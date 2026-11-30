// agentlogic-mcp-server: a shared MCP server for the AgentLogic APIs.
//
// Plain Node ESM with zero runtime dependencies. Implements the MCP
// protocol directly over stdio as newline-delimited JSON-RPC 2.0.
// Stdout is the protocol channel, so all logging goes to stderr only.

import { createInterface } from "node:readline";
import { callTool, listTools } from "./tools.js";

const SERVER_NAME = "agentlogic-mcp-server";
const SERVER_VERSION = "1.0.0";
const DEFAULT_PROTOCOL_VERSION = "2024-11-05";

function log(...args) {
  console.error(`[${SERVER_NAME}]`, ...args);
}

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message) {
  send({ jsonrpc: "2.0", id, error: { code, message } });
}

async function handleRequest(message) {
  const { id, method, params } = message;

  switch (method) {
    case "initialize": {
      const requested =
        params && typeof params.protocolVersion === "string"
          ? params.protocolVersion
          : DEFAULT_PROTOCOL_VERSION;
      sendResult(id, {
        protocolVersion: requested,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      });
      return;
    }
    case "ping": {
      sendResult(id, {});
      return;
    }
    case "tools/list": {
      sendResult(id, { tools: listTools() });
      return;
    }
    case "tools/call": {
      const name = params && typeof params.name === "string" ? params.name : "";
      const args =
        params && params.arguments && typeof params.arguments === "object"
          ? params.arguments
          : {};
      const result = await callTool(name, args);
      sendResult(id, result);
      return;
    }
    default: {
      sendError(id, -32601, `Method not found: ${method}`);
    }
  }
}

function isNotification(message) {
  return message.id === undefined || message.id === null;
}

async function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  let message;
  try {
    message = JSON.parse(trimmed);
  } catch {
    sendError(null, -32700, "Parse error: line is not valid JSON");
    return;
  }

  if (!message || typeof message !== "object" || typeof message.method !== "string") {
    if (!isNotification(message || {})) {
      sendError(
        message && message.id !== undefined ? message.id : null,
        -32600,
        "Invalid request: missing method"
      );
    }
    return;
  }

  // Notifications get no reply. This covers notifications/initialized
  // and any other notification a host sends.
  if (isNotification(message)) {
    log(`notification received: ${message.method}`);
    return;
  }

  try {
    await handleRequest(message);
  } catch (err) {
    log(`error handling ${message.method}:`, err && err.message ? err.message : err);
    sendError(message.id, -32603, `Internal error: ${err && err.message ? err.message : String(err)}`);
  }
}

// Process lines sequentially so responses stay in request order even
// when a tools/call is waiting on an upstream fetch.
let chain = Promise.resolve();
const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  chain = chain.then(() => handleLine(line)).catch((err) => {
    log("line handler failed:", err && err.message ? err.message : err);
  });
});
rl.on("close", () => {
  chain.then(() => process.exit(0));
});

log(`started, protocol over stdio, server version ${SERVER_VERSION}`);
