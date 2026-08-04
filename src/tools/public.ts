import type { Tool } from "@modelcontextprotocol/sdk/types.js";

const commonProperties = {
  type: { type: "string" },
  data: {},
  title: { type: "string", description: "Optional visualization title." },
  options: {
    type: "object",
    description:
      "Optional display settings such as width, height, theme, palette, background_color, texture, x_label, y_label, start_at_zero, or type-specific settings.",
    additionalProperties: true,
  },
} as const;

export const PUBLIC_TOOLS: Tool[] = [
  {
    name: "visualize_data",
    description:
      "Create a data chart or spreadsheet. Types: line/area for trends; bar/column for category comparison; pie/liquid for part-to-whole; scatter for numeric x-y relationships; histogram/boxplot/violin for distributions; radar for multidimensional comparison; funnel for stage conversion; waterfall for cumulative changes; dual_axes for unlike scales; treemap for hierarchical size; word_cloud for word frequency; spreadsheet for tables/pivots. Data formats: category charts use [{category:string,value:number,series?:string}]; scatter uses [{x:number,y:number,series?:string}]; distributions use [{value:number,category?:string,series?:string}]; dual_axes uses {categories:string[],series:[{type:'column'|'line',values:number[],y_label?:string}]}; liquid uses {percent:0..1}; treemap uses [{name:string,value:number,children?:array}]; spreadsheet uses {rows:object[],row_fields?:string[],column_fields?:string[],value_fields?:string[]}.",
    inputSchema: {
      type: "object",
      properties: {
        ...commonProperties,
        type: {
          type: "string",
          enum: [
            "area",
            "bar",
            "boxplot",
            "column",
            "dual_axes",
            "funnel",
            "histogram",
            "line",
            "liquid",
            "pie",
            "radar",
            "scatter",
            "treemap",
            "violin",
            "waterfall",
            "word_cloud",
            "spreadsheet",
          ],
        },
      },
      required: ["type", "data"],
      additionalProperties: false,
    },
    annotations: { title: "Visualize Data", readOnlyHint: true },
  },
  {
    name: "visualize_structure",
    description:
      "Create a process, relationship, hierarchy, or set diagram. Types: flow for process steps, network for general relationships, sankey for weighted flow, fishbone for causes, mind_map for topics, organization for reporting hierarchy, venn for set overlap. flow/network/sankey data: {nodes:[{id:string,label?:string}],edges:[{source:string,target:string,label?:string,value?:number}]}; IDs must be unique and edges must reference them; Sankey values are non-negative. fishbone/mind_map/organization data: {label:string,children?:array} with unique labels. venn data: [{sets:string[],value:number,label?:string}].",
    inputSchema: {
      type: "object",
      properties: {
        ...commonProperties,
        type: {
          type: "string",
          enum: [
            "fishbone",
            "flow",
            "mind_map",
            "network",
            "organization",
            "sankey",
            "venn",
          ],
        },
      },
      required: ["type", "data"],
      additionalProperties: false,
    },
    annotations: { title: "Visualize Structure", readOnlyHint: true },
  },
  {
    name: "visualize_map",
    description:
      "Create a map. region defaults to china for backward compatibility: china uses the existing AntV/high-map service and string place names (include a city or administrative area, such as 'Hangzhou West Lake'); overseas uses offline SVG data with no geocoding or API key. Use region:'china' for China and region:'overseas' for other countries/areas. China types: pin data is string[]; path data is string[][]; district data is {region:string,label?:string,unit?:string,values?:[{name:string,value:string|number}]}. Overseas pin uses [{name?:string,longitude:number,latitude:number}] and path uses [[{name?:string,longitude:number,latitude:number}]]; both are global. Overseas district ADM0 uses bundled world countries, while ADM1/ADM2 require an installed country pack (currently JPN). District data is {country:string,admin_level?:'ADM0'|'ADM1'|'ADM2',values:[{code?:string,name?:string,value:string|number}]}; numeric values use continuous colors and strings use categories. title is optional.",
    inputSchema: {
      type: "object",
      properties: {
        ...commonProperties,
        type: { type: "string", enum: ["district", "pin", "path"] },
        region: {
          type: "string",
          enum: ["china", "overseas"],
          default: "china",
          description:
            "china uses the existing remote map service; overseas uses bundled offline SVG data.",
        },
      },
      required: ["type", "data"],
      additionalProperties: false,
    },
    annotations: { title: "Visualize Map", readOnlyHint: true },
  },
  {
    name: "plot_math",
    description:
      "Plot bounded two-dimensional mathematics, not symbolic algebra. Modes: explicit expressions such as 'sin(x)' or 'y=x^2'; parametric pairs such as 'x=cos(t); y=sin(t)'; polar curves such as 'r=1+2*cos(theta)'; implicit equations such as 'x^2+y^2=25'. domain supplies x, y, t, or theta bounds as [number or constant expression, number or constant expression]; range may supply y bounds. Supported operators: + - * / ^. Supported functions: sin cos tan asin acos atan sinh cosh tanh sqrt abs exp log ln floor ceil round min max; constants: pi, e. The server chooses sampling and safely handles discontinuities.",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["explicit", "parametric", "polar", "implicit"],
        },
        expressions: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 8,
        },
        domain: { type: "object", additionalProperties: true },
        range: { type: "object", additionalProperties: true },
        title: { type: "string" },
        options: { type: "object", additionalProperties: true },
      },
      required: ["mode", "expressions", "domain"],
      additionalProperties: false,
    },
    annotations: { title: "Plot Mathematics", readOnlyHint: true },
  },
];

export const PUBLIC_TOOL_NAMES = PUBLIC_TOOLS.map((tool) => tool.name);
