import { type ChildProcess, spawn } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, describe, expect, it } from "vitest";
import { getEnabledTools } from "../src/server";

const expectedNames = [
  "visualize_data",
  "visualize_structure",
  "visualize_map",
  "plot_math",
];
const children: ChildProcess[] = [];

function start(
  command: string,
  args: string[],
  environment?: NodeJS.ProcessEnv,
): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env: { ...process.env, ...environment },
    });
    children.push(child);
    child.once("error", reject);
    child.stdout?.once("data", () => resolve(child));
  });
}

async function assertClient(client: Client) {
  const listed = await client.listTools();
  expect(listed.tools.map((tool) => tool.name)).toEqual(expectedNames);
  expect(listed.tools).toHaveLength(4);
  expect(listed.tools.some((tool) => tool.name.includes("schema"))).toBe(false);
  const result = await client.callTool({
    name: "plot_math",
    arguments: {
      mode: "explicit",
      expressions: ["y=x^2"],
      domain: { x: [-2, 2] },
    },
  });
  expect(result.content[0].type).toBe("image");
}

describe("MCP Server", () => {
  it("stdio lists exactly four tools and renders local math", async () => {
    const client = new Client({ name: "stdio-client", version: "1.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["-r", "ts-node/register", "./src/index.ts"],
      }),
    );
    await assertClient(client);
    await client.close();
  });

  it("SSE transport starts and serves the four tools", async () => {
    await start(process.execPath, [
      "-r",
      "ts-node/register",
      "./src/index.ts",
      "-t",
      "sse",
    ]);
    const client = new Client({ name: "sse-client", version: "1.0.0" });
    await client.connect(
      new SSEClientTransport(new URL("http://localhost:1122/sse")),
    );
    await assertClient(client);
    await client.close();
  });

  it("Streamable HTTP transport starts and serves the four tools", async () => {
    await start(process.execPath, [
      "-r",
      "ts-node/register",
      "./src/index.ts",
      "-t",
      "streamable",
    ]);
    const client = new Client({ name: "streamable-client", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://localhost:1122/mcp")),
    );
    await assertClient(client);
    await client.close();
  });

  it("SSE bearer token rejects unauthorized requests and permits an MCP client", async () => {
    const token = "sse-test-token";
    await start(
      process.execPath,
      [
        "-r",
        "ts-node/register",
        "./src/index.ts",
        "-t",
        "sse",
        "--port",
        "1123",
      ],
      { MCP_BEARER_TOKEN: token },
    );

    expect((await fetch("http://localhost:1123/sse")).status).toBe(401);
    expect(
      (
        await fetch("http://localhost:1123/messages", {
          method: "POST",
          headers: { Authorization: "Bearer incorrect" },
        })
      ).status,
    ).toBe(401);

    const client = new Client({ name: "sse-auth-client", version: "1.0.0" });
    await client.connect(
      new SSEClientTransport(new URL("http://localhost:1123/sse"), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      }),
    );
    await assertClient(client);
    await client.close();
  });

  it("Streamable bearer token rejects unauthorized requests and permits an MCP client", async () => {
    const token = "streamable-test-token";
    await start(
      process.execPath,
      [
        "-r",
        "ts-node/register",
        "./src/index.ts",
        "-t",
        "streamable",
        "--port",
        "1124",
      ],
      { MCP_BEARER_TOKEN: token },
    );

    const request = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    };
    expect((await fetch("http://localhost:1124/mcp", request)).status).toBe(
      401,
    );
    expect(
      (
        await fetch("http://localhost:1124/mcp", {
          ...request,
          headers: {
            ...request.headers,
            Authorization: "Bearer incorrect",
          },
        })
      ).status,
    ).toBe(401);

    const client = new Client({
      name: "streamable-auth-client",
      version: "1.0.0",
    });
    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://localhost:1124/mcp"), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      }),
    );
    await assertClient(client);
    await client.close();
  });

  it("DISABLED_TOOLS filters new public names", () => {
    process.env.DISABLED_TOOLS = "visualize_map,plot_math";
    expect(getEnabledTools().map((tool) => tool.name)).toEqual([
      "visualize_data",
      "visualize_structure",
    ]);
  });

  afterEach(() => {
    process.env.DISABLED_TOOLS = undefined;
    for (const child of children.splice(0)) child.kill();
  });
});
