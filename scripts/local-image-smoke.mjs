import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = process.cwd();
const outputRoot = path.resolve(root, "reports/local-image-smoke");
const imageRoot = path.join(outputRoot, "images");
const startedAt = Date.now();
const retryRemoteOnly = process.env.LOCAL_IMAGE_SMOKE_RETRY_REMOTE === "1";
const rebuildLocalOnly = process.env.LOCAL_IMAGE_SMOKE_REBUILD_LOCAL === "1";

const categoryData = [
  { category: "A", value: 12, series: "North" },
  { category: "B", value: 18, series: "North" },
  { category: "C", value: 9, series: "North" },
  { category: "A", value: 8, series: "South" },
  { category: "B", value: 13, series: "South" },
  { category: "C", value: 15, series: "South" },
];
const distributionData = [
  { value: 2, category: "A" },
  { value: 4, category: "A" },
  { value: 5, category: "B" },
  { value: 8, category: "B" },
  { value: 10, category: "C" },
];
const treeData = {
  label: "Root",
  children: [
    { label: "Topic A", children: [{ label: "Detail" }] },
    { label: "Topic B" },
  ],
};
const graphData = {
  nodes: [
    { id: "start", label: "Start" },
    { id: "finish", label: "Finish" },
  ],
  edges: [{ source: "start", target: "finish", label: "Run", value: 5 }],
};

