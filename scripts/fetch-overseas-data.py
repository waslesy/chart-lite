"""Fetch and compact the pinned offline datasets used by overseas maps.

The runtime never calls these URLs. Downloads are staged and verified before
the manifest is replaced, so a failed update leaves the previous installation
usable. No account, API key, or runtime network access is required.
"""

from __future__ import annotations

import argparse
import re
import hashlib
import json
import math
import os
import shutil
import tempfile
import urllib.request
from datetime import date
from pathlib import Path
from typing import Any

NATURAL_EARTH_REPOSITORY_VERSION = "5.1.2"
NATURAL_EARTH_ADMIN0_VERSION = "5.1.1"
NATURAL_EARTH_CITIES_VERSION = "5.1.2"
NATURAL_EARTH_BASE = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    f"v{NATURAL_EARTH_REPOSITORY_VERSION}/geojson"
)
GEOBOUNDARIES_COMMIT = "9469f09"
GEOBOUNDARIES_BUILD = "2023-12-12"
GEOBOUNDARIES_BASE = (
    "https://github.com/wmgeolab/geoBoundaries/raw/"
    f"{GEOBOUNDARIES_COMMIT}/releaseData/gbOpen"
)


JAPAN_REVISION = "b403e71eb97f1fdf32f63d16bd485129f703855e"
JAPAN_BASE = (
    "https://raw.githubusercontent.com/smartnews-smri/japan-topography/"
    f"{JAPAN_REVISION}/data/municipality/geojson/s0010"
)
JAPAN_SOURCE = "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2021.html"
JAPAN_TERMS = "https://nlftp.mlit.go.jp/ksj/other/agreement_01.html"
JAPAN_FILES = {
    "ADM1": ("prefectures.json", "d2c96165429fed6a819c389e3c2b4f8a479f2dd0", 47),
    "ADM2": ("N03-21_210101_designated_city.json", "fae9b58983dcd926c087b717c49a943b04bbe0a6", 1747),
}
JAPAN_NAMES = "北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県".split()
JAPAN_ENGLISH_NAMES = "Hokkaido|Aomori|Iwate|Miyagi|Akita|Yamagata|Fukushima|Ibaraki|Tochigi|Gunma|Saitama|Chiba|Tokyo|Kanagawa|Niigata|Toyama|Ishikawa Prefecture|Fukui Prefecture|Yamanashi|Nagano|Gifu Prefecture|Shizuoka|Aichi Prefecture|Mie Prefecture|Shiga|Kyoto Prefecture|Osaka Prefecture|Hyogo Prefecture|Nara Prefecture|Wakayama Prefecture|Tottori Prefecture|Shimane|Okayama Prefecture|Hiroshima|Yamaguchi|Tokushima Prefecture|Kagawa Prefecture|Ehime Prefecture|Kochi Prefecture|Fukuoka Prefecture|Saga Prefecture|Nagasaki Prefecture|Kumamoto|Oita|Miyazaki Prefecture|Kagoshima Prefecture|Okinawa Prefecture".split("|")


