# chart-lite

`chart-lite` is a lightweight rework of [antvis/mcp-server-chart](https://github.com/antvis/mcp-server-chart). It retains all 27 original visualization types but replaces 27 separate MCP tools with four concise, dynamically routed tools. It also adds local two-dimensional mathematical plotting and offline overseas maps.

This is an independent community project, not an AntV official release.

## Why four tools?

Mounting 27 separately described tools consumed substantial model context before any visualization call. chart-lite groups capabilities by intent, normalizes public inputs, and routes them to the existing renderers. The complete `tools/list` definition fell from **14,806** to **1,395 DeepSeek V3 tokens** (90.6% lower), while all 27 visualization types remain available.

| Tool | Types or modes |
| --- | --- |
| `visualize_data` | `area`, `bar`, `boxplot`, `column`, `dual_axes`, `funnel`, `histogram`, `line`, `liquid`, `pie`, `radar`, `scatter`, `treemap`, `violin`, `waterfall`, `word_cloud`, `spreadsheet` |
| `visualize_structure` | `fishbone`, `flow`, `mind_map`, `network`, `organization`, `sankey`, `venn` |
| `visualize_map` | `district`, `pin`, `path` for `china` or `overseas` |
| `plot_math` | `explicit`, `parametric`, `polar`, `implicit` |

## Install

```bash
npm install
npm run build
```

The package is named `chart-lite-mcp` to avoid suggesting that it is the official `@antv/mcp-server-chart` package. It is not published by this repository; use a local checkout or an explicit package release when available.

### stdio MCP configuration

Point an MCP client at a built checkout:

```json
{
  "mcpServers": {
    "chart-lite": {
      "command": "node",
      "args": ["/absolute/path/to/chart-lite/build/index.js"]
    }
  }
}
```

### SSE and Streamable HTTP

```bash
node build/index.js --transport sse --port 1122
node build/index.js --transport streamable --port 1122
```

SSE is served at `/sse`; Streamable HTTP is served at `/mcp`.

### Cloud Streamable HTTP

Copy the committed template to a local `.env`, replace the placeholder token, and keep that file private. `.env` is excluded from Git; `.env.example` is the reference configuration. Generate a suitable token with `openssl rand -hex 32`.

```bash
node --env-file=.env build/index.js --transport streamable --host 0.0.0.0 --port 1122 --endpoint /mcp
```

Command-line `--host`, `--port`, and `--endpoint` values take precedence over `HOST`, `PORT`, and `ENDPOINT` in the environment. Configure a Streamable HTTP client as follows:

```json
{
  "mcpServers": {
    "chart-lite": {
      "url": "http://服务器IP:1122/mcp",
      "headers": {
        "Authorization": "Bearer 与服务器一致的令牌"
      }
    }
  }
}
```

`MCP_BEARER_TOKEN` limits access to the MCP service only. Leave it unset for local unauthenticated HTTP use; when it is set, both SSE and Streamable HTTP require the `Authorization: Bearer <token>` header. stdio is unaffected. Chart and map data sources themselves do not require an API key. Regular charts and China maps send submitted data to the configured remote renderer (AntV by default); do not send sensitive data unless you trust that service.

## Tool inputs

Every visualization tool accepts a `type`, `data`, optional `title`, and optional `options`. Defaults such as dimensions, palette, and theme remain server-side. `plot_math` uses `mode`, `expressions`, optional `domain`/`range`, `title`, and `options`.

### `visualize_data`

Use `line` and `area` for trends; `bar` and `column` for category comparison; `pie` and `liquid` for part-to-whole; `scatter` for numeric relationships; `histogram`, `boxplot`, and `violin` for distributions; `radar`, `funnel`, `waterfall`, `dual_axes`, `treemap`, `word_cloud`, and `spreadsheet` for their respective structures.

Category-based types (`area`, `bar`, `column`, `funnel`, `line`, `pie`, `radar`, `waterfall`, `word_cloud`) share this shape:

```json
{
  "type": "line",
  "data": [
    { "category": "2024", "value": 91, "series": "Sales" },
    { "category": "2025", "value": 99, "series": "Sales" }
  ],
  "title": "Annual sales"
}
```

Scatter points use `{ "x": number, "y": number, "series"?: string }`; distribution observations use `{ "value": number, "category"?: string, "series"?: string }`.

```json
{
  "type": "dual_axes",
  "data": {
    "categories": ["2024", "2025"],
    "series": [
      { "type": "column", "values": [91, 99], "y_label": "Sales" },
      { "type": "line", "values": [0.05, 0.06], "y_label": "Margin" }
    ]
  }
}
```

`liquid` uses `{ "percent": 0.72 }`; `treemap` uses a `{ name, value, children? }` hierarchy; `spreadsheet` uses `{ rows, row_fields?, column_fields?, value_fields? }`.

### `visualize_structure`

`flow`, `network`, and `sankey` use nodes and edges. IDs must be unique and edges must reference them; Sankey edge values must be non-negative.

```json
{
  "type": "flow",
  "data": {
    "nodes": [{ "id": "start", "label": "Start" }, { "id": "finish", "label": "Finish" }],
    "edges": [{ "source": "start", "target": "finish", "label": "Run" }]
  }
}
```

`fishbone`, `mind_map`, and `organization` use `{ "label": string, "children"?: [] }` trees with unique labels. `venn` uses `[{ "sets": ["A", "B"], "value": 3, "label"?: string }]`.

### `visualize_map`

Set `region` to `china` (default) or `overseas`.

China maps preserve the existing remote renderer. Use unambiguous Chinese place names such as `杭州西湖`; a path is an ordered array of place names.

```json
{ "type": "pin", "region": "china", "data": ["杭州西湖", "杭州灵隐寺"], "title": "Hangzhou" }
```

Overseas maps are local SVG renders: no account, tile service, or API key is required. Overseas `pin` and `path` **must provide longitude and latitude**; place-name geocoding is intentionally unavailable.

```json
{
  "type": "pin",
  "region": "overseas",
  "data": [{ "name": "Tokyo Tower", "longitude": 139.7454, "latitude": 35.6586 }]
}
```

```json
{
  "type": "path",
  "region": "overseas",
  "data": [[
    { "longitude": 139.7671, "latitude": 35.6812 },
    { "longitude": 139.7454, "latitude": 35.6586 }
  ]]
}
```

Overseas `district` uses an ISO 3166-1 alpha-3 `country`, `admin_level`, and values keyed by stable `code` or canonical `name`. `ADM0` is globally available. `ADM1` and `ADM2` require a country data pack; the compact bundle currently includes `JPN`.

```json
{
  "type": "district",
  "region": "overseas",
  "data": {
    "country": "JPN",
    "admin_level": "ADM1",
    "values": [{ "code": "JP-13", "value": 100 }]
  }
}
```

For Japan `ADM2`, use five-character municipality codes from MLIT N03 (for example, `"01101"` for 札幌市中央区 or `"26463"` for 伊根町) or the Japanese names in that dataset. Keep leading zeros. Replace legacy geoBoundaries names and `shapeID` values with the corresponding N03 code.

Install additional country packs when developing from source:

```bash
python scripts/fetch-overseas-data.py --country FRA --levels ADM1
```

Regenerating Japan `ADM2` from the pinned GeoJSON requires `shapely==2.1.2` in the Python environment used for the script.

### `plot_math`

Math plots are local numeric SVG renders, not symbolic algebra. The expression parser permits bounded arithmetic and documented numeric functions only; it never executes JavaScript.

```json
{ "mode": "explicit", "expressions": ["sin(x) / x", "cos(x)"], "domain": { "x": [-20, 20] } }
```

```json
{ "mode": "parametric", "expressions": ["x=cos(t); y=sin(t)"], "domain": { "t": [0, "2*pi"] } }
```

```json
{ "mode": "polar", "expressions": ["r=1+2*cos(theta)"], "domain": { "theta": [0, "2*pi"] } }
```

```json
{ "mode": "implicit", "expressions": ["x^2+y^2=25"], "domain": { "x": [-6, 6], "y": [-6, 6] } }
```

Adaptive sampling, discontinuity splitting, equal numeric axis scale, and Marching Squares prevent common false joins at asymptotes. Expressions, AST size, samples, grids, time, and output size are capped.

## Environment

| Variable | Purpose |
| --- | --- |
| `VIS_REQUEST_SERVER` | Override the AntV-compatible remote renderer used for regular charts and China maps. |
| `SERVICE_ID` | Optional existing identifier sent to the remote map service. Keep real values out of source control. |
| `DISABLED_TOOLS` | Comma-separated public tools to hide, for example `visualize_map,plot_math`. |
| `HOST`, `PORT`, `ENDPOINT` | Optional HTTP/SSE listen defaults. Command-line arguments take precedence. |
| `MCP_BEARER_TOKEN` | Optional bearer token required by SSE and Streamable HTTP; never commit a real value. |

## Migration from `generate_*`

The old 27 `generate_*` tools are not exposed by default. Choose the corresponding family tool and pass the visualization kind through `type`: for example, `generate_line_chart` becomes `visualize_data` with `type: "line"`; `generate_sankey_chart` becomes `visualize_structure` with `type: "sankey"`; and map tools become `visualize_map`. Use the unified public data shapes above instead of historical renderer field names.

## Verification

```bash
npm run build
npm test -- --run
npx biome ci .
npm pack --dry-run --ignore-scripts
```

The automated suite covers the four-tool list, all 27 dynamic routes, adapters, transports, maps, expression safety, and math discontinuities. CI regenerates 13 local SVG samples and checks visible source attribution on both Japanese maps. The [image smoke report](reports/local-image-smoke/) includes those local samples and 27 PNGs from earlier runs against the remote renderer. The complete before/after tool definitions and methodology are retained in [`reports/token-comparison.md`](reports/token-comparison.md).

## Known limits

- Regular charts and China maps use an AntV-compatible rendering endpoint; overseas maps and math plots do not.
- China POI names are resolver-dependent. Overseas pins and paths require explicit coordinates.
- Overseas `ADM1`/`ADM2` coverage is limited to installed country packs (only Japan is bundled).
- Math plotting is intentionally two-dimensional and numeric: it does not implement CAS features, 3D surfaces, differential-equation solving, or vector fields.

## Attribution and license

This repository is a refactor of [antvis/mcp-server-chart](https://github.com/antvis/mcp-server-chart); its MIT license and AntV copyright notice are retained in [LICENSE](LICENSE).

Overseas `ADM0` and city data come from Natural Earth (Public Domain). Japan `ADM1` uses geoBoundaries gbOpen data from OpenStreetMap under ODbL 1.0. Japan `ADM2` uses the Japanese Ministry of Land, Infrastructure, Transport and Tourism's 2026 N03 administrative zones under CC BY 4.0. See [data licenses and attribution](src/data/overseas/DATA-LICENSES.md) and [the manifest](src/data/overseas/manifest.json).

For redistribution, use the current Japan `ADM2` data, as older commits and pull requests contain the previous dataset with conflicting upstream license metadata.
