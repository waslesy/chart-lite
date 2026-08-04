import type { AdaptedVisualization, PublicVisualizationArgs } from "./types";
import { PublicInputError } from "./types";

type RecordValue = Record<string, unknown>;

const OPTION_NAMES = new Set([
  "width",
  "height",
  "theme",
  "background_color",
  "palette",
  "texture",
  "start_at_zero",
  "line_width",
  "x_label",
  "y_label",
  "group",
  "stack",
  "bin_number",
  "shape",
  "color",
  "inner_radius",
  "align",
  "node_align",
  "orient",
  "colors",
  "fill_color",
  "marker_popup",
]);

function record(value: unknown, path: string): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PublicInputError(path, "must be an object");
  }
  return value as RecordValue;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new PublicInputError(path, "must be a non-empty array");
  }
  return value;
}

function string(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new PublicInputError(path, "must be a non-empty string");
  }
  return value;
}

function number(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new PublicInputError(path, "must be a finite number");
  }
  return value;
}

function optionalString(value: unknown, path: string): string | undefined {
  return value === undefined ? undefined : string(value, path);
}

function baseArgs(
  input: PublicVisualizationArgs,
  allowedOptions: readonly string[],
  supportsTitle = true,
): AdaptedVisualization {
  const args: RecordValue = {};
  const warnings: string[] = [];
  if (input.title !== undefined) {
    if (supportsTitle) args.title = input.title;
    else
      warnings.push(`title is not supported by ${input.type} and was ignored`);
  }

  const style: RecordValue = {};
  const allowed = new Set(allowedOptions);
  for (const [name, value] of Object.entries(input.options ?? {})) {
    if (!OPTION_NAMES.has(name) || !allowed.has(name)) {
      warnings.push(
        `options.${name} is not supported by ${input.type} and was ignored`,
      );
      continue;
    }
    switch (name) {
      case "background_color":
        style.backgroundColor = value;
        break;
      case "start_at_zero":
        style.startAtZero = value;
        break;
      case "line_width":
        style.lineWidth = value;
        break;
      case "palette":
      case "texture":
      case "color":
        style[name] = value;
        break;
      case "x_label":
        args.axisXTitle = value;
        break;
      case "y_label":
        args.axisYTitle = value;
        break;
      case "bin_number":
        args.binNumber = value;
        break;
      case "inner_radius":
        args.innerRadius = value;
        break;
      case "node_align":
        args.nodeAlign = value;
        break;
      case "marker_popup":
        args.markerPopup = value;
        break;
      case "colors":
      case "fill_color":
        break;
      default:
        args[name] = value;
    }
  }
  if (Object.keys(style).length > 0) args.style = style;
  return { args, warnings };
}

const STANDARD = [
  "width",
  "height",
  "theme",
  "background_color",
  "palette",
  "texture",
] as const;
const AXES = [...STANDARD, "x_label", "y_label", "start_at_zero"] as const;

export function categoricalAdapter(
  categoryField: "category" | "time" | "name" | "text",
  supportsGroup: boolean,
  extraOptions: readonly string[] = [],
) {
  return (input: PublicVisualizationArgs): AdaptedVisualization => {
    const result = baseArgs(input, [...AXES, ...extraOptions]);
    result.args.data = array(input.data, "data").map((value, index) => {
      const item = record(value, `data[${index}]`);
      const output: RecordValue = {
        [categoryField]: string(item.category, `data[${index}].category`),
        value: number(item.value, `data[${index}].value`),
      };
      if (item.series !== undefined) {
        if (supportsGroup)
          output.group = string(item.series, `data[${index}].series`);
        else
          result.warnings.push(
            `data[${index}].series is not used by ${input.type}`,
          );
      }
      return output;
    });
    return result;
  };
}

export function scatterAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, AXES);
  result.args.data = array(input.data, "data").map((value, index) => {
    const item = record(value, `data[${index}]`);
    const group = optionalString(item.series, `data[${index}].series`);
    return {
      x: number(item.x, `data[${index}].x`),
      y: number(item.y, `data[${index}].y`),
      ...(group ? { group } : {}),
    };
  });
  return result;
}

export function distributionAdapter(histogram = false) {
  return (input: PublicVisualizationArgs): AdaptedVisualization => {
    const result = baseArgs(input, histogram ? [...AXES, "bin_number"] : AXES);
    const values = array(input.data, "data").map((value, index) => {
      const item = record(value, `data[${index}]`);
      const numericValue = number(item.value, `data[${index}].value`);
      if (histogram) return numericValue;
      const category =
        optionalString(item.category, `data[${index}].category`) ?? "All";
      const group = optionalString(item.series, `data[${index}].series`);
      return { category, value: numericValue, ...(group ? { group } : {}) };
    });
    result.args.data = values;
    return result;
  };
}

