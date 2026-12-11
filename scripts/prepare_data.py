"""
Turns the Google Earth Engine exports into small files the web map can load.

Inputs
  raw/gee/             the exports from scripts/gee_export.js and scripts/gee_dem_export.js (Drive folder "panama_mangroves")
  raw/natural-earth/   ne_10m_admin_0_countries, ne_50m_admin_0_countries and ne_10m_bathymetry_* GeoJSON from
                       https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
Needs: Python 3.10+, numpy, rasterio, pillow, and mapshaper (npm install -g mapshaper)
Run from the project folder:  python scripts/prepare_data.py
"""
import csv, json, subprocess, warnings
from pathlib import Path
import numpy as np
import rasterio
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GEE, NE = ROOT / "raw/gee", ROOT / "raw/natural-earth"
DATA, LAYERS = ROOT / "public/data", ROOT / "public/layers"
DATA.mkdir(parents=True, exist_ok=True)
LAYERS.mkdir(parents=True, exist_ok=True)
YEARS = list(range(2013, 2025))
MAX_W = 4096  # widest image many phones can draw as one texture
BBOX = (-84.2, 6.6, -76.3, 10.2)  # map extent: Panama plus a margin

# Spanish names for provinces/comarcas (GAUL names are already Spanish; this only fixes the national row).
NATIONAL = "Panama (all)"


def ms(*args):
    subprocess.run(["mapshaper", *map(str, args)], check=True)


# ---------- 1. Province statistics ----------
ndvi = {r["ADM1_NAME"]: r for r in csv.DictReader(open(GEE / "mangrove_ndvi_by_province.csv", encoding="utf-8"))}
area = {r["ADM1_NAME"]: float(r["mangrove_ha"]) for r in csv.DictReader(open(GEE / "mangrove_area_by_province.csv", encoding="utf-8"))}

stats = {}
for name, row in ndvi.items():
    series = [float(row[f"ndvi_{y}"]) if row[f"ndvi_{y}"] else None for y in YEARS]
    rec = {"ha": round(area.get(name, 0)), "ndvi": [round(v, 4) if v is not None else None for v in series]}
    vals = [v for v in series if v is not None]
    if len(vals) == len(YEARS):
        slope = np.polyfit(YEARS, series, 1)[0] * 10  # NDVI change per decade (linear trend)
        rec.update(
            trend=round(float(slope), 4),
            early=round(float(np.mean(series[:3])), 4),  # 2013-2015 average
            late=round(float(np.mean(series[-3:])), 4),  # 2022-2024 average
            low=YEARS[int(np.argmin(series))],
        )
    stats[name] = rec
print("provinces:", len(stats))

# ---------- 2. Raster layers -> transparent PNGs ----------
def lut_from_stops(stops, decode):
    """256-entry RGBA lookup table. Pixel value 0 means no data (transparent)."""
    xs = [s[0] for s in stops]
    cols = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], float)
    lut = np.zeros((256, 4), np.uint8)
    for v in range(1, 256):
        x = decode(v)
        lut[v, :3] = [np.interp(x, xs, cols[:, k]) for k in range(3)]
        lut[v, 3] = 255
    return lut


def save_png(rgba, name):
    img = Image.fromarray(rgba, "RGBA")
    if img.width > MAX_W:
        h = round(img.height * MAX_W / img.width)
        # Resize in premultiplied alpha so edges don't get dark halos.
        img = img.convert("RGBa").resize((MAX_W, h), Image.Resampling.BOX).convert("RGBA")
    img.save(LAYERS / name)
    print("wrote", name, img.size)


NDVI_STOPS = [(0.60, "#8a5a2b"), (0.72, "#d7a94b"), (0.80, "#c8d96a"), (0.86, "#4fbf6a"), (0.92, "#0f8f5a")]
decode_ndvi = lambda v: (v - 1) / 127 - 1  # inverse of the GEE export encoding

with rasterio.open(GEE / "mangrove_ndvi_stack.tif") as src:
    stack = src.read()  # (12, rows, cols) uint8
    b = src.bounds
bounds = [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]]

lut = lut_from_stops(NDVI_STOPS, decode_ndvi)
for i, y in enumerate(YEARS):
    save_png(lut[stack[i]], f"ndvi_{y}.png")

# Change: 2022-2024 average minus 2013-2015 average, per pixel.
f = np.where(stack > 0, (stack.astype(np.float32) - 1) / 127 - 1, np.nan)
with np.errstate(all="ignore"), warnings.catch_warnings():
    warnings.simplefilter("ignore")  # pixels with no clear data in either period
    change = np.nanmean(f[-3:], axis=0) - np.nanmean(f[:3], axis=0)
CHANGE_STOPS = [(-0.10, "#c2412b"), (-0.03, "#f0a070"), (0, "#e9e4d0"), (0.03, "#8fd3a6"), (0.10, "#13804f")]
code = np.zeros(change.shape, np.uint8)
ok = np.isfinite(change)
code[ok] = np.clip(np.round((change[ok] + 0.15) / 0.30 * 254) + 1, 1, 255).astype(np.uint8)
save_png(lut_from_stops(CHANGE_STOPS, lambda v: (v - 1) / 254 * 0.30 - 0.15)[code], "change.png")

