import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { MathInputError } from "../math/expression";
import { mathToolResult } from "../math/plot";
import { renderOverseasMap } from "../overseas/svg";
import { OverseasMapInputError } from "../overseas/types";
import { getTypesForFamily, getVisualizationEntry } from "../routing/registry";
import {
  PublicInputError,
  type PublicVisualizationArgs,
  type VisualizationFamily,
} from "../routing/types";
import { generateChartUrl, generateMap } from "./generate";
import { logger } from "./logger";
import { ValidateError } from "./validator";

const TOOL_FAMILIES: Record<string, VisualizationFamily> = {
  visualize_data: "data",
  visualize_structure: "structure",
  visualize_map: "map",
};

function publicArguments(value: unknown): PublicVisualizationArgs {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new PublicInputError("arguments", "must be an object");
  const args = value as Record<string, unknown>;
  for (const key of Object.keys(args)) {
    if (!["type", "region", "data", "title", "options"].includes(key))
      throw new PublicInputError(key, "is not a supported top-level field");
  }
  if (typeof args.type !== "string" || args.type.length === 0)
    throw new PublicInputError("type", "must be a non-empty string");
  if (
    args.region !== undefined &&
    args.region !== "china" &&
    args.region !== "overseas"
  )
    throw new PublicInputError("region", "must be 'china' or 'overseas'");
  if (!("data" in args)) throw new PublicInputError("data", "is required");
  if (args.title !== undefined && typeof args.title !== "string")
    throw new PublicInputError("title", "must be a string");
  if (
    args.options !== undefined &&
    (!args.options ||
      typeof args.options !== "object" ||
      Array.isArray(args.options))
  )
    throw new PublicInputError("options", "must be an object");
  return args as PublicVisualizationArgs;
}

function validationIssue(error: z.ZodError): { path: string; message: string } {
  const issue = error.issues[0];
  const path = issue.path.length > 0 ? issue.path.join(".") : "arguments";
  return {
    path,
    message: `${issue.message.charAt(0).toLowerCase()}${issue.message.slice(1)}`,
  };
}

async function callVisualization(
  tool: string,
  family: VisualizationFamily,
  raw: unknown,
) {
  let args: PublicVisualizationArgs;
  try {
    args = publicArguments(raw);
  } catch (error) {
    if (error instanceof PublicInputError)
      throw new McpError(
        ErrorCode.InvalidParams,
        `Invalid data for ${tool}. Problem: ${error.path} ${error.message}.`,
      );
    throw error;
  }

  const entry = getVisualizationEntry(family, args.type);
  if (!entry) {
    throw new McpError(
      ErrorCode.InvalidParams,
      `Invalid type "${args.type}" for ${tool}. Supported: ${getTypesForFamily(family).join(", ")}.`,
    );
  }

  const region = args.region ?? "china";
  if (family !== "map" && args.region !== undefined)
    throw new McpError(
      ErrorCode.InvalidParams,
      `Invalid data for ${tool}. Problem: region is only supported by visualize_map.`,
    );
  if (family === "map" && region === "overseas") {
    try {
      return renderOverseasMap({
        type: args.type as "district" | "pin" | "path",
        region,
        data: args.data,
        ...(args.title === undefined ? {} : { title: args.title }),
        ...(args.options === undefined ? {} : { options: args.options }),
      });
    } catch (error) {
      if (error instanceof OverseasMapInputError)
        throw new McpError(
          ErrorCode.InvalidParams,
          `Invalid data for ${tool} type "${args.type}" region "overseas". Expected: ${entry.expected}. Problem: ${error.path} ${error.message}.`,
        );
      throw error;
    }
  }

  try {
    const adapted = entry.adapter(args);
    const validated = z.object(entry.chart.schema).safeParse(adapted.args);
    if (!validated.success) {
      const issue = validationIssue(validated.error);
      throw new PublicInputError(issue.path, issue.message);
    }
    const normalized = validated.data as Record<string, unknown>;
    const meta = {
      spec: {
        type: entry.internalType,
        ...normalized,
        ...(adapted.meta === undefined ? {} : { normalization: adapted.meta }),
      },
      ...(adapted.warnings.length > 0 ? { warnings: adapted.warnings } : {}),
    };

    if (entry.renderer === "map") {
      const response = await generateMap(entry.mapTool as string, normalized);
      const { metadata: _metadata, ...result } = response;
      return { ...result, _meta: meta };
    }

    const url = await generateChartUrl(entry.internalType, normalized);
    return {
      content: [{ type: "text" as const, text: url }],
      _meta: meta,
    };
  } catch (error) {
    if (error instanceof PublicInputError) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Invalid data for ${tool} type "${args.type}". Expected: ${entry.expected}. Problem: ${error.path} ${error.message}.`,
      );
    }
    if (error instanceof ValidateError) {
      throw new McpError(
        ErrorCode.InvalidParams,
        `Invalid data for ${tool} type "${args.type}". Expected: ${entry.expected}. Problem: ${error.message}.`,
      );
    }
    if (error instanceof McpError) throw error;
    const message =
      error instanceof Error ? error.message : "Unknown rendering error";
    logger.error(`Failed to render ${tool} type ${args.type}: ${message}`);
    return {
      content: [
        {
          type: "text" as const,
          text: `Failed to generate ${args.type}: ${message}`,
        },
      ],
      isError: true,
    };
  }
}

export async function callTool(tool: string, args: unknown = {}) {
  logger.info(`Calling tool: ${tool}`);
  if (tool === "plot_math") {
    try {
      return mathToolResult(args);
    } catch (error) {
      if (error instanceof MathInputError) {
        throw new McpError(
          ErrorCode.InvalidParams,
          `Invalid data for plot_math. Problem: ${error.path} ${error.message}.`,
        );
      }
      throw error;
    }
  }
  const family = TOOL_FAMILIES[tool];
  if (!family)
    throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${tool}.`);
  return callVisualization(tool, family, args);
}