export function dualAxesAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, [...STANDARD, "x_label", "start_at_zero"]);
  const data = record(input.data, "data");
  const categories = array(data.categories, "data.categories").map((value, i) =>
    string(value, `data.categories[${i}]`),
  );
  result.args.categories = categories;
  result.args.series = array(data.series, "data.series").map((value, i) => {
    const series = record(value, `data.series[${i}]`);
    const type = string(series.type, `data.series[${i}].type`);
    if (type !== "column" && type !== "line") {
      throw new PublicInputError(
        `data.series[${i}].type`,
        "must be 'column' or 'line'",
      );
    }
    const values = array(series.values, `data.series[${i}].values`).map(
      (item, j) => number(item, `data.series[${i}].values[${j}]`),
    );
    if (values.length !== categories.length) {
      throw new PublicInputError(
        `data.series[${i}].values`,
        "length must match data.categories",
      );
    }
    return {
      type,
      data: values,
      ...(series.y_label === undefined
        ? {}
        : { axisYTitle: string(series.y_label, `data.series[${i}].y_label`) }),
    };
  });
  return result;
}

export function liquidAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, [...STANDARD, "shape", "color"]);
  const data = record(input.data, "data");
  const percent = number(data.percent, "data.percent");
  if (percent < 0 || percent > 1) {
    throw new PublicInputError("data.percent", "must be between 0 and 1");
  }
  result.args.percent = percent;
  return result;
}

function treeNode(
  value: unknown,
  path: string,
  names: Set<string> | null,
  withValue: boolean,
  depth = 0,
): RecordValue {
  if (depth > 3)
    throw new PublicInputError(path, "tree depth must not exceed 4");
  const item = record(value, path);
  const name = string(
    item[withValue ? "name" : "label"],
    `${path}.${withValue ? "name" : "label"}`,
  );
  if (names?.has(name))
    throw new PublicInputError(
      `${path}.${withValue ? "name" : "label"}`,
      "must be unique in the tree",
    );
  names?.add(name);
  const output: RecordValue = { name };
  if (withValue) output.value = number(item.value, `${path}.value`);
  if (item.children !== undefined) {
    if (!Array.isArray(item.children))
      throw new PublicInputError(`${path}.children`, "must be an array");
    output.children = item.children.map((child, index) =>
      treeNode(
        child,
        `${path}.children[${index}]`,
        names,
        withValue,
        depth + 1,
      ),
    );
  }
  return output;
}

export function treemapAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, STANDARD);
  result.args.data = array(input.data, "data").map((item, index) =>
    treeNode(item, `data[${index}]`, null, true),
  );
  return result;
}

export function spreadsheetAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, ["width", "height", "theme"], false);
  const data = record(input.data, "data");
  result.args.data = array(data.rows, "data.rows").map((item, index) =>
    record(item, `data.rows[${index}]`),
  );
  for (const [source, target] of [
    ["row_fields", "rows"],
    ["column_fields", "columns"],
    ["value_fields", "values"],
  ] as const) {
    if (data[source] !== undefined) {
      if (!Array.isArray(data[source]))
        throw new PublicInputError(`data.${source}`, "must be an array");
      result.args[target] = (data[source] as unknown[]).map((item, i) =>
        string(item, `data.${source}[${i}]`),
      );
    }
  }
  return result;
}

export function waterfallAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, AXES);
  result.args.data = array(input.data, "data").map((value, index) => {
    const item = record(value, `data[${index}]`);
    const isIntermediateTotal = item.is_intermediate_total === true;
    const isTotal = item.is_total === true;
    const output: RecordValue = {
      category: string(item.category, `data[${index}].category`),
      ...(isIntermediateTotal ? { isIntermediateTotal: true } : {}),
      ...(isTotal ? { isTotal: true } : {}),
    };
    if (!isIntermediateTotal && !isTotal)
      output.value = number(item.value, `data[${index}].value`);
    return output;
  });
  return result;
}

export function nodeEdgeAdapter(kind: "graph" | "sankey") {
  return (input: PublicVisualizationArgs): AdaptedVisualization => {
    const result = baseArgs(
      input,
      kind === "sankey"
        ? [...STANDARD, "node_align"]
        : ["width", "height", "theme", "texture"],
      false,
    );
    const data = record(input.data, "data");
    const idToName = new Map<string, string>();
    const names = new Set<string>();
    const nodes = array(data.nodes, "data.nodes").map((value, index) => {
      const item = record(value, `data.nodes[${index}]`);
      const id = string(item.id, `data.nodes[${index}].id`);
      const name =
        optionalString(item.label, `data.nodes[${index}].label`) ?? id;
      if (idToName.has(id))
        throw new PublicInputError(`data.nodes[${index}].id`, "must be unique");
      if (names.has(name))
        throw new PublicInputError(
          `data.nodes[${index}].label`,
          "must be unique",
        );
      idToName.set(id, name);
      names.add(name);
      return { name };
    });
    if (!Array.isArray(data.edges))
      throw new PublicInputError("data.edges", "must be an array");
    const edges = data.edges.map((value, index) => {
      const item = record(value, `data.edges[${index}]`);
      const sourceId = string(item.source, `data.edges[${index}].source`);
      const targetId = string(item.target, `data.edges[${index}].target`);
      const source = idToName.get(sourceId);
      const target = idToName.get(targetId);
      if (!source)
        throw new PublicInputError(
          `data.edges[${index}].source`,
          "must reference an existing node id",
        );
      if (!target)
        throw new PublicInputError(
          `data.edges[${index}].target`,
          "must reference an existing node id",
        );
      if (kind === "sankey") {
        const weight = number(item.value, `data.edges[${index}].value`);
        if (weight < 0)
          throw new PublicInputError(
            `data.edges[${index}].value`,
            "must be non-negative",
          );
        return { source, target, value: weight };
      }
      const name = optionalString(item.label, `data.edges[${index}].label`);
      return { source, target, ...(name ? { name } : {}) };
    });
    result.args.data = kind === "sankey" ? edges : { nodes, edges };
    return result;
  };
}