def japan_boundaries(level: str) -> tuple[dict[str, Any], dict[str, str]]:
    filename, blob_sha, count = JAPAN_FILES[level]
    url = f"{JAPAN_BASE}/{filename}"
    with urllib.request.urlopen(url, timeout=180) as response:
        payload = response.read()
    actual = hashlib.sha1(f"blob {len(payload)}\0".encode() + payload).hexdigest()
    if actual != blob_sha:
        raise ValueError(f"Japan {level}: pinned source blob mismatch")

    def ring(points: list[list[float]]) -> list[list[float]]:
        stride = max(1, math.ceil((len(points) - 1) / 119))
        selected = []
        for point in points[:-1:stride]:
            rounded = [math.floor(v * 100000 + 0.5) / 100000 for v in point[:2]]
            if not selected or rounded != selected[-1]:
                selected.append(rounded)
        if len({tuple(point) for point in selected}) < 3:
            selected = [point[:2] for point in points[:-1]]
        if len(selected) < 3:
            raise ValueError("Invalid Japan boundary ring")
        return selected + [selected[0]]

    def geometry(value: dict[str, Any]) -> dict[str, Any]:
        kind = value["type"]
        if kind == "Polygon":
            coordinates = [ring(part) for part in value["coordinates"]]
        elif kind == "MultiPolygon":
            coordinates = [[ring(part) for part in polygon] for polygon in value["coordinates"]]
        else:
            raise ValueError(f"Invalid Japan boundary geometry: {kind}")
        return {"type": kind, "coordinates": coordinates}

    features = []
    for feature in json.loads(payload)["features"]:
        props = feature["properties"]
        index = JAPAN_NAMES.index(props["N03_001"])
        if level == "ADM1":
            code = f"JP-{index + 1:02d}"
            name = JAPAN_ENGLISH_NAMES[index]
        else:
            code = props.get("N03_007")
            if not code:
                continue
            name = props.get("N03_004") or props.get("N03_003")
        if not name:
            raise ValueError(f"Missing Japan boundary name: {code}")
        features.append({
            "type": "Feature",
            "properties": {"code": code, "id": code, "name": name, "country": "JPN", "level": level},
            "geometry": geometry(feature["geometry"]),
        })
    features.sort(key=lambda feature: feature["properties"]["code"])
    if len(features) != count or len({f["properties"]["code"] for f in features}) != count:
        raise ValueError(f"Unexpected Japan {level} coverage")
    return {"type": "FeatureCollection", "features": features}, {
        "source_url": url, "license": "CC BY 4.0",
        "source_revision": JAPAN_REVISION, "source_blob_sha": blob_sha,
        "boundary_source": "Japan Ministry of Land, Infrastructure, Transport and Tourism (MLIT) N03",
        "license_source": JAPAN_TERMS, "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "attribution": f"Japan MLIT N03 (2021); simplified by SmartNews Media Research Institute and chart-lite; {JAPAN_SOURCE}",
        "source_page": JAPAN_SOURCE,
    }


def fetch_json(url: str) -> dict[str, Any]:
    request = urllib.request.Request(
        url, headers={"User-Agent": "chart-lite-data-fetcher"}
    )
    with urllib.request.urlopen(request, timeout=180) as response:
        return json.load(response)


def boundary_metadata(country: str, level: str) -> dict[str, str]:
    url = f"{GEOBOUNDARIES_BASE}/{country}/{level}/geoBoundaries-{country}-{level}-metaData.json"
    metadata = fetch_json(url)
    license_name = str(metadata.get("boundaryLicense") or "").strip()
    source = str(metadata.get("boundarySource") or "").strip()
    license_source = str(metadata.get("licenseSource") or "").strip()
    if not license_name or not source or not license_source:
        raise ValueError(f"{country} {level}: missing source license metadata")
    license_source = re.sub(r"^https//", "https://", license_source)
    attribution = f"{source}; geoBoundaries (William & Mary geoLab; Runfola et al., 2020); geometry simplified by chart-lite"
    if "openstreetmap" in source.lower():
        attribution = "© OpenStreetMap contributors; " + attribution
    return {
        "license": license_name,
        "boundary_source": source,
        "license_source": license_source,
        "metadata_url": url,
        "boundary_id": str(metadata.get("boundaryID") or ""),
        "attribution": attribution,
    }


def compact_geometry(geometry: dict[str, Any], max_points: int = 320) -> dict[str, Any]:
    def ring(points: list[list[float]]) -> list[list[float]]:
        if len(points) <= max_points:
            return points
        stride = max(1, math.ceil((len(points) - 1) / (max_points - 1)))
        result = points[::stride]
        if result[-1] != points[-1]:
            result.append(points[-1])
        return result

    def coordinates(value: Any, depth: int) -> Any:
        if depth == 1:
            return ring(value)
        return [coordinates(item, depth - 1) for item in value]

    geometry_type = geometry.get("type")
    depth = {"Polygon": 2, "MultiPolygon": 3}.get(geometry_type)
    if depth is None:
        return geometry
    return {"type": geometry_type, "coordinates": coordinates(geometry["coordinates"], depth)}


