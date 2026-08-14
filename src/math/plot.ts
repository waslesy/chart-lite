import { Buffer } from "node:buffer";
import {
  type CompiledExpression,
  MATH_LIMITS,
  MathInputError,
  compileExpression,
  finiteBound,
} from "./expression";

export type MathMode = "explicit" | "parametric" | "polar" | "implicit";
export type Point = { x: number; y: number };
export type Bounds = { x: [number, number]; y: [number, number] };
export type MathPlot = {
  mode: MathMode;
  expressions: string[];
  segments: Point[][][];
  bounds: Bounds;
  svg: string;
  width: number;
  height: number;
};

export type MathPlotArgs = {
  mode: MathMode;
  expressions: string[];
  domain: Record<string, unknown>;
  range?: Record<string, unknown>;
  title?: string;
  options?: Record<string, unknown>;
};

type Curve = (parameter: number, deadline: number) => Point;
type SampleBudget = { remaining: number };

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new MathInputError(path, "must be an object");
  return value as Record<string, unknown>;
}

function interval(
  source: Record<string, unknown>,
  key: string,
  deadline: number,
): [number, number] {
  const raw = source[key];
  if (!Array.isArray(raw) || raw.length !== 2)
    throw new MathInputError(`domain.${key}`, "must be a two-item interval");
  const result: [number, number] = [
    finiteBound(raw[0], `domain.${key}[0]`, deadline),
    finiteBound(raw[1], `domain.${key}[1]`, deadline),
  ];
  if (result[0] >= result[1])
    throw new MathInputError(
      `domain.${key}`,
      "lower bound must be less than upper bound",
    );
  if (result[1] - result[0] > 1_000_000)
    throw new MathInputError(`domain.${key}`, "span is too large");
  return result;
}

function rangeInterval(
  source: Record<string, unknown> | undefined,
  key: string,
  deadline: number,
): [number, number] | undefined {
  if (!source?.[key]) return undefined;
  return interval({ [key]: source[key] }, key, deadline);
}

function safePoint(point: Point): Point | null {
  return Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    Math.abs(point.x) <= 1e12 &&
    Math.abs(point.y) <= 1e12
    ? point
    : null;
}

function adaptivePoints(
  curve: Curve,
  domain: [number, number],
  deadline: number,
  budget: SampleBudget,
): Array<Point | null> {
  const samples = new Map<number, Point | null>();
  const evaluate = (parameter: number) => {
    if (budget.remaining <= 0)
      throw new MathInputError(
        "expressions",
        `sampling exceeds ${MATH_LIMITS.maxSamples} points`,
      );
    if (!samples.has(parameter)) {
      budget.remaining--;
      samples.set(parameter, safePoint(curve(parameter, deadline)));
    }
    return samples.get(parameter) ?? null;
  };
  const refine = (leftT: number, rightT: number, depth: number) => {
    if (Date.now() > deadline)
      throw new MathInputError("expressions", "calculation timed out");
    const left = evaluate(leftT);
    const right = evaluate(rightT);
    const middleT = (leftT + rightT) / 2;
    const middle = evaluate(middleT);
    if (depth >= MATH_LIMITS.maxSubdivisionDepth) return;
    let shouldRefine = !left || !right || !middle;
    if (left && right && middle) {
      const scale = 1 + Math.hypot(right.x - left.x, right.y - left.y);
      const error = Math.hypot(
        middle.x - (left.x + right.x) / 2,
        middle.y - (left.y + right.y) / 2,
      );
      const jump = Math.hypot(right.x - left.x, right.y - left.y);
      shouldRefine = error / scale > 0.0025 || jump > 25;
    }
    if (shouldRefine) {
      refine(leftT, middleT, depth + 1);
      refine(middleT, rightT, depth + 1);
    }
  };

  const initialIntervals = 48;
  for (let index = 0; index < initialIntervals; index++) {
    const left =
      domain[0] + ((domain[1] - domain[0]) * index) / initialIntervals;
    const right =
      domain[0] + ((domain[1] - domain[0]) * (index + 1)) / initialIntervals;
    refine(left, right, 0);
  }
  return [...samples.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, point]) => point);
}

function percentile(values: number[], fraction: number): number {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))
  ];
}