export function hierarchyAdapter(organization = false) {
  return (input: PublicVisualizationArgs): AdaptedVisualization => {
    const result = baseArgs(
      input,
      organization
        ? ["width", "height", "theme", "texture", "orient"]
        : ["width", "height", "theme", "texture"],
      false,
    );
    result.args.data = treeNode(input.data, "data", new Set(), false);
    return result;
  };
}

export function vennAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, STANDARD);
  result.args.data = array(input.data, "data").map((value, index) => {
    const item = record(value, `data[${index}]`);
    const sets = array(item.sets, `data[${index}].sets`).map((set, i) =>
      string(set, `data[${index}].sets[${i}]`),
    );
    return {
      sets,
      value: number(item.value, `data[${index}].value`),
      ...(item.label === undefined
        ? {}
        : { label: string(item.label, `data[${index}].label`) }),
    };
  });
  return result;
}

export function pinMapAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, ["width", "height", "marker_popup"]);
  result.args.title = input.title ?? "地点分布";
  result.args.data = array(input.data, "data").map((item, index) =>
    string(item, `data[${index}]`),
  );
  return result;
}

export function pathMapAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, ["width", "height"]);
  result.args.title = input.title ?? "路线地图";
  result.args.data = array(input.data, "data").map((route, routeIndex) => ({
    data: array(route, `data[${routeIndex}]`).map((item, index) =>
      string(item, `data[${routeIndex}][${index}]`),
    ),
  }));
  return result;
}

export function districtMapAdapter(input: PublicVisualizationArgs) {
  const result = baseArgs(input, ["width", "height", "colors", "fill_color"]);
  const data = record(input.data, "data");
  const region = string(data.region, "data.region");
  const values =
    data.values === undefined ? [] : array(data.values, "data.values");
  const numeric =
    values.length > 0 &&
    values.every((value) => {
      const rawValue = record(value, "data.values item").value;
      return typeof rawValue === "number" && Number.isFinite(rawValue);
    });
  const distinctNumericValues = numeric
    ? new Set(
        values.map(
          (value) => record(value, "data.values item").value as number,
        ),
      ).size
    : 0;
  const singleNumericFallback =
    (input.region ?? "china") === "china" &&
    numeric &&
    distinctNumericValues === 1;
  const district: RecordValue = {
    name: region,
    ...(data.label === undefined
      ? {}
      : { dataLabel: string(data.label, "data.label") }),
    ...(data.unit === undefined
      ? {}
      : { dataValueUnit: string(data.unit, "data.unit") }),
    ...(values.length === 0
      ? {}
      : {
          dataType: singleNumericFallback
            ? "enum"
            : numeric
              ? "number"
              : "enum",
          showAllSubdistricts: true,
        }),
    ...(values.length === 0
      ? {}
      : {
          subdistricts: values.map((value, index) => {
            const item = record(value, `data.values[${index}]`);
            const rawValue = item.value;
            if (typeof rawValue !== "string" && typeof rawValue !== "number")
              throw new PublicInputError(
                `data.values[${index}].value`,
                "must be a string or number",
              );
            return {
              name: string(item.name, `data.values[${index}].name`),
              dataValue: String(rawValue),
            };
          }),
        }),
  };
  const options = input.options ?? {};
  if (options.colors !== undefined) district.colors = options.colors;
  if (singleNumericFallback) {
    const configuredColors = options.colors;
    const color =
      Array.isArray(configuredColors) && typeof configuredColors[0] === "string"
        ? configuredColors[0]
        : "#1783FF";
    district.colors = [color];
  }
  if (options.fill_color !== undefined)
    district.style = { fillColor: options.fill_color };
  result.args.title = input.title ?? `${region}地图`;
  result.args.data = district;
  if (singleNumericFallback) {
    result.warnings.push(
      "China district received one distinct numeric value; rendered with a single categorical color because the upstream continuous scale cannot represent a zero-width range.",
    );
    result.meta = {
      sourceDataType: "number",
      applied: "single-value-enum-fallback",
    };
  }
  return result;
}
