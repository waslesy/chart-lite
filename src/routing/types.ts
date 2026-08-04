import type { z } from "zod";

export type VisualizationFamily = "data" | "structure" | "map";
export type RendererKind = "chart" | "map";

export type PublicVisualizationArgs = {
  type: string;
  data: unknown;
  region?: "china" | "overseas";
  title?: string;
  options?: Record<string, unknown>;
};

export type AdaptedVisualization = {
  args: Record<string, unknown>;
  warnings: string[];
  meta?: Record<string, unknown>;
};

export type ChartModule = {
  schema: Record<string, z.ZodType>;
  tool: { name: string };
};

export type VisualizationEntry = {
  family: VisualizationFamily;
  publicType: string;
  internalType: string;
  chart: ChartModule;
  renderer: RendererKind;
  mapTool?: string;
  expected: string;
  adapter: (input: PublicVisualizationArgs) => AdaptedVisualization;
};

export class PublicInputError extends Error {
  constructor(
    public readonly path: string,
    message: string,
  ) {
    super(message);
    this.name = "PublicInputError";
  }
}