for src_name, out in [("mangrove_natural_2024.tif", "natural_2024.png"), ("mangrove_falsecolor_2024.tif", "falsecolor_2024.png")]:
    with rasterio.open(GEE / src_name) as src:
        rgb = src.read().transpose(1, 2, 0)
    alpha = np.where(rgb.max(axis=2) > 0, 255, 0).astype(np.uint8)
    save_png(np.dstack([rgb, alpha]), out)

json.dump({"years": YEARS, "bounds": bounds, "stats": stats}, open(DATA / "stats.json", "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))

# ---------- 3. Vector layers ----------
# GEE's simplify() leaves stray lines and points inside GeometryCollections; keep only the polygons.
prov = json.load(open(GEE / "panama_provinces.geojson", encoding="utf-8"))
for feat in prov["features"]:
    g = feat["geometry"]
    parts = g["geometries"] if g["type"] == "GeometryCollection" else [g]
    polys = []
    for part in parts:
        if part["type"] == "Polygon":
            polys.append(part["coordinates"])
        elif part["type"] == "MultiPolygon":
            polys.extend(part["coordinates"])
    feat["geometry"] = {"type": "MultiPolygon", "coordinates": polys}
json.dump(prov, open(ROOT / "raw/provinces_clean.geojson", "w", encoding="utf-8"), ensure_ascii=False)
ms(ROOT / "raw/provinces_clean.geojson", "-simplify", "25%", "keep-shapes", "-clean",
   "-rename-fields", "name=ADM1_NAME", "-o", DATA / "provinces.json", "format=geojson", "precision=0.0005")
bbox = ",".join(map(str, BBOX))
ms(NE / "ne_10m_admin_0_countries.geojson", "-clip", f"bbox={bbox}", "-filter-fields", "NAME,NAME_ES",
   "-o", DATA / "land.json", "format=geojson", "precision=0.001")
for d in ["K_200", "I_2000", "G_4000"]:
    ms(NE / f"ne_10m_bathymetry_{d}.geojson", "-clip", f"bbox={bbox}", "-filter-fields", "depth",
       "-o", ROOT / f"raw/bathy_{d}.json", "format=geojson", "precision=0.002")
ms("-i", *[ROOT / f"raw/bathy_{d}.json" for d in ["K_200", "I_2000", "G_4000"]], "combine-files",
   "-merge-layers", "force", "-o", DATA / "bathy.json", "format=geojson", "precision=0.002")
print("done")

# ---------- 4. Terrain tiles from the elevation export ----------
# MapLibre reads elevation from "Terrarium" PNG tiles: height = R*256 + G + B/256 - 32768 (metres).
import math
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds

TERRAIN = ROOT / "public/terrain"
MINZ, MAXZ, TILE = 4, 9, 512  # 512 px tiles: same detail as z10 at 256 px, a quarter of the files
R = 6378137.0


def merc(lon, lat):
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def tile_range(z, w, s, e, n):
    def xy(lon, lat):
        k = 2 ** z
        x = int((lon + 180) / 360 * k)
        y = int((1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * k)
        return x, y
    x0, y0 = xy(w, n)
    x1, y1 = xy(e, s)
    return range(x0, x1 + 1), range(y0, y1 + 1)


def tile_bounds(z, x, y):
    k = 2 ** z
    lon0, lon1 = x / k * 360 - 180, (x + 1) / k * 360 - 180
    lat = lambda t: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * t / k))))
    return lon0, lat(y + 1), lon1, lat(y)


with rasterio.open(GEE / "panama_dem.tif") as dem_src:
    dem = dem_src.read(1).astype(np.float32)
    dem_tf, dem_crs = dem_src.transform, dem_src.crs
    db = dem_src.bounds
count = 0
for z in range(MINZ, MAXZ + 1):
    xs, ys = tile_range(z, db.left, db.bottom, db.right, db.top)
    for x in xs:
        for y in ys:
            w, s, e, n = tile_bounds(z, x, y)
            (mx0, my0), (mx1, my1) = merc(w, s), merc(e, n)
            out = np.zeros((TILE, TILE), np.float32)
            reproject(dem, out, src_transform=dem_tf, src_crs=dem_crs,
                      dst_transform=from_bounds(mx0, my0, mx1, my1, TILE, TILE), dst_crs="EPSG:3857",
                      resampling=Resampling.bilinear, src_nodata=None, dst_nodata=0)
            if not out.any():
                continue
            v = np.clip(out, 0, None) + 32768  # ocean and below-sea-level noise become 0 m
            rgb = np.dstack([np.floor(v / 256), np.floor(v % 256), np.floor((v % 1) * 256)]).astype(np.uint8)
            path = TERRAIN / str(z) / str(x)
            path.mkdir(parents=True, exist_ok=True)
            Image.fromarray(rgb, "RGB").save(path / f"{y}.png")
            count += 1
print("terrain tiles:", count)

# Low-detail world land, so the globe view isn't empty beyond Panama.
ms(NE / "ne_50m_admin_0_countries.geojson", "-simplify", "20%", "keep-shapes", "-dissolve2", "-o", DATA / "world.json",
   "format=geojson", "precision=0.01")