def compact_world(source: dict[str, Any]) -> dict[str, Any]:
    features = []
    for feature in source.get("features", []):
        props = feature.get("properties", {})
        iso = props.get("ADM0_A3") or props.get("SOV_A3") or props.get("GU_A3")
        name = props.get("NAME_LONG") or props.get("ADMIN") or props.get("NAME")
        if not iso or iso == "-99" or not name:
            continue
        features.append(
            {
                "type": "Feature",
                "properties": {"code": iso.upper(), "name": name},
                "geometry": compact_geometry(feature["geometry"], 480),
            }
        )
    return {"type": "FeatureCollection", "features": features}


def compact_cities(source: dict[str, Any]) -> dict[str, Any]:
    features = []
    for feature in source.get("features", []):
        props = feature.get("properties", {})
        if not props.get("name") or not props.get("adm0_a3"):
            continue
        features.append(
            {
                "type": "Feature",
                "properties": {"name": props["name"], "country": props["adm0_a3"].upper()},
                "geometry": feature["geometry"],
            }
        )
    return {"type": "FeatureCollection", "features": features}


def compact_boundaries(source: dict[str, Any], country: str, level: str) -> dict[str, Any]:
    features = []
    for feature in source.get("features", []):
        props = feature.get("properties", {})
        name = props.get("shapeName")
        if not name:
            continue
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "code": props.get("shapeISO") or "",
                    "id": props.get("shapeID") or "",
                    "name": name,
                    "country": country,
                    "level": level,
                },
                "geometry": compact_geometry(feature["geometry"], 240),
            }
        )
    return {"type": "FeatureCollection", "features": features}


def write_json(path: Path, value: Any) -> tuple[str, int]:
    payload = json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n"
    encoded = payload.encode("utf-8")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(encoded)
    return hashlib.sha256(encoded).hexdigest(), len(encoded)


def file_metadata(
    root: Path,
    relative: str,
    dataset: str,
    scale: str,
    version: str,
    source_url: str,
    license_name: str,
    downloaded_at: str,
    **extra: str,
) -> dict[str, Any]:
    content = (root / relative).read_bytes()
    return {
        "dataset": dataset,
        "scale": scale,
        "version": version,
        "source_url": source_url,
        "license": license_name,
        "downloaded_at": downloaded_at,
        "sha256": hashlib.sha256(content).hexdigest(),
        "byte_size": len(content),
        **extra,
    }


