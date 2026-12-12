import { Buffer } from "node:buffer";
import {
  getAttribution,
  getBoundaryFeatures,
  getCities,
  getCountryFeatures,
  getCountryPack,
  getDatasetInfo,
  getInstalledCountryPacks,
  getWorldFeatures,
} from "./data";
import type {
  FeatureCollection,
  GeoFeature,
  OverseasMapInput,
  Point,
} from "./types";
import { OverseasMapInputError } from "./types";

type Bounds = {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
  centerLon: number;
};
type RenderPoint = Point & { longitude: number; latitude: number };
type DistrictValue = {
  featureKey: string;
  feature: GeoFeature;
  value: number | string;
};

const ROUTE_COLORS = [
  "#1565c0",
  "#d32f2f",
  "#2e7d32",
  "#7b1fa2",
  "#ef6c00",
  "#00838f",
];
const CATEGORY_COLORS = [
  "#2563eb",
  "#db2777",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#0891b2",
];

function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new OverseasMapInputError(path, "must be an object");
  return value as Record<string, unknown>;
}

function finite(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new OverseasMapInputError(path, "must be a finite number");
  return value;
}

function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "")
    throw new OverseasMapInputError(path, "must be a non-empty string");
  return value.trim();
}

function optionsFor(input: OverseasMapInput): {
  width: number;
  height: number;
  warnings: string[];
} {
  const options = input.options ?? {};
  const warnings: string[] = [];
  for (const key of Object.keys(options)) {
    if (!["width", "height", "background_color"].includes(key))
      warnings.push(
        `options.${key} is not supported by overseas maps and was ignored`,
      );
  }
  const dimension = (name: "width" | "height", fallback: number) => {
    const value = options[name] ?? fallback;
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 320 ||
      value > 1600
    )
      throw new OverseasMapInputError(
        `options.${name}`,
        "must be an integer from 320 to 1600",
      );
    return value;
  };
  return {
    width: dimension("width", 900),
    height: dimension("height", 560),
    warnings,
  };
}

function normalizeLongitude(value: number, center: number): number {
  let longitude = value;
  while (longitude - center > 180) longitude -= 360;
  while (longitude - center < -180) longitude += 360;
  return longitude;
}

function circularCenter(longitudes: number[]): number {
  if (longitudes.length === 0) return 0;
  const sorted = [...longitudes]
    .map((longitude) => (longitude + 360) % 360)
    .sort((a, b) => a - b);
  let largestGap = -1;
  let gapIndex = 0;
  for (let index = 0; index < sorted.length; index++) {
    const next =
      index === sorted.length - 1 ? sorted[0] + 360 : sorted[index + 1];
    const gap = next - sorted[index];
    if (gap > largestGap) {
      largestGap = gap;
      gapIndex = index;
    }
  }
  const start = sorted[(gapIndex + 1) % sorted.length];
  const span = 360 - largestGap;
  const center = start + span / 2;
  return center > 180 ? center - 360 : center;
}

function coordinatesFromGeometry(
  geometry: GeoFeature["geometry"],
): RenderPoint[] {
  const points: RenderPoint[] = [];
  const visit = (value: unknown): void => {
    if (!Array.isArray(value)) return;
    if (
      value.length >= 2 &&
      typeof value[0] === "number" &&
      typeof value[1] === "number"
    ) {
      points.push({ longitude: value[0], latitude: value[1] });
      return;
    }
    for (const child of value) visit(child);
  };
  visit(geometry.coordinates);
  return points;
}

