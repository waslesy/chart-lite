import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";
import { MATH_LIMITS, MathInputError } from "../src/math/expression";
import { computeMathPlot, mathToolResult } from "../src/math/plot";

const allPoints = (plot: ReturnType<typeof computeMathPlot>) =>
  plot.segments.flat(2);

describe("mathematical plotting", () => {
  it.each(["y=x^2", "y=sin(x)"])(
    "plots explicit %s adaptively",
    (expression) => {
      const plot = computeMathPlot({
        mode: "explicit",
        expressions: [expression],
        domain: { x: [-5, 5] },
      });
      expect(allPoints(plot).length).toBeGreaterThan(48);
      expect(plot.svg).toMatch(/^<svg/);
      expect(plot.svg).not.toMatch(/NaN|Infinity/);
    },
  );

  it("keeps multiple explicit functions separate", () => {
    const plot = computeMathPlot({
      mode: "explicit",
      expressions: ["sin(x)", "cos(x)"],
      domain: { x: [-6, 6] },
    });
    expect(plot.segments).toHaveLength(2);
    expect(plot.segments.every((segments) => segments.length > 0)).toBe(true);
  });

  it.each([
    ["1/x", [0]],
    ["tan(x)", [-1.5 * Math.PI, -0.5 * Math.PI, 0.5 * Math.PI, 1.5 * Math.PI]],
  ] as const)(
    "does not bridge discontinuities in %s",
    (expression, discontinuities) => {
      const plot = computeMathPlot({
        mode: "explicit",
        expressions: [expression],
        domain: { x: [-5, 5] },
        range: { y: [-5, 5] },
      });
      expect(plot.segments[0].length).toBeGreaterThan(1);
      expect(
        plot.segments[0].some((segment) => {
          const xs = segment.map((point) => point.x);
          return discontinuities.some(
            (cut) => Math.min(...xs) < cut && Math.max(...xs) > cut,
          );
        }),
      ).toBe(false);
    },
  );

  it("plots a geometrically proportional parametric unit circle", () => {
    const plot = computeMathPlot({
      mode: "parametric",
      expressions: ["x=cos(t); y=sin(t)"],
      domain: { t: [0, "2*pi"] },
    });
    const points = allPoints(plot);
    expect(
      Math.max(
        ...points.map((point) => Math.abs(Math.hypot(point.x, point.y) - 1)),
      ),
    ).toBeLessThan(1e-10);
    const xScale = (plot.bounds.x[1] - plot.bounds.x[0]) / (plot.width - 94);
    const yScale = (plot.bounds.y[1] - plot.bounds.y[0]) / (plot.height - 96);
    expect(xScale).toBeCloseTo(yScale, 10);
  });

  it("plots a polar curve", () => {
    const plot = computeMathPlot({
      mode: "polar",
      expressions: ["r=1+2*cos(theta)"],
      domain: { theta: [0, "2*pi"] },
    });
    expect(allPoints(plot).length).toBeGreaterThan(48);
  });

  it("extracts an implicit circle with Marching Squares", () => {
    const plot = computeMathPlot({
      mode: "implicit",
      expressions: ["x^2+y^2=25"],
      domain: { x: [-6, 6], y: [-6, 6] },
    });
    expect(plot.segments[0].length).toBeGreaterThan(100);
    expect(
      allPoints(plot).every(
        (point) => Math.abs(point.x ** 2 + point.y ** 2 - 25) < 0.1,
      ),
    ).toBe(true);
  });

  it("returns a valid MCP SVG image", () => {
    const result = mathToolResult({
      mode: "explicit",
      expressions: ["x^2"],
      domain: { x: [-2, 2] },
    });
    expect(result.content[0].mimeType).toBe("image/svg+xml");
    expect(Buffer.from(result.content[0].data, "base64").toString()).toMatch(
      /^<svg/,
    );
    expect(result._meta.spec.type).toBe("math-plot");
  });

  it("rejects unsafe, oversized, and excessive work", () => {
    expect(() =>
      computeMathPlot({
        mode: "explicit",
        expressions: ["process.exit()"],
        domain: { x: [-1, 1] },
      }),
    ).toThrow(MathInputError);
    expect(() =>
      computeMathPlot({
        mode: "explicit",
        expressions: ["x".repeat(MATH_LIMITS.maxExpressionLength + 1)],
        domain: { x: [-1, 1] },
      }),
    ).toThrow(/must not exceed/);
    expect(() =>
      computeMathPlot({
        mode: "implicit",
        expressions: ["x+y=0"],
        domain: { x: [-1, 1], y: [-1, 1] },
        options: { grid_size: MATH_LIMITS.maxImplicitGrid + 1 },
      }),
    ).toThrow(/integer from 32/);
    expect(() =>
      computeMathPlot({
        mode: "implicit",
        expressions: ["x+y=0", "x-y=0"],
        domain: { x: [-1, 1], y: [-1, 1] },
        options: { grid_size: 128 },
      }),
    ).toThrow(/sampling exceeds/);
  });
});
