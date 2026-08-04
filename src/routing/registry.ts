import * as Charts from "../charts";
import {
  categoricalAdapter,
  distributionAdapter,
  districtMapAdapter,
  dualAxesAdapter,
  hierarchyAdapter,
  liquidAdapter,
  nodeEdgeAdapter,
  pathMapAdapter,
  pinMapAdapter,
  scatterAdapter,
  spreadsheetAdapter,
  treemapAdapter,
  vennAdapter,
  waterfallAdapter,
} from "./adapters";
import type {
  ChartModule,
  VisualizationEntry,
  VisualizationFamily,
} from "./types";

const chart = (name: keyof typeof Charts) => Charts[name] as ChartModule;

export const VISUALIZATION_REGISTRY: readonly VisualizationEntry[] = [
  {
    family: "data",
    publicType: "area",
    internalType: "area",
    chart: chart("area"),
    renderer: "chart",
    expected: '[{"category": string, "value": number, "series"?: string}]',
    adapter: categoricalAdapter("time", true, ["stack", "line_width"]),
  },
  {
    family: "data",
    publicType: "bar",
    internalType: "bar",
    chart: chart("bar"),
    renderer: "chart",
    expected: '[{"category": string, "value": number, "series"?: string}]',
    adapter: categoricalAdapter("category", true, ["group", "stack"]),
  },
  {
    family: "data",
    publicType: "boxplot",
    internalType: "boxplot",
    chart: chart("boxplot"),
    renderer: "chart",
    expected: '[{"value": number, "category"?: string, "series"?: string}]',
    adapter: distributionAdapter(),
  },
  {
    family: "data",
    publicType: "column",
    internalType: "column",
    chart: chart("column"),
    renderer: "chart",
    expected: '[{"category": string, "value": number, "series"?: string}]',
    adapter: categoricalAdapter("category", true, ["group", "stack"]),
  },
  {
    family: "data",
    publicType: "dual_axes",
    internalType: "dual-axes",
    chart: chart("dual-axes"),
    renderer: "chart",
    expected:
      "{categories: string[], series: [{type: 'column'|'line', values: number[], y_label?: string}]}",
    adapter: dualAxesAdapter,
  },
  {
    family: "data",
    publicType: "funnel",
    internalType: "funnel",
    chart: chart("funnel"),
    renderer: "chart",
    expected: '[{"category": string, "value": number}]',
    adapter: categoricalAdapter("category", false),
  },
  {
    family: "data",
    publicType: "histogram",
    internalType: "histogram",
    chart: chart("histogram"),
    renderer: "chart",
    expected: '[{"value": number, "category"?: string, "series"?: string}]',
    adapter: distributionAdapter(true),
  },
  {
    family: "data",
    publicType: "line",
    internalType: "line",
    chart: chart("line"),
    renderer: "chart",
    expected: '[{"category": string, "value": number, "series"?: string}]',
    adapter: categoricalAdapter("time", true, ["line_width"]),
  },
  {
    family: "data",
    publicType: "liquid",
    internalType: "liquid",
    chart: chart("liquid"),
    renderer: "chart",
    expected: "{percent: number from 0 to 1}",
    adapter: liquidAdapter,
  },
  {
    family: "data",
    publicType: "pie",
    internalType: "pie",
    chart: chart("pie"),
    renderer: "chart",
    expected: '[{"category": string, "value": number}]',
    adapter: categoricalAdapter("category", false, ["inner_radius"]),
  },
  {
    family: "data",
    publicType: "radar",
    internalType: "radar",
    chart: chart("radar"),
    renderer: "chart",
    expected: '[{"category": string, "value": number, "series"?: string}]',
    adapter: categoricalAdapter("name", true, ["align", "line_width"]),
  },
  {
    family: "data",
    publicType: "scatter",
    internalType: "scatter",
    chart: chart("scatter"),
    renderer: "chart",
    expected: '[{"x": number, "y": number, "series"?: string}]',
    adapter: scatterAdapter,
  },
  {
    family: "data",
    publicType: "treemap",
    internalType: "treemap",
    chart: chart("treemap"),
    renderer: "chart",
    expected: '[{"name": string, "value": number, "children"?: array}]',
    adapter: treemapAdapter,
  },
  {
    family: "data",
    publicType: "violin",
    internalType: "violin",
    chart: chart("violin"),
    renderer: "chart",
    expected: '[{"value": number, "category"?: string, "series"?: string}]',
    adapter: distributionAdapter(),
  },
  {
    family: "data",
    publicType: "waterfall",
    internalType: "waterfall",
    chart: chart("waterfall"),
    renderer: "chart",
    expected:
      '[{"category": string, "value"?: number, "is_total"?: boolean, "is_intermediate_total"?: boolean}]',
    adapter: waterfallAdapter,
  },
  {
    family: "data",
    publicType: "word_cloud",
    internalType: "word-cloud",
    chart: chart("word-cloud"),
    renderer: "chart",
    expected: '[{"category": string, "value": number}]',
    adapter: categoricalAdapter("text", false),
  },
  {
    family: "data",
    publicType: "spreadsheet",
    internalType: "spreadsheet",
    chart: chart("spreadsheet"),
    renderer: "chart",
    expected:
      "{rows: object[], row_fields?: string[], column_fields?: string[], value_fields?: string[]}",
    adapter: spreadsheetAdapter,
  },

  {
    family: "structure",
    publicType: "fishbone",
    internalType: "fishbone-diagram",
    chart: chart("fishbone-diagram"),
    renderer: "chart",
    expected: "{label: string, children?: array}",
    adapter: hierarchyAdapter(),
  },
  {
    family: "structure",
    publicType: "flow",
    internalType: "flow-diagram",
    chart: chart("flow-diagram"),
    renderer: "chart",
    expected:
      "{nodes: [{id: string, label?: string}], edges: [{source: string, target: string, label?: string}]}",
    adapter: nodeEdgeAdapter("graph"),
  },
  {
    family: "structure",
    publicType: "mind_map",
    internalType: "mind-map",
    chart: chart("mind-map"),
    renderer: "chart",
    expected: "{label: string, children?: array}",
    adapter: hierarchyAdapter(),
  },
  {
    family: "structure",
    publicType: "network",
    internalType: "network-graph",
    chart: chart("network-graph"),
    renderer: "chart",
    expected:
      "{nodes: [{id: string, label?: string}], edges: [{source: string, target: string, label?: string}]}",
    adapter: nodeEdgeAdapter("graph"),
  },
  {
    family: "structure",
    publicType: "organization",
    internalType: "organization-chart",
    chart: chart("organization-chart"),
    renderer: "chart",
    expected: "{label: string, children?: array}",
    adapter: hierarchyAdapter(true),
  },
  {
    family: "structure",
    publicType: "sankey",
    internalType: "sankey",
    chart: chart("sankey"),
    renderer: "chart",
    expected:
      "{nodes: [{id: string, label?: string}], edges: [{source: string, target: string, value: non-negative number}]}",
    adapter: nodeEdgeAdapter("sankey"),
  },
  {
    family: "structure",
    publicType: "venn",
    internalType: "venn",
    chart: chart("venn"),
    renderer: "chart",
    expected: '[{"sets": string[], "value": number, "label"?: string}]',
    adapter: vennAdapter,
  },

  {
    family: "map",
    publicType: "district",
    internalType: "district-map",
    chart: chart("district-map"),
    renderer: "map",
    mapTool: "generate_district_map",
    expected:
      "{region: string, label?: string, unit?: string, values?: [{name: string, value: string|number}]}",
    adapter: districtMapAdapter,
  },
  {
    family: "map",
    publicType: "pin",
    internalType: "pin-map",
    chart: chart("pin-map"),
    renderer: "map",
    mapTool: "generate_pin_map",
    expected: "non-empty string[]",
    adapter: pinMapAdapter,
  },
  {
    family: "map",
    publicType: "path",
    internalType: "path-map",
    chart: chart("path-map"),
    renderer: "map",
    mapTool: "generate_path_map",
    expected: "non-empty string[][]; each inner array is an ordered route",
    adapter: pathMapAdapter,
  },
];

const registry = new Map<string, VisualizationEntry>();
for (const entry of VISUALIZATION_REGISTRY) {
  const key = `${entry.family}:${entry.publicType}`;
  if (registry.has(key))
    throw new Error(`Duplicate visualization route: ${key}`);
  registry.set(key, entry);
}

export function getVisualizationEntry(
  family: VisualizationFamily,
  type: string,
): VisualizationEntry | undefined {
  return registry.get(`${family}:${type}`);
}

export function getTypesForFamily(family: VisualizationFamily): string[] {
  return VISUALIZATION_REGISTRY.filter((entry) => entry.family === family).map(
    (entry) => entry.publicType,
  );
}