function calculateBounds(
  points: RenderPoint[],
  features: GeoFeature[],
): Bounds {
  const geometryPoints = features.flatMap((feature) =>
    coordinatesFromGeometry(feature.geometry),
  );
  const source = points.length > 0 ? points : geometryPoints;
  if (source.length === 0)
    return { minLon: -180, maxLon: 180, minLat: -60, maxLat: 80, centerLon: 0 };
  const centerLon = circularCenter(source.map((point) => point.longitude));
  const longitudes = source.map((point) =>
    normalizeLongitude(point.longitude, centerLon),
  );
  const latitudes = source.map((point) => point.latitude);
  let minLon = Number.POSITIVE_INFINITY;
  let maxLon = Number.NEGATIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  for (const longitude of longitudes) {
    minLon = Math.min(minLon, longitude);
    maxLon = Math.max(maxLon, longitude);
  }
  for (const latitude of latitudes) {
    minLat = Math.min(minLat, latitude);
    maxLat = Math.max(maxLat, latitude);
  }
  const lonSpan = Math.max(0.5, maxLon - minLon);
  const latSpan = Math.max(0.5, maxLat - minLat);
  const lonPadding = Math.max(1, lonSpan * 0.12);
  const latPadding = Math.max(1, latSpan * 0.12);
  minLon -= lonPadding;
  maxLon += lonPadding;
  minLat = Math.max(-90, minLat - latPadding);
  maxLat = Math.min(90, maxLat + latPadding);
  return { minLon, maxLon, minLat, maxLat, centerLon };
}

function geometryPaths(feature: GeoFeature, centerLon: number): number[][][] {
  const paths: number[][][] = [];
  const addRing = (ring: unknown) => {
    if (!Array.isArray(ring)) return;
    const path: number[][] = [];
    let previous: number | undefined;
    for (const point of ring) {
      if (
        !Array.isArray(point) ||
        typeof point[0] !== "number" ||
        typeof point[1] !== "number"
      )
        continue;
      const longitude = normalizeLongitude(point[0], centerLon);
      if (previous !== undefined && Math.abs(longitude - previous) > 180) {
        if (path.length > 1) paths.push(path.splice(0));
      }
      path.push([longitude, point[1]]);
      previous = longitude;
    }
    if (path.length > 1) paths.push(path);
  };
  const coordinates = feature.geometry.coordinates;
  if (feature.geometry.type === "Polygon") {
    for (const ring of coordinates as unknown[]) addRing(ring);
  } else if (feature.geometry.type === "MultiPolygon") {
    for (const polygon of coordinates as unknown[]) {
      for (const ring of polygon as unknown[]) addRing(ring);
    }
  }
  return paths;
}

function featureKey(feature: GeoFeature): string {
  return (
    feature.properties.id ||
    feature.properties.code ||
    feature.properties.name
  ).toUpperCase();
}

function normalizedName(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase("en-US");
}

function ensureCountry(countryValue: unknown): string {
  const country = text(countryValue, "data.country").toUpperCase();
  if (!/^[A-Z]{3}$/.test(country))
    throw new OverseasMapInputError(
      "data.country",
      "must be an ISO 3166-1 alpha-3 code",
    );
  if (getCountryFeatures(country).length === 0)
    throw new OverseasMapInputError(
      "data.country",
      `unknown ISO 3166-1 alpha-3 country code '${country}'`,
    );
  return country;
}

function parsePoint(value: unknown, path: string): RenderPoint {
  const item = object(value, path);
  const longitude = finite(item.longitude, `${path}.longitude`);
  const latitude = finite(item.latitude, `${path}.latitude`);
  if (longitude < -180 || longitude > 180)
    throw new OverseasMapInputError(
      `${path}.longitude`,
      "must be between -180 and 180",
    );
  if (latitude < -90 || latitude > 90)
    throw new OverseasMapInputError(
      `${path}.latitude`,
      "must be between -90 and 90",
    );
  return {
    ...(item.name === undefined
      ? {}
      : { name: text(item.name, `${path}.name`) }),
    longitude,
    latitude,
  };
}

