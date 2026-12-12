import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { ErrorCode, type McpError } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it } from "vitest";
import {
  getBoundaryFeatures,
  getInstalledCountryPacks,
  getManifest,
} from "../src/overseas/data";
import { renderOverseasMap } from "../src/overseas/svg";
import { OverseasMapInputError } from "../src/overseas/types";
import { callTool } from "../src/utils/callTool";

function svgOf(result: ReturnType<typeof renderOverseasMap>): string {
  const image = result.content[0];
  if (image.type !== "image") throw new Error("expected SVG image");
  return Buffer.from(image.data, "base64").toString("utf8");
}

describe("offline overseas maps", () => {
  it("enumerates installed packages and uses manifest metadata", () => {
    const manifest = getManifest();
    for (const [relative, metadata] of Object.entries(manifest.files)) {
      const bytes = fs.readFileSync(
        path.resolve(__dirname, "../src/data/overseas", relative),
      );
      expect(bytes.byteLength).toBe(metadata.byte_size);
      expect(crypto.createHash("sha256").update(bytes).digest("hex")).toBe(
        metadata.sha256,
      );
    }
    expect(getInstalledCountryPacks()).toContain("JPN");
    expect(Object.keys(manifest.country_packs.JPN).sort()).toEqual([
      "ADM1",
      "ADM2",
    ]);
    const result = renderOverseasMap({
      type: "district",
      region: "overseas",
      data: {
        country: "JPN",
        admin_level: "ADM1",
        values: [{ code: "JP-13", value: 100 }],
      },
    });
    const boundary = manifest.files["boundaries/JPN-ADM1.json"];
    expect(result._meta.datasets).toContainEqual(
      expect.objectContaining({
        dataset: boundary.dataset,
        version: boundary.version,
        source_url: boundary.source_url,
        license: boundary.license,
      }),
    );
    expect(result._meta.attribution.join(" ")).toContain(
      "Open Data Commons Open Database License 1.0",
    );
  });

  it("renders global ADM0 without an installed country pack", () => {
    const result = renderOverseasMap({
      type: "district",
      region: "overseas",
      data: {
        country: "FRA",
        admin_level: "ADM0",
        values: [{ code: "FRA", value: 1 }],
      },
    });
    expect(result._meta.spec).toMatchObject({ data: { admin_level: "ADM0" } });
  });

  it("distinguishes an uninstalled country pack from an unmatched region", () => {
    expect(() =>
      renderOverseasMap({
        type: "district",
        region: "overseas",
        data: {
          country: "FRA",
          admin_level: "ADM1",
          values: [{ name: "Ile-de-France", value: 1 }],
        },
      }),
    ).toThrow(
      /not installed for FRA[\s\S]*python scripts\/fetch-overseas-data\.py --country FRA --levels ADM1/,
    );
  });

  it("reports a manifest-declared but missing file as an integrity error", () => {
    const relative = getManifest().country_packs.JPN.ADM1.file;
    const filename = path.resolve(__dirname, "../src/data/overseas", relative);
    const backup = `${filename}.test-backup`;
    fs.renameSync(filename, backup);
    try {
      expect(() => getBoundaryFeatures("JPN", "ADM1")).toThrow(
        /integrity error: manifest declares .* but the file is missing/,
      );
    } finally {
      fs.renameSync(backup, filename);
    }
  });

  it("renders coordinate pins with dataset attribution and finite SVG", () => {
    const result = renderOverseasMap({
      type: "pin",
      region: "overseas",
      data: [{ name: "Tokyo Tower", longitude: 139.7454, latitude: 35.6586 }],
    });
    const svg = svgOf(result);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).not.toMatch(/NaN|Infinity/);
    expect(result._meta.attribution.join(" ")).toContain("Natural Earth");
    expect(result._meta.spec).toMatchObject({
      region: "overseas",
      type: "overseas-pin-map",
    });
  });

  it("keeps international-date-line routes from drawing a world-spanning segment", () => {
    const result = renderOverseasMap({
      type: "path",
      region: "overseas",
      data: [
        [
          { longitude: 179, latitude: 10 },
          { longitude: -179, latitude: 11 },
          { longitude: -178, latitude: 12 },
        ],
      ],
    });
    const svg = svgOf(result);
    expect((svg.match(/stroke="#1565c0"/g) ?? []).length).toBe(1);
    const routePath =
      svg.match(/<path d="([^"]+)"[^>]*stroke="#1565c0"/)?.[1] ?? "";
    expect(routePath.match(/L/g)?.length).toBe(1);
    expect(svg).not.toMatch(/NaN|Infinity/);
  });

  it("renders numeric and categorical ADM1 values by exact code or name", () => {
    const numeric = renderOverseasMap({
      type: "district",
      region: "overseas",
      data: {
        country: "JPN",
        admin_level: "ADM1",
        values: [
          { code: "JP-13", value: 100 },
          { name: "Osaka Prefecture", value: 50 },
        ],
      },
    });
    expect(
      numeric._meta.datasets.some((dataset) =>
        dataset.dataset.includes("geoBoundaries"),
      ),
    ).toBe(true);
    expect(svgOf(numeric)).not.toMatch(/NaN|Infinity/);

    const categorical = renderOverseasMap({
      type: "district",
      region: "overseas",
      data: {
        country: "JPN",
        admin_level: "ADM1",
        values: [{ name: "Tokyo", value: "capital" }],
      },
    });
    expect(categorical._meta.attribution.join(" ")).toContain(
      "Open Data Commons Open Database License 1.0",
    );

    const adm2 = renderOverseasMap({
      type: "district",
      region: "overseas",
      data: {
        country: "JPN",
        admin_level: "ADM2",
        values: [
          { code: "01101", value: 8 },
          { name: "伊根町", value: 12 },
        ],
      },
    });
    expect(adm2._meta.spec).toMatchObject({
      data: {
        admin_level: "ADM2",
        values: [
          { code: "01101", name: "札幌市中央区", value: 8 },
          { code: "26463", name: "伊根町", value: 12 },
        ],
      },
    });
    expect(adm2._meta.attribution.join(" ")).toContain(
      "Creative Commons Attribution 4.0 International",
    );
    expect(svgOf(adm2)).toContain(
      "国土交通省「国土数値情報（行政区域データ）」を加工 · CC BY 4.0",
    );
    expect(svgOf(adm2)).toContain(
      'href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html"',
    );
    expect(svgOf(adm2)).not.toContain("OpenStreetMap contributors");
    expect(svgOf(categorical)).toContain("OpenStreetMap contributors");
  });

  it("rejects ambiguous, missing, and invalid overseas inputs", () => {
    expect(() =>
      renderOverseasMap({
        type: "district",
        region: "overseas",
        data: { country: "ZZZ", values: [{ name: "X", value: 1 }] },
      }),
    ).toThrow(OverseasMapInputError);
    expect(() =>
      renderOverseasMap({
        type: "district",
        region: "overseas",
        data: {
          country: "JPN",
          admin_level: "ADM5",
          values: [{ name: "X", value: 1 }],
        },
      }),
    ).toThrow(OverseasMapInputError);
    expect(() =>
      renderOverseasMap({
        type: "pin",
        region: "overseas",
        data: [{ longitude: 181, latitude: 0 }],
      }),
    ).toThrow(OverseasMapInputError);
  });

  it("routes visualize_map overseas without invoking the China remote renderer", async () => {
    const result = await callTool("visualize_map", {
      type: "pin",
      region: "overseas",
      data: [{ longitude: 139.7, latitude: 35.6 }],
    });
    expect(result.content[0].type).toBe("image");
    expect(result._meta.spec).toMatchObject({ region: "overseas" });
  });

  it("returns InvalidParams for non-map region usage", async () => {
    await expect(
      callTool("visualize_data", {
        type: "line",
        region: "overseas",
        data: [],
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.InvalidParams,
    } as Partial<McpError>);
  });
});
