import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  FeatureCollection,
  GeoFeature,
  OverseasDatasetInfo,
} from "./types";
import { OverseasMapInputError } from "./types";

type FileManifest = {
  dataset: string;
  scale: string;
  version: string;
  source_url: string;
  license: string;
  attribution?: string;
  svg_attribution?: { label: string; url: string };
  license_url?: string;
  license_source?: string;
  downloaded_at: string;
  sha256: string;
  byte_size: number;
  source_revision?: string;
  country?: string;
  admin_level?: string;
};

type CountryPackLevel = { file: string };

type Manifest = {
  generatedAt: string;
  files: Record<string, FileManifest>;
  country_packs: Record<string, Record<string, CountryPackLevel>>;
  attribution: string[];
};

const DATA_ROOT = path.resolve(__dirname, "../data/overseas");
const jsonCache = new Map<string, unknown>();

function readRawJson<T>(relativePath: string): T {
  const filename = path.join(DATA_ROOT, relativePath);
  if (!fs.existsSync(filename))
    throw new Error(`Overseas map data file is missing: ${relativePath}`);
  return JSON.parse(fs.readFileSync(filename, "utf8")) as T;
}

function readDatasetJson<T>(relativePath: string): T {
  const manifest = getManifest();
  const metadata = manifest.files[relativePath];
  if (!metadata)
    throw new OverseasMapInputError(
      "data",
      `integrity error: manifest has no file entry for ${relativePath}`,
    );
  const filename = path.join(DATA_ROOT, relativePath);
  if (!fs.existsSync(filename))
    throw new OverseasMapInputError(
      "data",
      `integrity error: manifest declares ${relativePath}, but the file is missing`,
    );
  const stat = fs.statSync(filename);
  if (stat.size !== metadata.byte_size)
    throw new OverseasMapInputError(
      "data",
      `integrity error: ${relativePath} has ${stat.size} bytes; manifest expects ${metadata.byte_size}`,
    );
  const actualHash = crypto
    .createHash("sha256")
    .update(fs.readFileSync(filename))
    .digest("hex");
  if (actualHash !== metadata.sha256)
    throw new OverseasMapInputError(
      "data",
      `integrity error: SHA-256 mismatch for ${relativePath}`,
    );
  const cached = jsonCache.get(relativePath);
  if (cached) return cached as T;
  const parsed = JSON.parse(fs.readFileSync(filename, "utf8")) as T;
  jsonCache.set(relativePath, parsed);
  return parsed;
}

export function getManifest(): Manifest {
  return readRawJson<Manifest>("manifest.json");
}

export function getWorldFeatures(): FeatureCollection {
  return readDatasetJson<FeatureCollection>("world.json");
}

export function getCities(): FeatureCollection {
  return readDatasetJson<FeatureCollection>("cities.json");
}

export function getCountryFeatures(code: string): GeoFeature[] {
  return getWorldFeatures().features.filter(
    (feature) => feature.properties.code?.toUpperCase() === code,
  );
}

export function getInstalledCountryPacks(): string[] {
  return Object.keys(getManifest().country_packs).sort();
}

export function getCountryPack(
  country: string,
): Record<string, CountryPackLevel> | undefined {
  return getManifest().country_packs[country];
}

export function getBoundaryFeatures(
  country: string,
  adminLevel: string,
): FeatureCollection {
  const pack = getCountryPack(country);
  const descriptor = pack?.[adminLevel];
  if (!descriptor)
    throw new OverseasMapInputError(
      "data.admin_level",
      `${adminLevel} data is not installed for ${country}`,
    );
  return readDatasetJson<FeatureCollection>(descriptor.file);
}

export function getDatasetInfo(files: string[]): OverseasDatasetInfo[] {
  const manifest = getManifest();
  const groups = new Map<string, { metadata: FileManifest; files: string[] }>();
  for (const file of files) {
    const metadata = manifest.files[file];
    if (!metadata) continue;
    const key = `${metadata.dataset}|${metadata.version}|${metadata.source_url}`;
    const group = groups.get(key) ?? { metadata, files: [] };
    if (!group.files.includes(file)) group.files.push(file);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ metadata, files: usedFiles }) => ({
    dataset: metadata.dataset,
    source: metadata.source_url,
    source_url: metadata.source_url,
    license: metadata.license,
    version: metadata.version,
    files: usedFiles,
  }));
}

export function getAttribution(files: string[]): string[] {
  const manifest = getManifest();
  const values = files
    .map((file) => manifest.files[file])
    .filter((metadata): metadata is FileManifest => Boolean(metadata))
    .map((metadata) =>
      [
        metadata.dataset,
        metadata.license,
        metadata.license_url || metadata.license_source,
        metadata.attribution,
      ]
        .filter(Boolean)
        .join("; "),
    );
  return [...new Set(values)];
}

export function getSvgAttribution(files: string[]) {
  const manifest = getManifest();
  return files
    .map((file) => manifest.files[file]?.svg_attribution)
    .find((credit) => credit?.url.startsWith("https://"));
}
