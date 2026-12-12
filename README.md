# chart-lite

`chart-lite` 是基于 [antvis/mcp-server-chart](https://github.com/antvis/mcp-server-chart) 的轻量化重构项目。保留原有的全部 27 种可视化类型，将 27 个独立 MCP 工具整合为 4 个简洁、动态路由的工具，并新增本地二维数学绘图和离线海外地图功能。

本项目为独立社区项目，非 AntV 官方发布。

## 为什么只使用 4 个工具？

挂载 27 个拥有独立描述的工具，在实际调用任何可视化功能之前就会占用大量模型上下文。chart-lite 按用途归类功能，统一对外输入格式，并动态路由至现有渲染器。完整的 `tools/list` 定义从 **14,806 Token 降至 1,395 Token（DeepSeek V3 计数，减少 90.6%）**，同时保留全部 27 种可视化类型。

| 工具 | 支持的类型或模式 |
| --- | --- |
| `visualize_data` | `area`、`bar`、`boxplot`、`column`、`dual_axes`、`funnel`、`histogram`、`line`、`liquid`、`pie`、`radar`、`scatter`、`treemap`、`violin`、`waterfall`、`word_cloud`、`spreadsheet` |
| `visualize_structure` | `fishbone`、`flow`、`mind_map`、`network`、`organization`、`sankey`、`venn` |
| `visualize_map` | `china` 或 `overseas` 区域的 `district`、`pin`、`path` |
| `plot_math` | `explicit`、`parametric`、`polar`、`implicit` |

## 安装

```bash
npm install
npm run build
```

软件包命名为 `chart-lite-mcp`，以免与官方的 `@antv/mcp-server-chart` 软件包混淆。本仓库目前未发布该软件包，请使用本地检出的源码，或在有正式软件包发行版本时使用该版本。

### stdio MCP 配置

在 MCP 客户端中指定本地构建后的入口文件：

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

### SSE 和 Streamable HTTP

```bash
node build/index.js --transport sse --port 1122
node build/index.js --transport streamable --port 1122
```

SSE 的服务端点为 `/sse`，Streamable HTTP 的服务端点为 `/mcp`。

### 云端 Streamable HTTP 部署

将仓库中的配置模板复制为本地 `.env` 文件，替换占位令牌，并妥善保管该文件。`.env` 已被 Git 忽略，`.env.example` 为参考配置。可使用 `openssl rand -hex 32` 生成令牌。

```bash
node --env-file=.env build/index.js --transport streamable --host 0.0.0.0 --port 1122 --endpoint /mcp
```

命令行参数 `--host`、`--port` 和 `--endpoint` 的优先级高于环境变量 `HOST`、`PORT` 和 `ENDPOINT`。Streamable HTTP 客户端配置如下：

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

`MCP_BEARER_TOKEN` 仅用于限制 MCP 服务的访问权限。本地使用无需认证的 HTTP 服务时，可不设置该变量；设置后，SSE 和 Streamable HTTP 均要求提供 `Authorization: Bearer <token>` 请求头。stdio 不受影响。图表和地图的数据源本身不需要 API 密钥。常规图表和中国地图会将提交的数据发送至配置的远程渲染服务（默认为 AntV）；请勿向不受信任的服务发送敏感数据。

## 工具参数

每个可视化工具均接受 `type`、`data`，以及可选的 `title` 和 `options`。尺寸、配色和主题等默认值由服务端管理。`plot_math` 使用 `mode`、`expressions`，以及可选的 `domain` / `range`、`title` 和 `options`。

### `visualize_data`

趋势展示使用折线图 `line` 和面积图 `area`；类别比较使用条形图 `bar` 和柱状图 `column`；占比展示使用饼图 `pie` 和水波图 `liquid`；数值关系使用散点图 `scatter`；数据分布使用直方图 `histogram`、箱线图 `boxplot` 和小提琴图 `violin`。此外还支持雷达图 `radar`、漏斗图 `funnel`、瀑布图 `waterfall`、双轴图 `dual_axes`、矩形树图 `treemap`、词云 `word_cloud` 和电子表格 `spreadsheet`。

基于类别的类型（`area`、`bar`、`column`、`funnel`、`line`、`pie`、`radar`、`waterfall`、`word_cloud`）共用以下数据结构：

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

散点图的数据点使用 `{ "x": number, "y": number, "series"?: string }`；分布图的观测值使用 `{ "value": number, "category"?: string, "series"?: string }`。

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

水波图 `liquid` 使用 `{ "percent": 0.72 }`；矩形树图 `treemap` 使用 `{ name, value, children? }` 层级结构；电子表格 `spreadsheet` 使用 `{ rows, row_fields?, column_fields?, value_fields? }`。

### `visualize_structure`

流程图 `flow`、网络图 `network` 和桑基图 `sankey` 使用节点和边表示结构。节点 ID 必须唯一，边必须引用有效的节点 ID；桑基图的边权重必须为非负数。

```json
{
  "type": "flow",
  "data": {
    "nodes": [{ "id": "start", "label": "Start" }, { "id": "finish", "label": "Finish" }],
    "edges": [{ "source": "start", "target": "finish", "label": "Run" }]
  }
}
```

鱼骨图 `fishbone`、思维导图 `mind_map` 和组织架构图 `organization` 使用 `{ "label": string, "children"?: [] }` 树形结构，标签必须唯一。韦恩图 `venn` 使用 `[{ "sets": ["A", "B"], "value": 3, "label"?: string }]`。

### `visualize_map`

将 `region` 设置为 `china`（默认）或 `overseas`。

中国地图沿用现有的远程渲染器。请使用含义明确的中文地名，例如 `杭州西湖`；路径使用按顺序排列的地名数组。

```json
{ "type": "pin", "region": "china", "data": ["杭州西湖", "杭州灵隐寺"], "title": "Hangzhou" }
```

海外地图在本地渲染为 SVG，无需账号、地图瓦片服务或 API 密钥。海外地图的 `pin` 和 `path` **必须提供经纬度**，暂不提供地名地理编码功能。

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

海外行政区地图 `district` 使用 ISO 3166-1 alpha-3 三字母国家代码 `country`、行政区划级别 `admin_level`，以及通过稳定的 `code` 或标准 `name` 标识行政区的数值数据。`ADM0` 支持全球范围；`ADM1` 和 `ADM2` 需要对应国家的数据包，当前精简版内置日本（`JPN`）数据。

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

日本 `ADM2` 使用日本国土交通省（MLIT）N03 数据集中的五位市区町村代码（例如札幌市中央区的 `"01101"`、伊根町的 `"26463"`），也可使用该数据集中的日文名称。请保留代码前导零，并将旧版 geoBoundaries 的名称和 `shapeID` 替换为对应的 N03 代码。

基于源码开发时，可安装其他国家的数据包：

```bash
python scripts/fetch-overseas-data.py --country FRA --levels ADM1
```

若要使用固定版本的 GeoJSON 重新生成日本 `ADM2` 数据，需要在运行脚本的 Python 环境中安装 `shapely==2.1.2`。

### `plot_math`

数学绘图采用本地数值计算和 SVG 渲染，不提供符号代数运算。表达式解析器仅允许受限的算术运算和已定义的数值函数，绝不会执行 JavaScript。

显函数绘图：

```json
{ "mode": "explicit", "expressions": ["sin(x) / x", "cos(x)"], "domain": { "x": [-20, 20] } }
```

参数方程绘图：

```json
{ "mode": "parametric", "expressions": ["x=cos(t); y=sin(t)"], "domain": { "t": [0, "2*pi"] } }
```

极坐标绘图：

```json
{ "mode": "polar", "expressions": ["r=1+2*cos(theta)"], "domain": { "theta": [0, "2*pi"] } }
```

隐式方程绘图：

```json
{ "mode": "implicit", "expressions": ["x^2+y^2=25"], "domain": { "x": [-6, 6], "y": [-6, 6] } }
```

通过自适应采样、间断点分割、坐标轴等比例缩放和 Marching Squares（移动方格）算法，避免渐近线附近常见的错误连线。系统对表达式、抽象语法树（AST）规模、采样点数、网格、运行时间及输出大小均设置上限。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `VIS_REQUEST_SERVER` | 自定义常规图表和中国地图使用的 AntV 兼容远程渲染服务。 |
| `SERVICE_ID` | 可选的现有服务标识符，发送至远程地图服务。请勿将真实值提交至版本控制系统。 |
| `DISABLED_TOOLS` | 以逗号分隔的待隐藏工具，例如 `visualize_map,plot_math`。 |
| `HOST`、`PORT`、`ENDPOINT` | 可选的 HTTP/SSE 默认监听配置，命令行参数优先。 |
| `MCP_BEARER_TOKEN` | 可选的 SSE 和 Streamable HTTP 访问令牌；请勿提交真实令牌。 |

## 从 `generate_*` 迁移

旧版的 27 个 `generate_*` 工具默认不再对外暴露。请选择对应类别的工具，通过 `type` 指定可视化类型。例如，`generate_line_chart` 迁移至 `visualize_data` 并指定 `type: "line"`；`generate_sankey_chart` 迁移至 `visualize_structure` 并指定 `type: "sankey"`；地图工具统一迁移至 `visualize_map`。请使用上文所述的统一对外数据结构，而非旧版渲染器的字段名称。

## 测试与验证

```bash
npm run build
npm test -- --run
npx biome ci .
npm pack --dry-run --ignore-scripts
```

自动化测试覆盖 4 个工具的列表定义、全部 27 条动态路由、适配器、传输协议、地图、表达式安全性和数学函数间断点。CI 会重新生成 13 个本地 SVG 样例，并检查两种日本地图是否展示数据来源署名。[图像冒烟测试报告](reports/local-image-smoke/) 包含上述本地样例，以及此前通过远程渲染器生成的 27 张 PNG 图像。完整的重构前后工具定义及测量方法见 [Token 对比报告](reports/token-comparison.md)。

## 已知限制

- 常规图表和中国地图依赖 AntV 兼容的远程渲染服务，海外地图和数学绘图不依赖该服务。
- 中国地图的兴趣点（POI）名称解析取决于地名解析服务；海外地图的标记和路径需要明确提供经纬度。
- 海外 `ADM1` / `ADM2` 的覆盖范围取决于已安装的国家数据包，目前仅内置日本数据。
- 数学绘图仅支持二维数值绘图，不提供计算机代数系统（CAS）、三维曲面、微分方程求解或向量场功能。

## 署名与许可证

本仓库基于 [antvis/mcp-server-chart](https://github.com/antvis/mcp-server-chart) 重构，原项目的 MIT 许可证及 AntV 版权声明均保留于 [LICENSE](LICENSE)。

海外 `ADM0` 和城市数据来自 Natural Earth（公有领域）。日本 `ADM1` 使用 geoBoundaries gbOpen 提供的 OpenStreetMap 数据，遵循 ODbL 1.0 许可证。日本 `ADM2` 使用日本国土交通省 2026 年 N03 行政区域数据，遵循 CC BY 4.0 许可证。详见[数据许可证与署名](src/data/overseas/DATA-LICENSES.md)及[数据清单](src/data/overseas/manifest.json)。

重新分发时，请使用当前版本的日本 `ADM2` 数据；旧提交和拉取请求中包含先前使用的数据集，其上游许可证元数据存在冲突。
