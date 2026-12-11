import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type ExpressionSpecification, type ImageSource, type Map as MlMap } from 'maplibre-gl';
import { CHANGE_STOPS, NDVI_STOPS, layerUrl, provinceValue, type AtlasData, type Mode } from '../data';
import { DICT, ndviFmt, signed, type Lang } from '../i18n';

interface Props {
  data: AtlasData;
  mode: Mode;
  year: number;
  selected: string | null;
  lang: Lang;
  onSelect: (name: string | null) => void;
}

const PANAMA: [[number, number], [number, number]] = [[-83.1, 7.1], [-77.1, 9.7]];

// Tiles load inside a web worker, where relative URLs don't resolve, so build an absolute one.
const BASE = window.location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');

/** Province fill colour from a numeric feature-state value, using the current mode's stops. */
function fillExpr(mode: Mode): ExpressionSpecification {
  const stops = (mode === 'change' ? CHANGE_STOPS : NDVI_STOPS).flatMap(([v, c]) => [v, c]);
  return [
    'case',
    ['boolean', ['feature-state', 'has'], false],
    ['interpolate', ['linear'], ['number', ['feature-state', 'v'], 0], ...stops],
    '#33403b',
  ] as unknown as ExpressionSpecification;
}

export default function MapView({ data, mode, year, selected, lang, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<{ x: number; y: number; name: string } | null>(null);
  const [tilted, setTilted] = useState(false);
  const hovered = useRef<number | null>(null);
  const onSel = useRef(onSelect);
  onSel.current = onSelect;
  const t = DICT[lang];
  const { years, bounds, stats } = data.stats;
  const yi = years.indexOf(year);

  // Feature ids are array positions; keep a name lookup for both directions.
  const names = useMemo(() => data.provinces.features.map((f) => f.properties.name), [data.provinces]);

  // Create the map once.
  useEffect(() => {
    if (!box.current) return;
    const provinces = { ...data.provinces, features: data.provinces.features.map((f, i) => ({ ...f, id: i })) };
    const m = new maplibregl.Map({
      container: box.current,
      // Start zoomed out on the globe; the camera flies to Panama once the map loads.
      center: [-80, 8.6],
      zoom: 2.2,
      minZoom: 1.2,
      maxPitch: 70,
      attributionControl: false,
      cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
      style: {
        version: 8,
        sources: {
          world: { type: 'geojson', data: data.world },
          land: { type: 'geojson', data: data.land },
          dem: {
            type: 'raster-dem',
            tiles: [`${BASE}terrain/{z}/{x}/{y}.png`],
            encoding: 'terrarium',
            tileSize: 512,
            minzoom: 4,
            maxzoom: 9,
            bounds: [-83.3, 6.9, -76.9, 9.92],
          },
          bathy: { type: 'geojson', data: data.bathy },
          provinces: { type: 'geojson', data: provinces },
          mangroves: { type: 'image', url: layerUrl(mode, year), coordinates: bounds as never },
        },
        sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 1, 1, 5, 0.4, 7, 0] },
        layers: [
          { id: 'ocean', type: 'background', paint: { 'background-color': '#0f3340' } },
          { id: 'world', type: 'fill', source: 'world', paint: { 'fill-color': '#1b2622' } },
          {
            id: 'bathy',
            type: 'fill',
            source: 'bathy',
            paint: { 'fill-color': ['match', ['get', 'depth'], 200, '#0c2a35', 2000, '#0a232d', 4000, '#081d26', '#0a232d'] },
          },
          { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#1b2622' } },
          {
            id: 'hillshade',
            type: 'hillshade',
            source: 'dem',
            paint: {
              'hillshade-shadow-color': '#050b09',
              'hillshade-highlight-color': '#5d7a6c',
              'hillshade-accent-color': '#0b1512',
              'hillshade-exaggeration': 0.55,
            },
          },
          { id: 'land-line', type: 'line', source: 'land', paint: { 'line-color': '#2c3a35', 'line-width': 0.8 } },
          { id: 'prov-fill', type: 'fill', source: 'provinces', paint: { 'fill-color': fillExpr(mode), 'fill-opacity': 0.16 } },
          { id: 'prov-line', type: 'line', source: 'provinces', paint: { 'line-color': '#4a5d55', 'line-width': 0.7 } },
          {
            id: 'mangroves',
            type: 'raster',
            source: 'mangroves',
            paint: { 'raster-opacity': 1, 'raster-fade-duration': 0, 'raster-resampling': 'linear' },
          },
          {
            id: 'prov-focus',
            type: 'line',
            source: 'provinces',
            paint: {
              'line-color': '#f6e7b0',
              'line-width': ['case', ['boolean', ['feature-state', 'sel'], false], 2.2, ['boolean', ['feature-state', 'hover'], false], 1.3, 0],
            },
          },
        ],
      },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    m.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    m.on('style.load', () => m.setProjection({ type: 'globe' }));
    m.on('load', () => {
      m.setTerrain({ source: 'dem', exaggeration: 1.4 });
      setReady(true);
    });
    m.on('mousemove', 'prov-fill', (e) => {
      const f = e.features?.[0];
      if (f?.id == null) return;
      const id = f.id as number;
      if (hovered.current != null && hovered.current !== id) m.setFeatureState({ source: 'provinces', id: hovered.current }, { hover: false });
      hovered.current = id;
      m.setFeatureState({ source: 'provinces', id }, { hover: true });
      m.getCanvas().style.cursor = 'pointer';
      setTip({ x: e.point.x, y: e.point.y, name: f.properties?.name as string });
    });
    m.on('mouseleave', 'prov-fill', () => {
      if (hovered.current != null) m.setFeatureState({ source: 'provinces', id: hovered.current }, { hover: false });
      hovered.current = null;
      m.getCanvas().style.cursor = '';
      setTip(null);
    });
    m.on('click', 'prov-fill', (e) => onSel.current((e.features?.[0]?.properties?.name as string) ?? null));
    map.current = m;
    return () => m.remove();
    // Created once; later changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preload every year's image so playback doesn't flicker.
  useEffect(() => {
    years.forEach((y) => {
      const img = new Image();
      img.src = layerUrl('ndvi', y);
    });
  }, [years]);

  // Swap the raster when the mode or year changes, and recolour provinces.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    (m.getSource('mangroves') as ImageSource).updateImage({ url: layerUrl(mode, year), coordinates: bounds as never });
    m.setPaintProperty('prov-fill', 'fill-color', fillExpr(mode));
    names.forEach((name, id) => {
      const v = provinceValue(stats[name], mode, yi);
      m.setFeatureState({ source: 'provinces', id }, { v: v ?? 0, has: v != null && (stats[name]?.ha ?? 0) > 0 });
    });
  }, [ready, mode, year, yi, bounds, stats, names]);

  // Highlight and zoom to the selected province.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    names.forEach((_, id) => m.setFeatureState({ source: 'provinces', id }, { sel: false }));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = selected ? names.indexOf(selected) : -1;
    if (id < 0) {
      m.fitBounds(PANAMA, { padding: 20, pitch: tilted ? 50 : 0, duration: reduce ? 0 : 2200 });
      return;
    }
    m.setFeatureState({ source: 'provinces', id }, { sel: true });
    let [x0, y0, x1, y1] = [180, 90, -180, -90];
    // Walk the coordinates whatever the nesting (Polygon or MultiPolygon).
    const walk = (c: unknown): void => {
      if (typeof (c as number[])[0] === 'number') {
        const [x, y] = c as number[];
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      } else (c as unknown[]).forEach(walk);
    };
    walk(data.provinces.features[id].geometry.coordinates);
    m.fitBounds([[x0, y0], [x1, y1]], { padding: 40, maxZoom: 10, pitch: tilted ? 50 : 0, duration: reduce ? 0 : 1200 });
    // `tilted` is read for the camera angle only; changing it alone shouldn't refit the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, ready, names, data.provinces]);

  // 3D toggle: tilt the camera so the terrain shows in relief.
  // Skipped on first load, so it doesn't cancel the opening fly-in.
  const tiltInit = useRef(true);
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    if (tiltInit.current) {
      tiltInit.current = false;
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    m.easeTo({ pitch: tilted ? 55 : 0, bearing: tilted ? -12 : 0, duration: reduce ? 0 : 900 });
  }, [tilted, ready]);

  const p = tip ? stats[tip.name] : undefined;
  const tv = p ? provinceValue(p, mode, yi) : null;
  return (
    <div className="map-wrap">
      <div ref={box} className="map" role="region" aria-label={t.modes[mode]} />
      <button className="tilt" aria-pressed={tilted} onClick={() => setTilted(!tilted)}>
        {tilted ? t.flat2d : t.view3d}
      </button>
      {tip && (
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          <strong>{tip.name}</strong>
          <span>
            {!p || p.ha === 0
              ? t.noMangroves
              : mode === 'change'
                ? `${signed(tv, lang)} NDVI`
                : `NDVI ${ndviFmt(tv, lang)} · ${p.ha.toLocaleString(lang)} ha`}
          </span>
        </div>
      )}
    </div>
  );
}
