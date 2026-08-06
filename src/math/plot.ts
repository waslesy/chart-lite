export function mathToolResult(args: unknown) {
  const plot = computeMathPlot(args);
  const input = args as MathPlotArgs;
  return {
    content: [
      {
        type: "text" as const,
        text: `![math-plot](data:image/svg+xml;base64,${Buffer.from(plot.svg).toString("base64")})`,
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