function parseDistrict(input: OverseasMapInput): {
  features: GeoFeature[];
  values: DistrictValue[];
  country: string;
  adminLevel: string;
  warnings: string[];
  datasetFiles: string[];
} {
  const data = object(input.data, "data");
  const country = ensureCountry(data.country);
  const adminLevel =
    data.admin_level === undefined
      ? "ADM1"
      : text(data.admin_level, "data.admin_level").toUpperCase();
  if (!/^ADM[012]$/.test(adminLevel))
    throw new OverseasMapInputError(
      "data.admin_level",
      "must be ADM0, ADM1, or ADM2",
    );
  let features: GeoFeature[];
  const datasetFiles: string[] = [];
  if (adminLevel === "ADM0") {
    features = getCountryFeatures(country);
    datasetFiles.push("world.json");
  } else {
    const pack = getCountryPack(country);
    if (!pack) {
      const installed = getInstalledCountryPacks();
      throw new OverseasMapInputError(
        "data.admin_level",
        `Overseas district ${adminLevel} data is not installed for ${country}. Installed country packs: ${installed.join(", ") || "none"}. Add the country pack with: python scripts/fetch-overseas-data.py --country ${country} --levels ${adminLevel}`,
      );
    }
    const descriptor = pack[adminLevel];
    if (!descriptor) {
      const installedLevels = Object.keys(pack).sort().join(", ") || "none";
      throw new OverseasMapInputError(
        "data.admin_level",
        `${adminLevel} is not installed for ${country}. Installed levels: ${installedLevels}. Add it with: python scripts/fetch-overseas-data.py --country ${country} --levels ${adminLevel}`,
      );
    }
    features = getBoundaryFeatures(country, adminLevel).features;
    datasetFiles.push("world.json", descriptor.file);
  }
  if (features.length === 0)
    throw new OverseasMapInputError(
      "data",
      `no bundled boundaries are available for ${country} ${adminLevel}`,
    );
  if (!Array.isArray(data.values) || data.values.length === 0)
    throw new OverseasMapInputError(
      "data.values",
      "must contain at least one region value",
    );
  const allNumeric = data.values.every(
    (value) => typeof object(value, "data.values item").value === "number",
  );
  const allText = data.values.every(
    (value) => typeof object(value, "data.values item").value === "string",
  );
  if (!allNumeric && !allText)
    throw new OverseasMapInputError(
      "data.values",
      "value must be consistently numeric or string across all regions",
    );
  const values: DistrictValue[] = [];
  const used = new Set<string>();
  data.values.forEach((rawValue, index) => {
    const item = object(rawValue, `data.values[${index}]`);
    if (
      item.value === undefined ||
      (typeof item.value === "string" && item.value.trim() === "")
    )
      throw new OverseasMapInputError(
        `data.values[${index}].value`,
        "is required and cannot be empty",
      );
    const code =
      item.code === undefined
        ? undefined
        : text(item.code, `data.values[${index}].code`).toUpperCase();
    const name =
      item.name === undefined
        ? undefined
        : text(item.name, `data.values[${index}].name`);
    if (!code && !name)
      throw new OverseasMapInputError(
        `data.values[${index}]`,
        "requires code or name",
      );
    const candidates = features.filter((feature) => {
      const codeMatch =
        code &&
        [feature.properties.code, feature.properties.id].some(
          (candidate) => candidate?.toUpperCase() === code,
        );
      const nameMatch =
        name &&
        normalizedName(feature.properties.name) === normalizedName(name);
      return Boolean(codeMatch || nameMatch);
    });
    if (candidates.length === 0)
      throw new OverseasMapInputError(
        `data.values[${index}]`,
        `could not match '${code || name}' in ${country} ${adminLevel}`,
      );
    if (candidates.length > 1)
      throw new OverseasMapInputError(
        `data.values[${index}]`,
        "matches multiple regions; provide a stable code",
      );
    const feature = candidates[0];
    const key = featureKey(feature);
    if (used.has(key))
      throw new OverseasMapInputError(
        `data.values[${index}]`,
        "duplicates an existing region value",
      );
    used.add(key);
    const value =
      typeof item.value === "number"
        ? finite(item.value, `data.values[${index}].value`)
        : (item.value as string);
    values.push({
      featureKey: key,
      feature,
      value,
    });
  });
  const warnings =
    features.length === values.length
      ? []
      : [
          `${features.length - values.length} ${adminLevel} regions have no supplied value`,
        ];
  return { features, values, country, adminLevel, warnings, datasetFiles };
}

