import { ErrorCode, type McpError } from "@modelcontextprotocol/sdk/types.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("../src/utils/generate", () => ({
  generateChartUrl: vi.fn(
    async (type: string) => `https://example.test/${type}.png`,
  ),
  generateMap: vi.fn(async () => ({
    metadata: {},
    content: [{ type: "text", text: "https://example.test/map.png" }],
  })),
}));

import {
  VISUALIZATION_REGISTRY,
  getTypesForFamily,
  getVisualizationEntry,
} from "../src/routing/registry";
import { callTool } from "../src/utils/callTool";
import { generateChartUrl, generateMap } from "../src/utils/generate";

const entry = (family: "data" | "structure" | "map", type: string) => {
  const found = getVisualizationEntry(family, type);
  if (!found) throw new Error(`missing ${family}:${type}`);
  return found;
};

describe("dynamic visualization registry", () => {
  beforeEach(() => vi.clearAllMocks());

  it("has one route for every existing visualization", () => {
    expect(VISUALIZATION_REGISTRY).toHaveLength(27);
    expect(
      new Set(VISUALIZATION_REGISTRY.map((item) => item.internalType)).size,
    ).toBe(27);
    expect(getTypesForFamily("data")).toHaveLength(17);
    expect(getTypesForFamily("structure")).toHaveLength(7);
    expect(getTypesForFamily("map")).toHaveLength(3);
  });

  it("adapts all 27 public types into their existing internal schemas", () => {
    const category = [{ category: "A", value: 2, series: "S" }];
    const distribution = [{ value: 2, category: "A", series: "S" }];
    const graph = {
      nodes: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
      ],
      edges: [{ source: "a", target: "b", label: "to", value: 2 }],
    };
    const tree = { label: "Root", children: [{ label: "Child" }] };
    const samples: Record<string, unknown> = {
      "data:area": category,
      "data:bar": category,
      "data:boxplot": distribution,
      "data:column": category,
      "data:dual_axes": {
        categories: ["A"],
        series: [{ type: "line", values: [2] }],
      },
      "data:funnel": category,
      "data:histogram": distribution,
      "data:line": category,
      "data:liquid": { percent: 0.5 },
      "data:pie": category,
      "data:radar": category,
      "data:scatter": [{ x: 1, y: 2, series: "S" }],
      "data:treemap": [
        { name: "Root", value: 2, children: [{ name: "Child", value: 1 }] },
      ],
      "data:violin": distribution,
      "data:waterfall": [
        { category: "A", value: 2 },
        { category: "Total", is_total: true },
      ],
      "data:word_cloud": category,
      "data:spreadsheet": { rows: [{ name: "A", value: 2 }] },
      "structure:fishbone": tree,
      "structure:flow": graph,
      "structure:mind_map": tree,
      "structure:network": graph,
      "structure:organization": tree,
      "structure:sankey": graph,
      "structure:venn": [{ sets: ["A"], value: 2 }],
      "map:district": {
        region: "陕西省",
        values: [{ name: "西安市", value: 2 }],
      },
      "map:pin": ["杭州西湖"],
      "map:path": [["西安钟楼", "西安大雁塔"]],
    };
    for (const route of VISUALIZATION_REGISTRY) {
      const data = samples[`${route.family}:${route.publicType}`];
      const adapted = route.adapter({ type: route.publicType, data });
      expect(
        z.object(route.chart.schema).safeParse(adapted.args).success,
        `${route.family}:${route.publicType}`,
      ).toBe(true);
    }
  });

  it("adapts category/value, scatter, and distributions", () => {
    expect(
      entry("data", "line").adapter({
        type: "line",
        data: [{ category: "2025", value: 23, series: "A" }],
      }).args.data,
    ).toEqual([{ time: "2025", value: 23, group: "A" }]);
    expect(
      entry("data", "scatter").adapter({
        type: "scatter",
        data: [{ x: 1, y: 2, series: "A" }],
      }).args.data,
    ).toEqual([{ x: 1, y: 2, group: "A" }]);
    expect(
      entry("data", "histogram").adapter({
        type: "histogram",
        data: [{ value: 1 }, { value: 2 }],
      }).args.data,
    ).toEqual([1, 2]);
    expect(
      entry("data", "boxplot").adapter({
        type: "boxplot",
        data: [{ value: 1 }],
      }).args.data,
    ).toEqual([{ category: "All", value: 1 }]);
  });

  it("adapts dual axes, liquid, treemap, and spreadsheet", () => {
    const dual = entry("data", "dual_axes").adapter({
      type: "dual_axes",
      data: {
        categories: ["2024", "2025"],
        series: [{ type: "line", values: [1, 2], y_label: "Rate" }],
      },
    });
    expect(dual.args.series).toEqual([
      { type: "line", data: [1, 2], axisYTitle: "Rate" },
    ]);
    expect(
      entry("data", "liquid").adapter({
        type: "liquid",
        data: { percent: 0.72 },
      }).args.percent,
    ).toBe(0.72);
    expect(
      entry("data", "treemap").adapter({
        type: "treemap",
        data: [{ name: "A", value: 3, children: [{ name: "B", value: 2 }] }],
      }).args.data,
    ).toEqual([{ name: "A", value: 3, children: [{ name: "B", value: 2 }] }]);
    expect(
      entry("data", "spreadsheet").adapter({
        type: "spreadsheet",
        data: {
          rows: [{ department: "A", score: 92 }],
          row_fields: ["department"],
          value_fields: ["score"],
        },
      }).args,
    ).toMatchObject({
      data: [{ department: "A", score: 92 }],
      rows: ["department"],
      values: ["score"],
    });
  });

  it("adapts graph, tree, and Venn structures", () => {
    const graphData = {
      nodes: [
        { id: "a", label: "Start" },
        { id: "b", label: "Finish" },
      ],
      edges: [{ source: "a", target: "b", label: "Go", value: 4 }],
    };
    expect(
      entry("structure", "flow").adapter({ type: "flow", data: graphData }).args
        .data,
    ).toEqual({
      nodes: [{ name: "Start" }, { name: "Finish" }],
      edges: [{ source: "Start", target: "Finish", name: "Go" }],
    });
    expect(
      entry("structure", "sankey").adapter({ type: "sankey", data: graphData })
        .args.data,
    ).toEqual([{ source: "Start", target: "Finish", value: 4 }]);
    expect(
      entry("structure", "mind_map").adapter({
        type: "mind_map",
        data: { label: "Root", children: [{ label: "Child" }] },
      }).args.data,
    ).toEqual({
      name: "Root",
      children: [{ name: "Child" }],
    });
    expect(
      entry("structure", "venn").adapter({
        type: "venn",
        data: [{ sets: ["A", "B"], value: 2, label: "AB" }],
      }).args.data,
    ).toEqual([{ sets: ["A", "B"], value: 2, label: "AB" }]);
  });

  it("adapts pin, path, and district maps", () => {
    expect(
      entry("map", "pin").adapter({ type: "pin", data: ["杭州西湖"] }).args,
    ).toMatchObject({ title: "地点分布", data: ["杭州西湖"] });
    expect(
      entry("map", "path").adapter({
        type: "path",
        data: [["西安钟楼", "西安大雁塔"]],
      }).args.data,
    ).toEqual([{ data: ["西安钟楼", "西安大雁塔"] }]);
    expect(
      entry("map", "district").adapter({
        type: "district",
        data: {
          region: "陕西省",
          label: "人口",
          unit: "万",
          values: [{ name: "西安市", value: 100 }],
        },
      }).args.data,
    ).toMatchObject({
      name: "陕西省",
      dataType: "enum",
      dataLabel: "人口",
      dataValueUnit: "万",
      showAllSubdistricts: true,
      subdistricts: [{ name: "西安市", dataValue: "100" }],
    });
  });

  it("uses a single-color enum fallback for zero-width China numeric scales", () => {
    const adapt = (values: Array<{ name: string; value: string | number }>) =>
      entry("map", "district").adapter({
        type: "district",
        region: "china",
        data: { region: "中国", values },
      });

    for (const values of [
      [{ name: "北京市", value: 100 }],
      [
        { name: "北京市", value: 100 },
        { name: "上海市", value: 100 },
      ],
      [
        { name: "北京市", value: -2.5 },
        { name: "上海市", value: -2.5 },
      ],
    ]) {
      const adapted = adapt(values);
      expect(adapted.args.data).toMatchObject({
        dataType: "enum",
        colors: ["#1783FF"],
        subdistricts: values.map((value) => ({
          name: value.name,
          dataValue: String(value.value),
        })),
      });
      expect(adapted.warnings).toHaveLength(1);
      expect(adapted.meta).toEqual({
        sourceDataType: "number",
        applied: "single-value-enum-fallback",
      });
    }

    const distinct = adapt([
      { name: "北京市", value: 50 },
      { name: "上海市", value: 100 },
    ]);
    expect(distinct.args.data).toMatchObject({ dataType: "number" });
    expect(distinct.warnings).toEqual([]);
    expect(distinct.meta).toBeUndefined();

    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const adapted = adapt([{ name: "北京市", value }]);
      expect(adapted.args.data).toMatchObject({ dataType: "enum" });
      expect(adapted.warnings).toEqual([]);
    }

    const stringValue = adapt([{ name: "北京市", value: "" }]);
    expect(stringValue.args.data).toMatchObject({ dataType: "enum" });
    expect(stringValue.warnings).toEqual([]);
  });

  it("exposes the China district fallback in MCP metadata", async () => {
    const result = await callTool("visualize_map", {
      type: "district",
      region: "china",
      title: "单值兼容",
      data: {
        region: "中国",
        label: "测试值",
        values: [{ name: "北京市", value: 100 }],
      },
    });
    expect(generateMap).toHaveBeenCalledWith(
      "generate_district_map",
      expect.objectContaining({
        data: expect.objectContaining({
          dataType: "enum",
          colors: ["#1783FF"],
          subdistricts: [{ name: "北京市", dataValue: "100" }],
        }),
      }),
    );
    expect(result._meta.warnings).toEqual([
      "China district received one distinct numeric value; rendered with a single categorical color because the upstream continuous scale cannot represent a zero-width range.",
    ]);
    expect(result._meta.spec.normalization).toEqual({
      sourceDataType: "number",
      applied: "single-value-enum-fallback",
    });
  });

  it("routes charts and maps through their existing renderers", async () => {
    const chart = await callTool("visualize_data", {
      type: "line",
      data: [{ category: "2025", value: 2 }],
    });
    expect(generateChartUrl).toHaveBeenCalledWith(
      "line",
      expect.objectContaining({ data: [{ time: "2025", value: 2 }] }),
    );
    expect(chart._meta.spec).toMatchObject({ type: "line" });
    const map = await callTool("visualize_map", {
      type: "pin",
      data: ["杭州西湖"],
    });
    expect(generateMap).toHaveBeenCalledWith(
      "generate_pin_map",
      expect.any(Object),
    );
    expect(map._meta.spec).toMatchObject({ type: "pin-map" });
  });

  it("returns concise recoverable errors", async () => {
    await expect(
      callTool("visualize_data", { type: "unknown", data: [] }),
    ).rejects.toMatchObject({ code: ErrorCode.InvalidParams });
    await expect(
      callTool("visualize_data", {
        type: "scatter",
        data: [{ x: 1, y: "bad" }],
      }),
    ).rejects.toThrow(/data\[0\]\.y must be a finite number/);
    await expect(callTool("generate_line_chart", {})).rejects.toEqual(
      expect.objectContaining<McpError>({ code: ErrorCode.MethodNotFound }),
    );
  });
});
