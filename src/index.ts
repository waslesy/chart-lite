#!/usr/bin/env node
import { parseArgs } from "node:util";
import {
  runHTTPStreamableServer,
  runSSEServer,
  runStdioServer,
} from "./server";
import { logger } from "./utils/logger";

// Parse command line arguments
const { values } = parseArgs({
  options: {
    transport: {
      type: "string",
      short: "t",
      default: "stdio",
    },
    host: {
      type: "string",
      short: "h",
    },
    port: {
      type: "string",
      short: "p",
    },
    endpoint: {
      type: "string",
      short: "e",
    },
    help: {
      type: "boolean",
      short: "H",
    },
  },
});

// Display help information if requested
if (values.help) {
  console.log(`
chart-lite CLI

Options:
  --transport, -t  Specify the transport protocol: "stdio", "sse", or "streamable" (default: "stdio")
  --host, -h       Specify the host for SSE or streamable transport (default: HOST or localhost)
  --port, -p       Specify the port for SSE or streamable transport (default: PORT or 1122)
  --endpoint, -e   Specify the endpoint for the transport:
                   - For SSE: default is ENDPOINT or "/sse"
                   - For streamable: default is ENDPOINT or "/mcp"
  --help, -H       Show this help message
  `);
  process.exit(0);
}

// Run in the specified transport mode
const transport = values.transport.toLowerCase();

if (transport === "sse") {
  logger.setIsStdio(false);
  const port = Number.parseInt(values.port ?? process.env.PORT ?? "1122", 10);
  // Use provided endpoint or default to "/sse" for SSE
  const endpoint = values.endpoint ?? process.env.ENDPOINT ?? "/sse";
  const host = values.host ?? process.env.HOST ?? "localhost";
  runSSEServer(host, port, endpoint).catch(console.error);
} else if (transport === "streamable") {
  logger.setIsStdio(false);
  const port = Number.parseInt(values.port ?? process.env.PORT ?? "1122", 10);
  // Use provided endpoint or default to "/mcp" for streamable
  const endpoint = values.endpoint ?? process.env.ENDPOINT ?? "/mcp";
  const host = values.host ?? process.env.HOST ?? "localhost";
  runHTTPStreamableServer(host, port, endpoint).catch(console.error);
} else {
  logger.setIsStdio(true);
  runStdioServer().catch(console.error);
}