function splitSegments(points: Array<Point | null>): Point[][] {
  const finite = points.filter((point): point is Point => point !== null);
  const robustX = Math.max(
    1e-9,
    percentile(
      finite.map((point) => Math.abs(point.x)),
      0.95,
    ),
  );
  const robustY = Math.max(
    1e-9,
    percentile(
      finite.map((point) => Math.abs(point.y)),
      0.95,
    ),
  );
  const segments: Point[][] = [];
  let current: Point[] = [];
  for (const point of points) {
    const previous = current[current.length - 1];
    const jump =
      previous &&
      (Math.abs((point?.x ?? 0) - previous.x) > robustX * 8 ||
        Math.abs((point?.y ?? 0) - previous.y) > robustY * 8 ||
        ((point?.y ?? 0) * previous.y < 0 &&
          Math.abs(point?.y ?? 0) > robustY * 3 &&
          Math.abs(previous.y) > robustY * 3));
    if (!point || jump) {
      if (current.length > 1) segments.push(current);
      current = point ? [point] : [];
    } else {
      current.push(point);
    }
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

function normalizeExplicit(source: string, index: number): string {
  const match = source.trim().match(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*(.+)$/i);
  if (match) return match[1];
  if (source.includes("="))
    throw new MathInputError(
      `expressions[${index}]`,
      "explicit mode accepts an expression, y=..., or f(x)=...",
    );
  return source;
}

function compileParametric(
  source: string,
  index: number,
): [CompiledExpression, CompiledExpression] {
  let xSource: string | undefined;
  let ySource: string | undefined;
  for (const assignment of source.split(";")) {
    const match = assignment.trim().match(/^([xy])\s*=\s*(.+)$/i);
    if (!match)
      throw new MathInputError(
        `expressions[${index}]`,
        "expected 'x=...; y=...' ",
      );
    if (match[1].toLowerCase() === "x") xSource = match[2];
    else ySource = match[2];
  }
  if (!xSource || !ySource)
    throw new MathInputError(
      `expressions[${index}]`,
      "must define both x(t) and y(t)",
    );
  return [
    compileExpression(xSource, ["t"], `expressions[${index}].x`),
    compileExpression(ySource, ["t"], `expressions[${index}].y`),
  ];
}

function compilePolar(source: string, index: number): CompiledExpression {
  const match = source.trim().match(/^r\s*=\s*(.+)$/i);
  const expression = match?.[1] ?? source;
  if (expression.includes("="))
    throw new MathInputError(
      `expressions[${index}]`,
      "expected 'r=...' or a radial expression",
    );
  return compileExpression(expression, ["theta"], `expressions[${index}]`);
}

function compileImplicit(source: string, index: number): CompiledExpression {
  const parts = source.split("=");
  if (parts.length !== 2 || parts.some((part) => part.trim() === ""))
    throw new MathInputError(
      `expressions[${index}]`,
      "expected one equation such as x^2+y^2=25",
    );
  return compileExpression(
    `(${parts[0]})-(${parts[1]})`,
    ["x", "y"],
    `expressions[${index}]`,
  );
}

function interpolate(a: Point, b: Point, va: number, vb: number): Point {
  const denominator = va - vb;
  const fraction =
    denominator === 0 ? 0.5 : Math.max(0, Math.min(1, va / denominator));
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
}

function marchingSquares(
  fn: CompiledExpression,
  xDomain: [number, number],
  yDomain: [number, number],
  grid: number,
  deadline: number,
  budget: SampleBudget,
): Point[][] {
  const rows: number[][] = [];
  for (let yIndex = 0; yIndex <= grid; yIndex++) {
    const y = yDomain[0] + ((yDomain[1] - yDomain[0]) * yIndex) / grid;
    const row: number[] = [];
    for (let xIndex = 0; xIndex <= grid; xIndex++) {
      if (Date.now() > deadline)
        throw new MathInputError("expressions", "calculation timed out");
      if (budget.remaining <= 0)
        throw new MathInputError(
          "expressions",
          `sampling exceeds ${MATH_LIMITS.maxSamples} points`,
        );
      budget.remaining--;
      const x = xDomain[0] + ((xDomain[1] - xDomain[0]) * xIndex) / grid;
      row.push(fn({ x, y }, deadline));
    }
    rows.push(row);
  }

  const table: Record<number, number[][]> = {
    1: [[3, 0]],
    2: [[0, 1]],
    3: [[3, 1]],
    4: [[1, 2]],
    5: [
      [3, 2],
      [0, 1],
    ],
    6: [[0, 2]],
    7: [[3, 2]],
    8: [[2, 3]],
    9: [[2, 0]],
    10: [
      [0, 3],
      [1, 2],
    ],
    11: [[2, 1]],
    12: [[1, 3]],
    13: [[1, 0]],
    14: [[0, 3]],
  };
  const segments: Point[][] = [];
  for (let yIndex = 0; yIndex < grid; yIndex++) {
    for (let xIndex = 0; xIndex < grid; xIndex++) {
      const x0 = xDomain[0] + ((xDomain[1] - xDomain[0]) * xIndex) / grid;
      const x1 = xDomain[0] + ((xDomain[1] - xDomain[0]) * (xIndex + 1)) / grid;
      const y0 = yDomain[0] + ((yDomain[1] - yDomain[0]) * yIndex) / grid;
      const y1 = yDomain[0] + ((yDomain[1] - yDomain[0]) * (yIndex + 1)) / grid;
      const corners = [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];
      const values = [
        rows[yIndex][xIndex],
        rows[yIndex][xIndex + 1],
        rows[yIndex + 1][xIndex + 1],
        rows[yIndex + 1][xIndex],
      ];
      if (values.some((value) => !Number.isFinite(value))) continue;
      const cell = values.reduce(
        (mask, value, index) => mask | (value >= 0 ? 1 << index : 0),
        0,
      );
      const edges: Array<[number, number]> = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
      ];
      for (const pair of table[cell] ?? []) {
        const [a0, a1] = edges[pair[0]];
        const [b0, b1] = edges[pair[1]];
        segments.push([
          interpolate(corners[a0], corners[a1], values[a0], values[a1]),
          interpolate(corners[b0], corners[b1], values[b0], values[b1]),
        ]);
      }
    }
  }
  return segments;
}

function dataBounds(segments: Point[][][], fallback: Bounds): Bounds {
  const points = segments.flat(2);
  if (points.length === 0) return fallback;
  const xs = points.map((point) => point.x).filter(Number.isFinite);
  const ys = points.map((point) => point.y).filter(Number.isFinite);
  const robust = (
    values: number[],
    fallbackRange: [number, number],
  ): [number, number] => {
    if (values.length === 0) return fallbackRange;
    const sorted = [...values].sort((a, b) => a - b);
    let min = sorted[Math.floor(sorted.length * 0.01)];
    let max =
      sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.99))];
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const padding = (max - min) * 0.08;
    return [min - padding, max + padding];
  };
  return { x: robust(xs, fallback.x), y: robust(ys, fallback.y) };
}

