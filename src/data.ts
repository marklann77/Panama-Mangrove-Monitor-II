// Data loading, map modes and colour scales.
// Everything in /public is produced by scripts/prepare_data.py from the Earth Engine exports.

export type Mode = 'ndvi' | 'change' | 'natural' | 'falsecolor';
export const MODES: Mode[] = ['ndvi', 'change', 'natural', 'falsecolor'];
export const NATIONAL = 'Panama (all)';
export const MIN_HA = 100; // provinces with less mangrove than this are left out of rankings

export interface Province {
  ha: number; // baseline (2000) mangrove area, hectares
  ndvi: (number | null)[]; // mean NDVI inside mangroves, one value per year
  trend?: number; // linear trend, NDVI change per decade
  early?: number; // 2013–2015 average
  late?: number; // 2022–2024 average
  low?: number; // year with the lowest NDVI
}

export interface Stats {
  years: number[];
  bounds: [number, number][]; // image corners: top-left, top-right, bottom-right, bottom-left
  stats: Record<string, Province>;
}

export interface AtlasData {
  stats: Stats;
  provinces: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon, { name: string }>;
  land: GeoJSON.FeatureCollection;
  world: GeoJSON.FeatureCollection;
  bathy: GeoJSON.FeatureCollection;
}

export async function loadAtlas(): Promise<AtlasData> {
  const get = (f: string) =>
    fetch(`./data/${f}.json`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${f}.json`);
      return r.json();
    });
  const [stats, provinces, land, bathy, world] = await Promise.all(['stats', 'provinces', 'land', 'bathy', 'world'].map(get));
  return { stats, provinces, land, bathy, world };
}

/** URL of the raster image for a mode (and year, for NDVI). */
export function layerUrl(mode: Mode, year: number): string {
  if (mode === 'ndvi') return `./layers/ndvi_${year}.png`;
  if (mode === 'change') return './layers/change.png';
  return `./layers/${mode}_2024.png`;
}

/** Colour stops, matching the ones used to draw the PNGs in prepare_data.py. */
export const NDVI_STOPS: [number, string][] = [
  [0.6, '#8a5a2b'],
  [0.72, '#d7a94b'],
  [0.8, '#c8d96a'],
  [0.86, '#4fbf6a'],
  [0.92, '#0f8f5a'],
];
export const CHANGE_STOPS: [number, string][] = [
  [-0.1, '#c2412b'],
  [-0.03, '#f0a070'],
  [0, '#e9e4d0'],
  [0.03, '#8fd3a6'],
  [0.1, '#13804f'],
];

/** Value used to shade a province for the current mode. */
export function provinceValue(p: Province | undefined, mode: Mode, yearIndex: number): number | null {
  if (!p) return null;
  if (mode === 'change') return p.late != null && p.early != null ? p.late - p.early : null;
  return p.ndvi[mode === 'ndvi' ? yearIndex : p.ndvi.length - 1] ?? null;
}

export function colorAt(stops: [number, string][], v: number): string {
  if (v <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [x0, c0] = stops[i - 1];
      const [x1, c1] = stops[i];
      const t = (v - x0) / (x1 - x0);
      const p = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
      const [a, b] = [p(c0), p(c1)];
      return '#' + a.map((x, k) => Math.round(x + (b[k] - x) * t).toString(16).padStart(2, '0')).join('');
    }
  }
  return stops[stops.length - 1][1];
}