def load_existing(output: Path) -> dict[str, Any]:
    manifest_path = output / "manifest.json"
    if not manifest_path.exists():
        return {}
    try:
        return json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def existing_packs(manifest: dict[str, Any], output: Path) -> dict[str, dict[str, dict[str, str]]]:
    packs = manifest.get("country_packs")
    if isinstance(packs, dict):
        return {str(country): dict(levels) for country, levels in packs.items()}
    legacy = manifest.get("bundledBoundaries", {})
    result: dict[str, dict[str, dict[str, str]]] = {}
    if isinstance(legacy, dict):
        for country, levels in legacy.items():
            if not isinstance(levels, list):
                continue
            result[country] = {
                level: {"file": f"boundaries/{country}-{level}.json"}
                for level in levels
                if (output / f"boundaries/{country}-{level}.json").exists()
            }
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("src/data/overseas"))
    parser.add_argument("--country", action="append", help="ISO alpha-3 country; repeat to add packages")
    parser.add_argument("--countries", nargs="+", help="Backward-compatible alias for --country")
    parser.add_argument("--levels", nargs="+", default=["ADM1", "ADM2"])
    args = parser.parse_args()
    output = args.output.resolve()
    existing = load_existing(output)
    old_files = existing.get("files", {})
    packs = existing_packs(existing, output)
    requested = args.country or args.countries
    if requested is None:
        requested = sorted(packs)
    if not requested:
        raise SystemExit("provide --country FRA (or --countries FRA) and --levels ADM1")
    countries = list(dict.fromkeys(country.upper() for country in requested))
    levels = [level.upper() for level in args.levels]
    if any(len(country) != 3 or not country.isalpha() for country in countries):
        raise SystemExit("countries must be ISO 3166-1 alpha-3 codes")
    if any(level not in {"ADM1", "ADM2"} for level in levels):
        raise SystemExit("levels must be ADM1 or ADM2; ADM0 uses Natural Earth")

    downloaded_at = date.today().isoformat()
    staging = Path(tempfile.mkdtemp(prefix=f".{output.name}.staging-", dir=output.parent))
    try:
        if output.exists():
            shutil.copytree(output, staging, dirs_exist_ok=True)
        files: dict[str, dict[str, Any]] = {}
        world_url = f"{NATURAL_EARTH_BASE}/ne_110m_admin_0_countries.geojson"
        cities_url = f"{NATURAL_EARTH_BASE}/ne_110m_populated_places_simple.geojson"
        world = compact_world(fetch_json(world_url))
        cities = compact_cities(fetch_json(cities_url))
        write_json(staging / "world.json", world)
        write_json(staging / "cities.json", cities)
        files["world.json"] = file_metadata(
            staging, "world.json", "Natural Earth 110m Admin 0 - Countries", "110m",
            NATURAL_EARTH_ADMIN0_VERSION, world_url, "Public Domain", downloaded_at,
            source_revision=f"v{NATURAL_EARTH_REPOSITORY_VERSION}",
        )
        files["cities.json"] = file_metadata(
            staging, "cities.json", "Natural Earth 110m Populated Places", "110m",
            NATURAL_EARTH_CITIES_VERSION, cities_url, "Public Domain", downloaded_at,
            source_revision=f"v{NATURAL_EARTH_REPOSITORY_VERSION}",
        )

        # Reconcile old package entries and retain only files that are present.
        for country in list(packs):
            packs[country] = {
                level: descriptor
                for level, descriptor in packs[country].items()
                if isinstance(descriptor, dict)
                and isinstance(descriptor.get("file"), str)
                and (staging / descriptor["file"]).exists()
            }
            if not packs[country]:
                del packs[country]
        for country in countries:
            packs.setdefault(country, {})
            for level in levels:
                if country == "JPN":
                    boundaries, metadata = japan_boundaries(level)
                    source_url = metadata.pop("source_url")
                    dataset = f"Japan MLIT N03 {level}"
                    version = "2021-01-01; SmartNews 1% simplified"
                else:
                    source_url = f"{GEOBOUNDARIES_BASE}/{country}/{level}/geoBoundaries-{country}-{level}_simplified.geojson"
                    metadata = boundary_metadata(country, level)
                    boundaries = compact_boundaries(fetch_json(source_url), country, level)
                    dataset = f"geoBoundaries gbOpen {level}"
                    version = f"{GEOBOUNDARIES_BUILD} snapshot {GEOBOUNDARIES_COMMIT}"
                relative = f"boundaries/{country}-{level}.json"
                write_json(staging / relative, boundaries)
                packs[country][level] = {"file": relative}
                files[relative] = file_metadata(
                    staging, relative, dataset, level, version,
                    source_url, metadata.pop("license"), downloaded_at,
                    country=country, admin_level=level, **metadata,
                )

        # Existing boundary files are carried forward with independently recorded metadata.
        for country, country_levels in packs.items():
            for level, descriptor in country_levels.items():
                relative = descriptor["file"]
                if relative in files:
                    continue
                old_metadata = old_files.get(relative, {}) if isinstance(old_files, dict) else {}
                if not old_metadata or not old_metadata.get("boundary_source"):
                    raise ValueError(f"{relative}: refresh this pack to record its source license")
                files[relative] = dict(old_metadata)
                payload = (staging / relative).read_bytes()
                if (hashlib.sha256(payload).hexdigest() != old_metadata.get("sha256")
                        or len(payload) != old_metadata.get("byte_size")):
                    raise ValueError(f"{relative}: existing data failed integrity verification")

        manifest = {
            "generatedAt": downloaded_at,
            "files": files,
            "country_packs": packs,
            "attribution": [
                "Natural Earth, Public Domain",
                *sorted({metadata["attribution"] for metadata in files.values() if metadata.get("attribution")}),
            ],
        }
        write_json(staging / "manifest.json", manifest)
        output.mkdir(parents=True, exist_ok=True)
        for relative in files:
            destination = output / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            os.replace(staging / relative, destination)
        os.replace(staging / "manifest.json", output / "manifest.json")
        print(json.dumps(manifest, ensure_ascii=False, indent=2))
    finally:
        shutil.rmtree(staging, ignore_errors=True)


if __name__ == "__main__":
    main()
