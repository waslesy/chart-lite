export type OverseasMapType = "district" | "pin" | "path";

export type OverseasMapInput = {
  type: OverseasMapType;
  region: "overseas";
  data: unknown;
  title?: string;
  options?: Record<string, unknown>;
};

export type Point = {
  name?: string;
  longitude: number;
  latitude: number;
};

export type GeoGeometry = {
  type: string;
  coordinates: unknown;
};

export type GeoFeature = {
  type: "Feature";
  properties: {
    code?: string;
    id?: string;
    name: string;
    country?: string;
    level?: string;
  };
  geometry: GeoGeometry;
};

export type FeatureCollection = {
  type: "FeatureCollection";
  features: GeoFeature[];
};

export type OverseasDatasetInfo = {
  dataset: string;
  /** Backward-compatible alias for source_url. */
  source: string;
  source_url: string;
  license: string;
  version: string;
  files: string[];
};

export class OverseasMapInputError extends Error {
  constructor(
    public readonly path: string,
    message: string,
  ) {
    super(message);
    this.name = "OverseasMapInputError";
  }
}
