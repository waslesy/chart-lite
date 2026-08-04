import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  startHTTPStreamableServer,
  startSSEMcpServer,
  startStdioMcpServer,
} from "./services";
import { PUBLIC_TOOLS } from "./tools/public";
import { callTool } from "./utils/callTool";
import { getDisabledTools } from "./utils/env";
import { logger } from "./utils/logger";

/**
 * Creates and configures an MCP server for chart generation.
 */
export function createServer(): Server {
  const server = new Server(
    {
      name: "chart-lite",
      version: "0.9.11",
    },
    {
      capabilities: {
        tools: {},
      },
    },
  );

  setupToolHandlers(server);

  server.onerror = (e: Error) => {
    logger.error("Server encountered an error, shutting down", e);
  };

  process.on("SIGINT", async () => {
    logger.info("SIGINT received, shutting down server...");
    await server.close();
    process.exit(0);
  });

  return server;
}

/**
 * Gets enabled tools based on environment variables.
 */
export function getEnabledTools() {
  const disabledTools = getDisabledTools();
  return PUBLIC_TOOLS.filter((tool) => !disabledTools.includes(tool.name));
}

/**
 * Sets up tool handlers for the MCP server.
 */
function setupToolHandlers(server: Server): void {
  logger.info("setting up tool handlers...");
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: getEnabledTools(),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    logger.info("calling tool", request.params.name, request.params.arguments);

    return await callTool(request.params.name, request.params.arguments);
  });
  logger.info("tool handlers set up");
}

/**
 * Runs the server with stdio transport.
 */
export async function runStdioServer(): Promise<void> {
  const server = createServer();
  await startStdioMcpServer(server);
}

/**
 * Runs the server with SSE transport.
 */
export async function runSSEServer(
  host = "localhost",
  port = 1122,
  endpoint = "/sse",
): Promise<void> {
  await startSSEMcpServer(createServer, endpoint, port, host);
}

/**
 * Runs the server with HTTP streamable transport.
 */
export async function runHTTPStreamableServer(
  host = "localhost",
  port = 1122,
  endpoint = "/mcp",
): Promise<void> {
  await startHTTPStreamableServer(createServer, endpoint, port, host);
}