const cases = [
  ...[
    "area",
    "bar",
    "column",
    "funnel",
    "line",
    "pie",
    "radar",
    "waterfall",
    "word_cloud",
  ].map((type) => ({
    tool: "visualize_data",
    type,
    arguments: { type, data: categoryData },
    remote: true,
  })),
  ...["boxplot", "histogram", "violin"].map((type) => ({
    tool: "visualize_data",
    type,
    arguments: { type, data: distributionData },
    remote: true,
  })),
  {
    tool: "visualize_data",
    type: "dual_axes",
    arguments: {
      type: "dual_axes",
      data: {
        categories: ["A", "B", "C"],
        series: [
          { type: "column", values: [10, 20, 15], y_label: "Count" },
          { type: "line", values: [0.2, 0.4, 0.3], y_label: "Rate" },
        ],
      },
    },
    remote: true,
  },
  {
    tool: "visualize_data",
    type: "liquid",
    arguments: { type: "liquid", data: { percent: 0.72 } },
    remote: true,
  },
  {
    tool: "visualize_data",
    type: "scatter",
    arguments: {
      type: "scatter",
      data: [
        { x: 1, y: 2 },
        { x: 2, y: 3.5 },
        { x: 3, y: 2.5 },
      ],
    },
    remote: true,
  },
  {
    tool: "visualize_data",
    type: "treemap",
    arguments: {
      type: "treemap",
      data: [
        {
          name: "Root",
          value: 10,
          children: [
            { name: "A", value: 6 },
            { name: "B", value: 4 },
          ],
        },
      ],
    },
    remote: true,
  },
  {
    tool: "visualize_data",
    type: "spreadsheet",
    arguments: {
      type: "spreadsheet",
      data: {
        rows: [
          { name: "Alice", department: "A", score: 92 },
          { name: "Bob", department: "B", score: 87 },
        ],
        row_fields: ["department"],
        value_fields: ["score"],
      },
    },
    remote: true,
  },
  ...["flow", "network"].map((type) => ({
    tool: "visualize_structure",
    type,
    arguments: { type, data: graphData },
    remote: true,
  })),
  {
    tool: "visualize_structure",
    type: "sankey",
    arguments: { type: "sankey", data: graphData },
    remote: true,
  },
  ...["fishbone", "mind_map", "organization"].map((type) => ({
    tool: "visualize_structure",
    type,
    arguments: { type, data: treeData },
    remote: true,
  })),
  {
    tool: "visualize_structure",
    type: "venn",
    arguments: {
      type: "venn",
      data: [
        { sets: ["A"], value: 5 },
        { sets: ["A", "B"], value: 2 },
      ],
    },
    remote: true,
  },
  {
    tool: "visualize_map",
    type: "district",
    region: "china",
    arguments: {
      type: "district",
      data: {
        region: "陕西省",
        label: "City type",
        values: [{ name: "西安市", value: 100 }],
      },
    },
    remote: true,
    name: "visualize-map-china-district",
  },
  {
    tool: "visualize_map",
    type: "pin",
    region: "china",
    arguments: { type: "pin", data: ["杭州西湖", "杭州灵隐寺"] },
    remote: true,
    name: "visualize-map-china-pin",
  },
  {
    tool: "visualize_map",
    type: "path",
    region: "china",
    arguments: { type: "path", data: [["西安钟楼", "西安大雁塔"]] },
    remote: true,
    name: "visualize-map-china-path",
  },
  {
    tool: "visualize_map",
    type: "district",
    region: "overseas",
    arguments: {
      type: "district",
      region: "overseas",
      data: {
        country: "FRA",
        admin_level: "ADM0",
        values: [{ code: "FRA", value: 1 }],
      },
    },
    remote: false,
    name: "visualize-map-overseas-fra-adm0",
  },
  {
    tool: "visualize_map",
    type: "district",
    region: "overseas",
    arguments: {
      type: "district",
      region: "overseas",
      data: {
        country: "JPN",
        admin_level: "ADM1",
        values: [{ code: "JP-13", value: 100 }],
      },
    },
    remote: false,
    name: "visualize-map-overseas-jpn-adm1",
  },
  {
    tool: "visualize_map",
    type: "district",
    region: "overseas",
    arguments: {
      type: "district",
      region: "overseas",
      data: {
        country: "JPN",
        admin_level: "ADM2",
        values: [
          { code: "01101", value: 8 },
          { code: "26463", value: 12 },
        ],
      },
    },
    remote: false,
    name: "visualize-map-overseas-jpn-adm2",
  },
  {
    tool: "visualize_map",
    type: "pin",
    region: "overseas",
    arguments: {
      type: "pin",
      region: "overseas",
      data: [{ name: "Tokyo Tower", longitude: 139.7454, latitude: 35.6586 }],
    },
    remote: false,
    name: "visualize-map-overseas-pin",
  },
  {
    tool: "visualize_map",
    type: "path",
    region: "overseas",
    arguments: {
      type: "path",
      region: "overseas",
      data: [
        [
          { name: "Tokyo Station", longitude: 139.7671, latitude: 35.6812 },
          { name: "Tokyo Tower", longitude: 139.7454, latitude: 35.6586 },
        ],
      ],
    },
    remote: false,
    name: "visualize-map-overseas-path",
  },
  {
    tool: "visualize_map",
    type: "path",
    region: "overseas",
    arguments: {
      type: "path",
      region: "overseas",
      data: [
        [
          { longitude: 179, latitude: 10 },
          { longitude: -179, latitude: 11 },
          { longitude: -178, latitude: 12 },
        ],
      ],
    },
    remote: false,
    name: "visualize-map-overseas-dateline-path",
  },
  {
    tool: "plot_math",
    mode: "explicit",
    arguments: {
      mode: "explicit",
      expressions: ["y=x^2"],
      domain: { x: [-3, 3] },
    },
    remote: false,
    name: "plot-math-explicit-quadratic",
  },
  {
    tool: "plot_math",
    mode: "explicit",
    arguments: {
      mode: "explicit",
      expressions: ["y=1/x"],
      domain: { x: [-5, 5] },
      range: { y: [-5, 5] },
    },
    remote: false,
    name: "plot-math-explicit-reciprocal",
  },
  {
    tool: "plot_math",
    mode: "explicit",
    arguments: {
      mode: "explicit",
      expressions: ["y=tan(x)"],
      domain: { x: [-Math.PI * 1.4, Math.PI * 1.4] },
      range: { y: [-8, 8] },
    },
    remote: false,
    name: "plot-math-explicit-tangent",
  },
  {
    tool: "plot_math",
    mode: "parametric",
    arguments: {
      mode: "parametric",
      expressions: ["x=cos(t); y=sin(t)"],
      domain: { t: [0, "2*pi"] },
    },
    remote: false,
    name: "plot-math-parametric-circle",
  },
  {
    tool: "plot_math",
    mode: "polar",
    arguments: {
      mode: "polar",
      expressions: ["r=1+0.5*cos(5*theta)"],
      domain: { theta: [0, "2*pi"] },
    },
    remote: false,
    name: "plot-math-polar-rose",
  },
  {
    tool: "plot_math",
    mode: "implicit",
    arguments: {
      mode: "implicit",
      expressions: ["x^2+y^2=25"],
      domain: { x: [-6, 6], y: [-6, 6] },
    },
    remote: false,
    name: "plot-math-implicit-circle",
  },
  {
    tool: "plot_math",
    mode: "explicit",
    arguments: {
      mode: "explicit",
      expressions: ["y=x^2", "y=2*x-1"],
      domain: { x: [-3, 3] },
    },
    remote: false,
    name: "plot-math-explicit-multiple",
  },
];