function parsePoints(input: OverseasMapInput): {
  routes: RenderPoint[][];
  warnings: string[];
} {
  if (!Array.isArray(input.data))
    throw new OverseasMapInputError(
      "data",
      "must be an array of coordinate objects",
    );
  if (input.type === "pin") {
    return {
      routes: [
        input.data.map((value, index) => parsePoint(value, `data[${index}]`)),
      ],
      warnings: [],
    };
  }
  const routes: RenderPoint[][] = input.data.map((route, routeIndex) => {
    if (!Array.isArray(route))
      throw new OverseasMapInputError(
        `data[${routeIndex}]`,
        "must be an ordered coordinate array",
      );
    return route.map((value, index) =>
      parsePoint(value, `data[${routeIndex}][${index}]`),
    );
  });
  return { routes, warnings: [] };
}

function svgEscape(value: string): string {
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

function buildRenderer(bounds: Bounds, width: number, height: number) {
  const margin = { left: 34, right: 26, top: 42, bottom: 34 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const latitudeCenter = (bounds.minLat + bounds.maxLat) / 2;
  const longitudeScale = Math.max(
    0.1,
    Math.cos((latitudeCenter * Math.PI) / 180),
  );
  const rawWidth = Math.max(
    0.01,
    (bounds.maxLon - bounds.minLon) * longitudeScale,
  );
  const rawHeight = Math.max(0.01, bounds.maxLat - bounds.minLat);
  const scale = Math.min(plotWidth / rawWidth, plotHeight / rawHeight);
  const offsetX = margin.left + (plotWidth - rawWidth * scale) / 2;
  const offsetY = margin.top + (plotHeight - rawHeight * scale) / 2;
  const project = (longitude: number, latitude: number): [number, number] => [
    offsetX +
      (normalizeLongitude(longitude, bounds.centerLon) - bounds.minLon) *
        longitudeScale *
        scale,
    offsetY + (bounds.maxLat - latitude) * scale,
  ];
  return { margin, plotWidth, plotHeight, project };
}

function pathData(
  path: number[][],
  project: (longitude: number, latitude: number) => [number, number],
): string {
  return path
    .map((point, index) => {
      const [x, y] = project(point[0], point[1]);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

function featureSvg(
  features: GeoFeature[],
  centerLon: number,
  project: (longitude: number, latitude: number) => [number, number],
  fill: (feature: GeoFeature) => string,
): string {
  return features
    .flatMap((feature) =>
      geometryPaths(feature, centerLon).map(
        (path) =>
          `<path d="${pathData(path, project)}" fill="${fill(feature)}"/>`,
      ),
    )
    .join("");
}

function coordinateLine(
  points: RenderPoint[],
  centerLon: number,
  project: (longitude: number, latitude: number) => [number, number],
): string[] {
  const segments: RenderPoint[][] = [];
  let current: RenderPoint[] = [];
  let previous: number | undefined;
  let previousRaw: number | undefined;
  for (const point of points) {
    const longitude = normalizeLongitude(point.longitude, centerLon);
    if (
      previous !== undefined &&
      previousRaw !== undefined &&
      Math.abs(point.longitude - previousRaw) > 180
    ) {
      if (current.length > 1) segments.push(current);
      current = [];
    }
    current.push({ ...point, longitude });
    previous = longitude;
    previousRaw = point.longitude;
  }
  if (current.length > 1) segments.push(current);
  return segments.map(
    (segment) =>
      `<path d="${segment
        .map((point, index) => {
          const [x, y] = project(point.longitude, point.latitude);
          return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(" ")}" fill="none"/>`,
  );
}

function renderSvg(
  input: OverseasMapInput,
  features: GeoFeature[],
  points: RenderPoint[],
  routes: RenderPoint[][],
  districtValues: DistrictValue[],
  districtNumeric: boolean,
  width: number,
  height: number,
  title: string,
  warnings: string[],
  baseFeaturesOverride?: GeoFeature[],
): string {
  const baseFeatures =
    baseFeaturesOverride ??
    (features.length > 0 ? features : getWorldFeatures().features);
  const bounds = calculateBounds(points, [...baseFeatures, ...features]);
  const renderer = buildRenderer(bounds, width, height);
  const valueByKey = new Map(
    districtValues.map((value) => [value.featureKey, value.value]),
  );
  const categories = [
    ...new Set(
      districtValues
        .filter((value) => typeof value.value === "string")
        .map((value) => String(value.value)),
    ),
  ];
  const values = districtValues
    .filter((value) => typeof value.value === "number")
    .map((value) => value.value as number);
  const min = values.length > 0 ? Math.min(...values) : 0;
  const max = values.length > 0 ? Math.max(...values) : 1;
  const districtFill = (feature: GeoFeature) => {
    const value = valueByKey.get(featureKey(feature));
    if (value === undefined) return "#e5e7eb";
    if (districtNumeric) {
      const ratio =
        max === min ? 0.65 : ((value as number) - min) / (max - min);
      return `rgb(${Math.round(219 - ratio * 185)},${Math.round(234 - ratio * 178)},${Math.round(254 - ratio * 126)})`;
    }
    return CATEGORY_COLORS[
      Math.max(0, categories.indexOf(String(value))) % CATEGORY_COLORS.length
    ];
  };
  const base = featureSvg(
    baseFeatures,
    bounds.centerLon,
    renderer.project,
    () => "#f3f4f6",
  );
  const district = featureSvg(
    features,
    bounds.centerLon,
    renderer.project,
    districtFill,
  );
  const routeSvg = routes
    .flatMap((route, index) =>
      coordinateLine(route, bounds.centerLon, renderer.project).map((path) =>
        path.replace(
          'fill="none"',
          `stroke=\"${ROUTE_COLORS[index % ROUTE_COLORS.length]}\" stroke-width=\"2.5\" fill=\"none\"`,
        ),
      ),
    )
    .join("");
  const markers = points
    .map((point, index) => {
      const [x, y] = renderer.project(point.longitude, point.latitude);
      const label = point.name
        ? `<text x="${(x + 7).toFixed(2)}" y="${(y - 7).toFixed(2)}" class="label">${svgEscape(point.name)}</text>`
        : "";
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="4" fill="${ROUTE_COLORS[index % ROUTE_COLORS.length]}"/>${label}`;
    })
    .join("");
  const cityLabels =
    points.length === 0
      ? getCities()
          .features.filter(
            (city) =>
              city.properties.country &&
              baseFeatures.some(
                (feature) =>
                  feature.properties.code === city.properties.country,
              ),
          )
          .slice(0, 12)
          .map((city) => {
            const point = coordinatesFromGeometry(city.geometry)[0];
            if (!point) return "";
            const [x, y] = renderer.project(point.longitude, point.latitude);
            return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" class="city">${svgEscape(city.properties.name)}</text>`;
          })
          .join("")
      : "";
  const legendValues =
    districtValues.length > 0
      ? districtNumeric
        ? `<text x="${width - 180}" y="${height - 20}" class="legend">${min} - ${max}</text>`
        : categories
            .map(
              (category, index) =>
                `<g transform="translate(${width - 180},${height - 28 - index * 18})"><rect width="10" height="10" fill="${CATEGORY_COLORS[index % CATEGORY_COLORS.length]}"/><text x="16" y="10" class="legend">${svgEscape(category)}</text></g>`,
            )
            .join("")
      : routes.length > 1
        ? routes
            .map(
              (_, index) =>
                `<g transform="translate(${width - 180},${height - 28 - index * 18})"><line x2="16" stroke="${ROUTE_COLORS[index % ROUTE_COLORS.length]}" stroke-width="3"/><text x="22" y="4" class="legend">Route ${index + 1}</text></g>`,
            )
            .join("")
        : "";
  const warningText =
    warnings.length > 0
      ? `<text x="${renderer.margin.left}" y="${renderer.margin.top - 10}" class="warning">${svgEscape(warnings[0])}</text>`
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><style>.label{font:12px system-ui,sans-serif;fill:#172b4d}.city{font:10px system-ui,sans-serif;fill:#6b7280}.legend{font:11px system-ui,sans-serif;fill:#374151}.warning{font:11px system-ui,sans-serif;fill:#92400e}.base{stroke:#9ca3af;stroke-width:.5}.district{stroke:#6b7280;stroke-width:.6}</style><rect width="100%" height="100%" fill="${input.options?.background_color && typeof input.options.background_color === "string" ? svgEscape(input.options.background_color) : "white"}"/><text x="${width / 2}" y="24" text-anchor="middle" class="label">${svgEscape(title)}</text><g class="base" opacity="0.9">${base}</g><g class="district">${district}</g><g>${routeSvg}${markers}</g>${cityLabels}${legendValues}${warningText}</svg>`;
}

export function renderOverseasMap(input: OverseasMapInput) {
  const { width, height, warnings: optionWarnings } = optionsFor(input);
  const title =
    input.title ??
    (input.type === "district"
      ? "Overseas regional map"
      : input.type === "pin"
        ? "Overseas locations"
        : "Overseas routes");
  let features: GeoFeature[] = [];
  let points: RenderPoint[] = [];
  let routes: RenderPoint[][] = [];
  let districtValues: DistrictValue[] = [];
  let districtNumeric = false;
  let warnings = [...optionWarnings];
  let datasetFiles: string[] = [];
  let baseFeaturesOverride: GeoFeature[] | undefined;
  let normalizedData: unknown = input.data;
  if (input.type === "district") {
    const parsed = parseDistrict(input);
    features = parsed.features;
    districtValues = parsed.values;
    districtNumeric = districtValues.every(
      (value) => typeof value.value === "number",
    );
    warnings = warnings.concat(parsed.warnings);
    datasetFiles = parsed.datasetFiles;
    baseFeaturesOverride = getCountryFeatures(parsed.country);
    normalizedData = {
      country: parsed.country,
      admin_level: parsed.adminLevel,
      values: districtValues.map((value) => ({
        code: value.feature.properties.code || value.feature.properties.id,
        name: value.feature.properties.name,
        value: value.value,
      })),
    };
  } else {
    const parsed = parsePoints(input);
    routes = parsed.routes;
    points = routes.flat();
    features = getWorldFeatures().features;
    datasetFiles = ["world.json", "cities.json"];
    normalizedData = routes.map((route) =>
      route.map((point) => ({
        ...(point.name ? { name: point.name } : {}),
        longitude: point.longitude,
        latitude: point.latitude,
      })),
    );
  }
  const renderedSvg = renderSvg(
    input,
    features,
    points,
    routes,
    districtValues,
    districtNumeric,
    width,
    height,
    title,
    warnings,
    baseFeaturesOverride,
  );
  const attribution = getAttribution(datasetFiles);
  const hasOsm = attribution.some((credit) => credit.includes("OpenStreetMap"));
  const hasMlit = attribution.some((credit) => credit.includes("Japan MLIT N03"));
  const svg = hasMlit
    ? renderedSvg.replace(
        "</svg>",
        `<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2021.html"><text x="8" y="${height - 5}" font-size="10" fill="#374151">Japan MLIT N03 (2021) · processed by chart-lite</text></a></svg>`,
      )
    : hasOsm
      ? renderedSvg.replace(
          "</svg>",
          `<text x="8" y="${height - 5}" font-size="10" fill="#374151">${svgEscape("© OpenStreetMap contributors · geoBoundaries · openstreetmap.org/copyright")}</text></svg>`,
        )
      : renderedSvg;
  if (!svg.startsWith("<svg") || /NaN|Infinity/.test(svg))
    throw new Error("overseas renderer produced invalid SVG");
  return {
    content: [
      {
        type: "image" as const,
        data: Buffer.from(svg).toString("base64"),
        mimeType: "image/svg+xml",
      },
    ],
    _meta: {
      spec: {
        type: `overseas-${input.type}-map`,
        region: "overseas",
        data: normalizedData,
        ...(input.title ? { title: input.title } : {}),
      },
      datasets: getDatasetInfo(datasetFiles),
      attribution,
      ...(warnings.length > 0 ? { warnings } : {}),
    },
  };
}
