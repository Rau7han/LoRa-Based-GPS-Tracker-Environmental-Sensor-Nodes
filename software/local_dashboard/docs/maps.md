# Offline maps for any country

FIELDLINK is not tied to India. GPS coordinates, Traccar tracking and telemetry work globally. The included Natural Earth world overview shows countries without internet; **street detail requires an installed regional map**. Radio frequency settings and hardware still need to suit the location; changing map regions does not change radio settings.

This laptop has a Bengaluru region spanning longitude **77.35–77.85** and latitude **12.70–13.25**, about 54 × 61 km, with zoom levels 0–14. The package is about 16 MB. Overzooming does not add more detail. Data was extracted from the official Protomaps Source Cooperative v4 mirror; its source object was dated 31 March 2026. Maps are snapshots.

## Download another region

Install the official standalone [PMTiles CLI](https://docs.protomaps.com/pmtiles/cli) as `runtime/pmtiles` for your OS/architecture. This installation uses v1.31.2, Linux x86_64. Download offline glyphs/sprites once:

```bash
python3 scripts/fetch_map_assets.py
```

Specify a bounding box as **west,south,east,north** (longitude/latitude). Examples:

```bash
python3 scripts/download_region.py --id london --name London --bbox=-0.40,51.30,0.20,51.70
python3 scripts/download_region.py --id new-york --name 'New York' --bbox=-74.30,40.45,-73.65,41.00
```

Refresh and select the region in the map's top-left menu. Selection is saved in this browser and used by the dashboard and Traccar maps. World overview remains selectable. Outside the selected package there is only overview detail; download a region before traveling. Requests always go to the laptop during use.

The script uses HTTP range extraction from a public planet archive, **not a full planet download**. Region size and zoom affect disk usage. It never silently overwrites another map. Downloading needs internet, but subsequent use does not. Pass `--source` with another compatible public archive URL from [Protomaps downloads](https://docs.protomaps.com/basemaps/downloads) if needed.

## Import a prepared package

```bash
python3 scripts/maps.py /path/to/region.pmtiles --id my-region --name 'My region'
```

Use the **Protomaps v4 basemap schema**, compatible with the installed styles. Arbitrary PMTiles/MBTiles files may use different layer schemas and are not interchangeable. The importer verifies the archive and expected layers; verify its source/schema as well. Files are copied into `runtime/maps/` and registered in `manifest.json` with their actual bounds. No rebuild is necessary.

Fonts/icons are hosted under `runtime/maps/assets/`; `assets/source.json` records their upstream revision. The package uses local HTTP range requests. Labels default to English with source-language fallback where provided.

## Attribution

World overview: [Natural Earth](https://www.naturalearthdata.com/), public domain. Street maps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL produced work, processed by [Protomaps](https://protomaps.com/). Styles/assets come from official [basemaps](https://github.com/protomaps/basemaps) and [basemaps-assets](https://github.com/protomaps/basemaps-assets); retain upstream licensing. Noto fonts use the SIL Open Font License.

Keep attribution visible when sharing screenshots/distributing map packages. Do not bulk-download public raster tiles as a substitute for a regional archive.