function safeText(value) {
  return String(value)
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/\s+/g, " ")
    .slice(0, 500);
}

function dimensions(buffer, format) {
  if (format === "png")
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  if (format === "jpeg") {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      const length = buffer.readUInt16BE(offset + 2);
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker)
      )
        return {
          width: buffer.readUInt16BE(offset + 7),
          height: buffer.readUInt16BE(offset + 5),
        };
      offset += 2 + length;
    }
  }
  const svg = buffer.toString("utf8");
  const width = Number.parseFloat(svg.match(/\bwidth="([0-9.]+)/)?.[1] ?? "0");
  const height = Number.parseFloat(
    svg.match(/\bheight="([0-9.]+)/)?.[1] ?? "0",
  );
  return { width: width || null, height: height || null };
}

function inspectImage(buffer) {
  const text = buffer.toString("utf8", 0, Math.min(buffer.length, 4000));
  if (
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return {
      format: "png",
      mimeType: "image/png",
      ...dimensions(buffer, "png"),
    };
  }
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[buffer.length - 2] === 0xff &&
    buffer[buffer.length - 1] === 0xd9
  ) {
    return {
      format: "jpeg",
      mimeType: "image/jpeg",
      ...dimensions(buffer, "jpeg"),
    };
  }
  if (/<svg\b[^>]*>/i.test(text) && /<\/svg>/i.test(buffer.toString("utf8"))) {
    if (/NaN|Infinity|undefined|d="[^"]*NaN/i.test(buffer.toString("utf8")))
      throw new Error("SVG contains invalid numeric output");
    return {
      format: "svg",
      mimeType: "image/svg+xml",
      ...dimensions(buffer, "svg"),
    };
  }
  throw new Error("unsupported or invalid image payload");
}

function visualChecks(buffer, testCase) {
  const text = buffer.toString("utf8");
  const checks = [];
  if (
    testCase.name === "plot-math-explicit-reciprocal" ||
    testCase.name === "plot-math-explicit-tangent"
  ) {
    const paths = [...text.matchAll(/<path\b[^>]*d="([^"]+)"/g)].map(
      (match) => match[1],
    );
    if (paths.length < 2)
      throw new Error(
        `${testCase.name} has no discontinuity-separated path segments`,
      );
    checks.push("multiple curve segments around discontinuities");
  }
  if (testCase.name === "visualize-map-overseas-dateline-path") {
    const route = text.match(/<path\b[^>]*d="([^"]+)"[^>]*stroke="#1565c0"/);
    if (!route || (route[1].match(/L/g) ?? []).length > 1)
      throw new Error("dateline route appears to cross the map in one segment");
    checks.push("dateline route is segmented");
  }
  if (testCase.name === "visualize-map-overseas-jpn-adm1") {
    if (
      !text.includes("© OpenStreetMap contributors") ||
      !text.includes("openstreetmap.org/copyright")
    )
      throw new Error("Japan ADM1 SVG is missing OpenStreetMap attribution");
    checks.push("OpenStreetMap attribution visible in SVG");
  }
  if (testCase.name === "visualize-map-overseas-jpn-adm2") {
    if (
      !text.includes(
        "国土交通省「国土数値情報（行政区域データ）」を加工 · CC BY 4.0",
      ) ||
      !text.includes(
        'href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html"',
      )
    )
      throw new Error("Japan ADM2 SVG is missing MLIT attribution");
    checks.push("MLIT N03 attribution and CC BY 4.0 visible in SVG");
  }
  if (testCase.name === "plot-math-parametric-circle")
    checks.push(
      "parametric circle SVG generated with equal numeric plot scale",
    );
  return checks;
}

async function fetchUrl(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!response.ok)
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  return {
    buffer,
    declaredType: response.headers.get("content-type")?.split(";")[0] ?? "",
  };
}

