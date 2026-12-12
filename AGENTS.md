# Repository maintenance instructions

## Scope

chart-lite is an independent, lightweight rework of `antvis/mcp-server-chart`. Keep the default MCP surface limited to `visualize_data`, `visualize_structure`, `visualize_map`, and `plot_math`; route visualization types through the shared registry instead of adding per-chart public tools.

## Engineering constraints

- Preserve the original chart modules as internal renderers and keep public input names concise and normalized.
- Keep math evaluation numeric, bounded, and free of `eval`, `new Function`, file access, network access, and arbitrary JavaScript execution.
- Keep overseas maps local and retain Natural Earth Public Domain, Japan MLIT N03 CC BY 4.0, and geoBoundaries gbOpen source-specific licenses and attribution in data and documentation.
- Do not add authentication, authorization, or enterprise infrastructure unless a concrete product requirement needs it.
- Do not commit secrets, service IDs, cache folders, `node_modules`, build outputs, or temporary diagnostics.

## Validation

Run the following before a release when relevant files change:

```bash
npm run build
npm test -- --run
npx biome ci .
git diff --check
npm pack --dry-run --ignore-scripts
```

When public tool schemas change, refresh the complete serialized `tools/list` comparison and keep the default list below 3,000 DeepSeek V3 tokens. Preserve final smoke evidence in `reports/local-image-smoke/`; do not retain failed retries or transient diagnostics.
