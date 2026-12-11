# Panama Mangrove Monitor - try it out in Pages --> 

![Project Screenshot](photo.jpg)

An interactive dashboard of how green Panama's mangroves stayed from 2013 to 2024, measured from Landsat 8 imagery in Google Earth Engine.

**Finding:** greenness inside Panama's mangroves barely moved over the decade (national NDVI 0.843 in 2013, 0.849 in 2024). The national low came in 2016, the year after the strong 2015–16 El Niño. Herrera is the one province with a clear downward trend (−0.019 NDVI per decade).

## What it does

- **Four map views:** greenness by year (with a 2013–2024 time slider and playback), change since 2013, natural color 2024, and false color infrared 2024.
- **Globe and 3D terrain:** the map opens on a globe and flies into Panama. Hillshading from NASADEM elevation shows the mountains, and a 3D button tilts the view so the terrain stands up in relief.
- **Province picker and click-to-select:** zooms the map and shows mangrove area, share of the national total, yearly NDVI chart against the Panama average, and the lowest year.
- **Rankings:** provinces by greenness trend and by mangrove area.
- **English and Spanish:** all labels and number formats switch.
- **Responsive:** works on phones, with keyboard focus states and reduced-motion support.

## How it was made

| Step | Tool | File |
| --- | --- | --- |
| 1. Satellite analysis | Google Earth Engine (JavaScript) | `scripts/gee_export.js`, `scripts/gee_dem_export.js` |
| 2. Data prep for the web | Python (numpy, rasterio, Pillow) + mapshaper | `scripts/prepare_data.py` |
| 3. Dashboard | React, TypeScript, MapLibre GL JS, D3 (Vite build) | `src/` |
| 4. Hosting | GitHub Pages, serving the built site | `docs/` |

### 1. Earth Engine analysis

- **Mangrove extent:** the 2000 Landsat Mangrove Forests map (`LANDSAT/MANGROVE_FORESTS`, Giri et al.).
- **Imagery:** Landsat 8 Collection 2 Level 2 surface reflectance. Clouds, cloud shadows and dilated clouds are removed using the `QA_PIXEL` band, and the official scale factors (×0.0000275, −0.2) are applied.
- **NDVI:** for each year, a median composite is built and NDVI is computed from bands 5 and 4, then kept only inside the 2000 mangrove extent.
- **Province statistics:** mean NDVI and mangrove area per FAO GAUL 2015 province, plus a national row.
- **Exports:** two CSVs, province outlines, a 12-band NDVI stack (100 m, 8-bit), two 2024 color composites, and NASADEM elevation (90 m) from `scripts/gee_dem_export.js`.

### 2. Web data prep

`prepare_data.py` computes each province's trend (a straight-line fit to the yearly NDVI, expressed per decade), the 2013–15 and 2022–24 averages, and the lowest year. It colors each raster band into a transparent PNG (one per year, plus change and the two composites), and simplifies the province outlines and Natural Earth context layers. It also cuts the elevation into Terrarium-encoded PNG tiles (zoom 4–9, 512 px), the format MapLibre uses for hillshading and 3D terrain.

### 3. Dashboard

- `src/App.tsx`: page layout and state (mode, year, province, language), playback.
- `src/components/MapView.tsx`: MapLibre map. The satellite layer is one image source that swaps per year; provinces are shaded through feature state.
- `src/components/Panel.tsx` and `TrendChart.tsx`: province details and the D3 line chart.
- `src/components/Rankings.tsx`: the two ranked lists.
- `src/data.ts` and `src/i18n.ts`: data types, color scales, English and Spanish text.

## Limits

- NDVI measures canopy greenness, not mangrove area. Mangroves lost or gained since 2000 are not mapped.
- Yearly medians can still include haze or residual cloud, so single-year values are noisy. The trend is more reliable than any one year.
- The web layers are 100 m pixels, coarser than Landsat's 30 m, to keep the site fast.

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```
npm install
npm run dev
```

## Rebuild the data

1. Run `scripts/gee_export.js` and `scripts/gee_dem_export.js` in the Earth Engine Code Editor and run all seven export tasks.
2. Put the exported files in `raw/gee/`, and the Natural Earth files listed in the script header in `raw/natural-earth/`.
3. `pip install numpy rasterio pillow`, `npm install -g mapshaper`, then `python scripts/prepare_data.py`. This writes the map data into `public/`, which `npm run build` copies into `docs/`. (`public/` isn't committed, since `docs/` already holds the same files.)

## Deploy

`npm run build` writes the finished site to `docs/`. GitHub Pages serves that folder directly: in the repo's **Settings > Pages**, set **Source** to **Deploy from a branch**, branch **main**, folder **/docs**.

## Next steps

- Add Global Mangrove Watch extent (1996–2020) to show mangrove area change, not only greenness.
- Add Sentinel-2 (10 m) for sharper maps from 2017 on.