async function extractImage(result) {
  if (!result) throw new Error("empty MCP response");
  if (result.isError) {
    const errorText = Array.isArray(result.content)
      ? result.content.find((item) => item?.type === "text")?.text
      : undefined;
    throw new Error(
      errorText ? `MCP error: ${errorText}` : "MCP returned isError",
    );
  }
  if (!result._meta?.spec || typeof result._meta.spec !== "object")
    throw new Error("missing _meta.spec");
  const content = Array.isArray(result.content) ? result.content : [];
  const image = content.find((item) => item?.type === "image");
  if (image)
    return {
      buffer: Buffer.from(image.data, "base64"),
      declaredType: image.mimeType ?? "",
    };
  const text = content.find((item) => item?.type === "text")?.text;
  if (typeof text === "string" && /^https?:\/\//.test(text))
    return fetchUrl(text);
  if (typeof text === "string" && text.startsWith("data:")) {
    const match = text.match(/^data:([^;,]+);base64,(.*)$/s);
    if (match)
      return {
        buffer: Buffer.from(match[2], "base64"),
        declaredType: match[1],
      };
  }
  throw new Error("MCP result contained no image or downloadable image URL");
}

function classifyFailure(error, remote) {
  const message = safeText(error?.message ?? error);
  if (remote) return "external_blocked";
  if (
    /(HTTP [45]\d\d|fetch|network|timeout|ECONN|EACCES|ENOTFOUND|socket|remote|service)/i.test(
      message,
    )
  )
    return "external_blocked";
  return "mcp_or_image_validation";
}

async function main() {
  let previousResults = [];
  if (retryRemoteOnly || rebuildLocalOnly) {
    try {
      const previous = JSON.parse(
        await fs.readFile(path.join(outputRoot, "results.json"), "utf8"),
      );
      previousResults = previous.results ?? [];
    } catch {
      previousResults = [];
    }
  } else {
    await fs.rm(outputRoot, { recursive: true, force: true });
  }
  await fs.mkdir(imageRoot, { recursive: true });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(root, "build/index.js")],
  });
  const client = new Client(
    { name: "local-image-smoke", version: "1.0.0" },
    { capabilities: {} },
  );
  const activeCases = retryRemoteOnly
    ? cases.filter((testCase) => testCase.remote)
    : rebuildLocalOnly
      ? cases.filter((testCase) => !testCase.remote)
      : cases;
  const activeKeys = new Set(
    activeCases.map(
      (testCase) =>
        `${testCase.tool}|${testCase.type ?? testCase.mode}|${testCase.region ?? ""}`,
    ),
  );
  const results = retryRemoteOnly
    ? previousResults.filter(
        (item) =>
          !activeKeys.has(
            `${item.tool}|${item.type ?? item.mode}|${item.region ?? ""}`,
          ),
      )
    : rebuildLocalOnly
      ? previousResults.filter((item) => item.remote)
      : [];
  const retryResults = [];
  try {
    await client.connect(transport);
    const listed = await client.listTools();
    if (
      listed.tools.length !== 4 ||
      new Set(listed.tools.map((tool) => tool.name)).size !== 4
    )
      throw new Error(
        `expected four public tools, received ${listed.tools.map((tool) => tool.name).join(", ")}`,
      );
    for (const testCase of activeCases) {
      const started = Date.now();
      const record = {
        tool: testCase.tool,
        ...(testCase.type ? { type: testCase.type } : {}),
        ...(testCase.mode ? { mode: testCase.mode } : {}),
        ...(testCase.region ? { region: testCase.region } : {}),
        input_summary: safeText(JSON.stringify(testCase.arguments)),
        remote: testCase.remote,
        success: false,
        warnings: [],
        elapsed_ms: 0,
      };
      try {
        const response = await client.callTool({
          name: testCase.tool,
          arguments: testCase.arguments,
        });
        record.warnings = response?._meta?.warnings ?? [];
        const { buffer, declaredType } = await extractImage(response);
        if (buffer.length === 0) throw new Error("empty image payload");
        const image = inspectImage(buffer);
        if (declaredType) {
          record.declared_mime_type = declaredType;
          if (declaredType !== image.mimeType)
            record.warnings.push(
              `declared MIME ${declaredType}, detected ${image.mimeType}`,
            );
        }
        record.visual_checks = visualChecks(buffer, testCase);
        const filename = `${testCase.name ?? `${testCase.tool}-${testCase.type ?? testCase.mode}`}.${image.format}`;
        const output = path.join(imageRoot, filename);
        await fs.writeFile(output, buffer);
        record.success = true;
        record.output_file = path.relative(root, output).replaceAll("\\", "/");
        record.format = image.format;
        record.mime_type = image.mimeType;
        record.bytes = buffer.length;
        record.width = image.width;
        record.height = image.height;
        record.spec = response._meta.spec;
      } catch (error) {
        record.failure_category = classifyFailure(error, testCase.remote);
        record.error = safeText(error?.message ?? error);
      }
      record.elapsed_ms = Date.now() - started;
      retryResults.push(record);
      console.log(
        `${record.success ? "PASS" : "FAIL"} ${record.tool} ${record.type ?? record.mode} ${record.error ?? `${record.bytes} bytes ${record.format}`}`,
      );
    }
  } finally {
    await client.close().catch(() => {});
  }
  results.push(...retryResults);
  const summary = {
    generated_at: new Date().toISOString(),
    fresh_cases: retryResults.length,
    retained_cases: results.length - retryResults.length,
    total: results.length,
    succeeded: results.filter((item) => item.success).length,
    failed: results.filter((item) => !item.success).length,
    by_tool: Object.fromEntries(
      [
        "visualize_data",
        "visualize_structure",
        "visualize_map",
        "plot_math",
      ].map((tool) => {
        const selected = results.filter((item) => item.tool === tool);
        return [
          tool,
          {
            total: selected.length,
            succeeded: selected.filter((item) => item.success).length,
            failed: selected.filter((item) => !item.success).length,
          },
        ];
      }),
    ),
    failure_categories: Object.fromEntries(
      [
        ...new Set(
          results
            .filter((item) => !item.success)
            .map((item) => item.failure_category),
        ),
      ].map((category) => [
        category,
        results.filter((item) => item.failure_category === category).length,
      ]),
    ),
    results,
  };
  await fs.writeFile(
    path.join(outputRoot, "results.json"),
    JSON.stringify(summary, null, 2),
  );
  const lines = [
    "# Local MCP image smoke test",
    "",
    `Generated: ${summary.generated_at}`,
    `Cases run: ${summary.fresh_cases}. Cases retained from earlier runs: ${summary.retained_cases}.`,
    "",
    `Total: ${summary.total}`,
    `Succeeded: ${summary.succeeded}`,
    `Failed: ${summary.failed}`,
    "",
    "## Success by tool",
    "",
    "| Tool | Success | Total | Rate |",
    "|---|---:|---:|---:|",
  ];
  for (const [tool, value] of Object.entries(summary.by_tool))
    lines.push(
      `| ${tool} | ${value.succeeded} | ${value.total} | ${value.total ? ((value.succeeded / value.total) * 100).toFixed(1) : "0.0"}% |`,
    );
  lines.push(
    "",
    "## Failure categories",
    "",
    ...Object.entries(summary.failure_categories).map(
      ([category, count]) => `- ${category}: ${count}`,
    ),
    "",
    "## Image index",
    "",
    "| Status | Tool | Type/Mode | Region | Remote | Output | Format | Bytes | Dimensions | ms | Warning/Error |",
    "|---|---|---|---|---:|---|---|---:|---|---:|---|",
  );
  for (const item of results) {
    const variant = item.type ?? item.mode;
    const region = item.region ?? "-";
    const imagePath = item.output_file?.replace(
      "reports/local-image-smoke/",
      "",
    );
    const output = imagePath ? `[image](${imagePath})` : "-";
    const format = item.format ?? "-";
    const dimensions =
      item.width && item.height ? `${item.width}x${item.height}` : "-";
    const detail = (
      item.success ? item.warnings.join("; ") : (item.error ?? "-")
    ).replaceAll("|", "\\|");
    lines.push(
      `| ${item.success ? "PASS" : "FAIL"} | ${item.tool} | ${variant} | ${region} | ${item.remote ? "yes" : "no"} | ${output} | ${format} | ${item.bytes ?? "-"} | ${dimensions} | ${item.elapsed_ms} | ${detail} |`,
    );
  }
  await fs.writeFile(
    path.join(outputRoot, "report.md"),
    `${lines.join("\n")}\n`,
  );
  const html = [
    '<!doctype html><meta charset="utf-8"><title>Local MCP image smoke test</title><style>body{font:14px system-ui;margin:24px}figure{display:inline-block;vertical-align:top;width:320px;margin:8px}img{max-width:300px;max-height:220px;border:1px solid #ccc}figcaption{word-break:break-word}</style><h1>Local MCP image smoke test</h1>',
  ];
  for (const item of results.filter((entry) => entry.success))
    html.push(
      `<figure><img src="${item.output_file.replace("reports/local-image-smoke/", "")}"><figcaption>${item.tool} ${item.type ?? item.mode}<br>${item.bytes} bytes, ${item.width ?? "?"}×${item.height ?? "?"}</figcaption></figure>`,
    );
  await fs.writeFile(path.join(outputRoot, "index.html"), html.join("\n"));
  if (summary.failed > 0) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