function equalize(
  bounds: Bounds,
  plotWidth: number,
  plotHeight: number,
): Bounds {
  let [x0, x1] = bounds.x;
  let [y0, y1] = bounds.y;
  const xUnits = (x1 - x0) / plotWidth;
  const yUnits = (y1 - y0) / plotHeight;
  if (xUnits > yUnits) {
    const center = (y0 + y1) / 2;
    const span = xUnits * plotHeight;
    y0 = center - span / 2;
    y1 = center + span / 2;
  } else {
    const center = (x0 + x1) / 2;
    const span = yUnits * plotWidth;
    x0 = center - span / 2;
    x1 = center + span / 2;
  }
  return { x: [x0, x1], y: [y0, y1] };
}

const COLORS = [
  "#1565c0",
  "#d32f2f",
  "#2e7d32",
  "#7b1fa2",
  "#ef6c00",
  "#00838f",
  "#5d4037",
  "#455a64",
];

function xml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[char] as string,
  );
}

function renderSvg(
  segments: Point[][][],
  expressions: string[],
  bounds: Bounds,
  width: number,
  height: number,
  title?: string,
): string {
  const margin = { left: 70, right: 24, top: title ? 64 : 38, bottom: 58 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const x = (value: number) =>
    margin.left +
    ((value - bounds.x[0]) / (bounds.x[1] - bounds.x[0])) * plotWidth;
  const y = (value: number) =>
    margin.top +
    (1 - (value - bounds.y[0]) / (bounds.y[1] - bounds.y[0])) * plotHeight;
  const lines: string[] = [];
  for (let index = 0; index <= 10; index++) {
    const xv = bounds.x[0] + ((bounds.x[1] - bounds.x[0]) * index) / 10;
    const yv = bounds.y[0] + ((bounds.y[1] - bounds.y[0]) * index) / 10;
    lines.push(
      `<line x1="${x(xv)}" y1="${margin.top}" x2="${x(xv)}" y2="${margin.top + plotHeight}" class="grid"/>`,
    );
    lines.push(
      `<line x1="${margin.left}" y1="${y(yv)}" x2="${margin.left + plotWidth}" y2="${y(yv)}" class="grid"/>`,
    );
    lines.push(
      `<text x="${x(xv)}" y="${margin.top + plotHeight + 22}" class="tick" text-anchor="middle">${Number(xv.toPrecision(4))}</text>`,
    );
    lines.push(
      `<text x="${margin.left - 10}" y="${y(yv) + 4}" class="tick" text-anchor="end">${Number(yv.toPrecision(4))}</text>`,
    );
  }
  if (bounds.x[0] <= 0 && bounds.x[1] >= 0)
    lines.push(
      `<line x1="${x(0)}" y1="${margin.top}" x2="${x(0)}" y2="${margin.top + plotHeight}" class="axis"/>`,
    );
  if (bounds.y[0] <= 0 && bounds.y[1] >= 0)
    lines.push(
      `<line x1="${margin.left}" y1="${y(0)}" x2="${margin.left + plotWidth}" y2="${y(0)}" class="axis"/>`,
    );
  segments.forEach((expressionSegments, expressionIndex) => {
    for (const segment of expressionSegments) {
      if (segment.length < 2) continue;
      const path = segment
        .map(
          (point, pointIndex) =>
            `${pointIndex === 0 ? "M" : "L"}${x(point.x).toFixed(2)},${y(point.y).toFixed(2)}`,
        )
        .join(" ");
      lines.push(
        `<path d="${path}" stroke="${COLORS[expressionIndex % COLORS.length]}" class="curve"/>`,
      );
    }
  });
  const legend = expressions
    .map(
      (expression, index) =>
        `<g transform="translate(${margin.left + index * 150},${height - 16})"><line x2="20" stroke="${COLORS[index % COLORS.length]}" stroke-width="3"/><text x="27" y="4" class="legend">${xml(expression.length > 18 ? `${expression.slice(0, 17)}…` : expression)}</text></g>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><style>.grid{stroke:#dce3ea;stroke-width:1}.axis{stroke:#52606d;stroke-width:1.5}.curve{fill:none;stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round}.tick,.legend{font:12px system-ui,sans-serif;fill:#52606d}.title{font:600 20px system-ui,sans-serif;fill:#172b4d}</style><rect width="100%" height="100%" fill="white"/>${title ? `<text x="${width / 2}" y="30" text-anchor="middle" class="title">${xml(title)}</text>` : ""}<rect x="${margin.left}" y="${margin.top}" width="${plotWidth}" height="${plotHeight}" fill="none" stroke="#9aa5b1"/>${lines.join("")}${legend}</svg>`;
}

export function computeMathPlot(raw: unknown): MathPlot {
  const input = object(raw, "arguments") as Partial<MathPlotArgs>;
  const modes: MathMode[] = ["explicit", "parametric", "polar", "implicit"];
  if (!modes.includes(input.mode as MathMode))
    throw new MathInputError("mode", `must be one of: ${modes.join(", ")}`);
  const mode = input.mode as MathMode;
  if (
    !Array.isArray(input.expressions) ||
    input.expressions.length === 0 ||
    input.expressions.length > MATH_LIMITS.maxExpressions
  )
    throw new MathInputError(
      "expressions",
      `must contain 1 to ${MATH_LIMITS.maxExpressions} strings`,
    );
  const expressions = input.expressions.map((value, index) => {
    if (typeof value !== "string")
      throw new MathInputError(`expressions[${index}]`, "must be a string");
    return value;
  });
  const domain = object(input.domain, "domain");
  const requestedRange =
    input.range === undefined ? undefined : object(input.range, "range");
  const options =
    input.options === undefined ? {} : object(input.options, "options");
  const dimension = (name: "width" | "height", fallback: number) => {
    const value = options[name] ?? fallback;
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 320 ||
      value > MATH_LIMITS.maxOutputDimension
    )
      throw new MathInputError(
        `options.${name}`,
        `must be an integer from 320 to ${MATH_LIMITS.maxOutputDimension}`,
      );
    return value;
  };
  const width = dimension("width", 720);
  const height = dimension("height", 720);
  const deadline = Date.now() + MATH_LIMITS.timeoutMs;
  const budget: SampleBudget = { remaining: MATH_LIMITS.maxSamples };
  const expressionSegments: Point[][][] = [];
  let fallback: Bounds = { x: [-10, 10], y: [-10, 10] };

  if (mode === "explicit") {
    const xDomain = interval(domain, "x", deadline);
    fallback.x = xDomain;
    expressions.forEach((source, index) => {
      const fn = compileExpression(
        normalizeExplicit(source, index),
        ["x"],
        `expressions[${index}]`,
      );
      expressionSegments.push(
        splitSegments(
          adaptivePoints(
            (x, limit) => ({ x, y: fn({ x }, limit) }),
            xDomain,
            deadline,
            budget,
          ),
        ),
      );
    });
  } else if (mode === "parametric") {
    const tDomain = interval(domain, "t", deadline);
    expressions.forEach((source, index) => {
      const [xFn, yFn] = compileParametric(source, index);
      expressionSegments.push(
        splitSegments(
          adaptivePoints(
            (t, limit) => ({ x: xFn({ t }, limit), y: yFn({ t }, limit) }),
            tDomain,
            deadline,
            budget,
          ),
        ),
      );
    });
  } else if (mode === "polar") {
    const thetaDomain = interval(domain, "theta", deadline);
    expressions.forEach((source, index) => {
      const fn = compilePolar(source, index);
      expressionSegments.push(
        splitSegments(
          adaptivePoints(
            (theta, limit) => {
              const radius = fn({ theta }, limit);
              return {
                x: radius * Math.cos(theta),
                y: radius * Math.sin(theta),
              };
            },
            thetaDomain,
            deadline,
            budget,
          ),
        ),
      );
    });
  } else {
    const xDomain = interval(domain, "x", deadline);
    const yDomain = interval(domain, "y", deadline);
    fallback = { x: xDomain, y: yDomain };
    const requestedGrid = options.grid_size ?? 96;
    if (
      typeof requestedGrid !== "number" ||
      !Number.isInteger(requestedGrid) ||
      requestedGrid < 32 ||
      requestedGrid > MATH_LIMITS.maxImplicitGrid
    )
      throw new MathInputError(
        "options.grid_size",
        `must be an integer from 32 to ${MATH_LIMITS.maxImplicitGrid}`,
      );
    expressions.forEach((source, index) =>
      expressionSegments.push(
        marchingSquares(
          compileImplicit(source, index),
          xDomain,
          yDomain,
          requestedGrid,
          deadline,
          budget,
        ),
      ),
    );
  }

  const automatic = dataBounds(expressionSegments, fallback);
  const bounds: Bounds = {
    x: rangeInterval(domain, "x", deadline) ?? automatic.x,
    y:
      rangeInterval(requestedRange, "y", deadline) ??
      (mode === "implicit" ? fallback.y : automatic.y),
  };
  const equalBounds = equalize(
    bounds,
    width - 94,
    height - (input.title ? 122 : 96),
  );
  const svg = renderSvg(
    expressionSegments,
    expressions,
    equalBounds,
    width,
    height,
    input.title,
  );
  if (Buffer.byteLength(svg) > 2_000_000)
    throw new MathInputError("output", "SVG output exceeds 2 MB");
  return {
    mode,
    expressions,
    segments: expressionSegments,
    bounds: equalBounds,
    svg,
    width,
    height,
  };
}

export function mathToolResult(args: unknown) {
  const plot = computeMathPlot(args);
  const input = args as MathPlotArgs;
  return {
    content: [
      {
        type: "image" as const,
        data: Buffer.from(plot.svg).toString("base64"),
        mimeType: "image/svg+xml",
      },
    ],
    _meta: {
      spec: {
        type: "math-plot",
        mode: plot.mode,
        expressions: plot.expressions,
        domain: input.domain,
        ...(input.range ? { range: input.range } : {}),
        ...(input.title ? { title: input.title } : {}),
        bounds: plot.bounds,
      },
    },
  };
}
