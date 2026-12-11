import type { Mode } from './data';

export type Lang = 'en' | 'es';

const en = {
  appName: 'Panama Mangrove Monitor',
  title: 'Panama’s mangroves held their green from 2013 to 2024, with a nationwide low in 2016',
  lede: (ha: string, low: string, worst: string) =>
    `Panama had ${ha} of mangroves in 2000. Satellite greenness inside them barely moved over the decade. The low point came in ${low}, the year after the strong 2015–16 El Niño. ${worst} is the one province with a clear downward trend.`,
  kpiArea: 'Mangrove area (2000 baseline)',
  kpiAreaSub: 'Landsat Mangrove Forests',
  kpiNdvi: 'Greenness, 2024',
  kpiNdviSub: (v: string) => `${v} vs 2013`,
  kpiLow: 'Lowest year',
  kpiLowSub: (v: string) => `national NDVI ${v}`,
  kpiWorst: 'Steepest decline',
  kpiWorstSub: (v: string) => `${v} NDVI per decade`,
  modes: { ndvi: 'Greenness by year', change: 'Change since 2013', natural: 'Natural color 2024', falsecolor: 'False color 2024' } as Record<Mode, string>,
  legend: {
    ndvi: 'NDVI inside mangroves (Landsat 8, yearly median)',
    change: 'NDVI change, 2022–24 average minus 2013–15 average',
    natural: 'Landsat 8 natural color (bands 4-3-2), 2024 median, mangroves only',
    falsecolor: 'Landsat 8 false color infrared (bands 5-4-3), 2024 median. Healthy canopy shows red.',
  } as Record<Mode, string>,
  less: 'Less green',
  more: 'Greener',
  decline: 'Decline',
  gain: 'Gain',
  play: 'Play',
  view3d: '3D terrain',
  flat2d: 'Flat view',
  pause: 'Pause',
  year: 'Year',
  province: 'Province',
  allPanama: 'All of Panama',
  back: 'Back to all of Panama',
  area: 'Mangrove area',
  shareOf: (v: string) => `${v} of Panama’s total`,
  ndviYear: (y: number) => `Greenness, ${y}`,
  trend: 'Trend',
  perDecade: 'NDVI per decade',
  chartTitle: 'Greenness inside mangroves, 2013–2024',
  chartNational: 'Panama average',
  earlyLate: 'Average, 2013–15 vs 2022–24',
  lowest: (y: number) => `Lowest year: ${y}`,
  noMangroves: 'No mangroves mapped here in the 2000 baseline.',
  tooSmall: 'Too little mangrove here for a reliable trend.',
  rankTrend: 'Greenness trend by province',
  rankArea: 'Where Panama’s mangroves are',
  rankNote: 'Provinces with at least 100 ha of mangroves. Trend is a straight-line fit to the yearly values.',
  method: 'Method',
  methodText:
    'Mangrove extent is the 2000 Landsat Mangrove Forests map (Giri et al.). For each year, cloud-masked Landsat 8 surface reflectance is combined into a median image, NDVI is computed, and the result is averaged inside the 2000 mangrove extent for each province. NDVI measures canopy greenness, not area: mangroves lost or gained since 2000 are not mapped. Processed in Google Earth Engine.',
  sources: 'Data: USGS/NASA Landsat 8 Collection 2, Landsat Mangrove Forests (2000), NASADEM elevation, FAO GAUL 2015 provinces, Natural Earth. Built with React, TypeScript, MapLibre GL JS and D3.',
  ha: 'ha',
  noData: 'No data',
};

type Dict = typeof en;

const es: Dict = {
  appName: 'Monitor de Manglares de Panamá',
  title: 'Los manglares de Panamá mantuvieron su verdor de 2013 a 2024, con un mínimo nacional en 2016',
  lede: (ha, low, worst) =>
    `Panamá tenía ${ha} de manglares en 2000. El verdor satelital dentro de ellos apenas cambió en la década. El punto más bajo llegó en ${low}, el año después del fuerte El Niño de 2015–16. ${worst} es la única provincia con una tendencia claramente a la baja.`,
  kpiArea: 'Área de manglar (línea base 2000)',
  kpiAreaSub: 'Landsat Mangrove Forests',
  kpiNdvi: 'Verdor, 2024',
  kpiNdviSub: (v) => `${v} frente a 2013`,
  kpiLow: 'Año más bajo',
  kpiLowSub: (v) => `NDVI nacional ${v}`,
  kpiWorst: 'Mayor descenso',
  kpiWorstSub: (v) => `${v} de NDVI por década`,
  modes: { ndvi: 'Verdor por año', change: 'Cambio desde 2013', natural: 'Color natural 2024', falsecolor: 'Falso color 2024' },
  legend: {
    ndvi: 'NDVI dentro de los manglares (Landsat 8, mediana anual)',
    change: 'Cambio de NDVI, promedio 2022–24 menos promedio 2013–15',
    natural: 'Color natural Landsat 8 (bandas 4-3-2), mediana 2024, solo manglares',
    falsecolor: 'Falso color infrarrojo Landsat 8 (bandas 5-4-3), mediana 2024. El dosel sano se ve rojo.',
  },
  less: 'Menos verde',
  more: 'Más verde',
  decline: 'Descenso',
  gain: 'Aumento',
  play: 'Reproducir',
  view3d: 'Relieve 3D',
  flat2d: 'Vista plana',
  pause: 'Pausar',
  year: 'Año',
  province: 'Provincia',
  allPanama: 'Todo Panamá',
  back: 'Volver a todo Panamá',
  area: 'Área de manglar',
  shareOf: (v) => `${v} del total de Panamá`,
  ndviYear: (y) => `Verdor, ${y}`,
  trend: 'Tendencia',
  perDecade: 'NDVI por década',
  chartTitle: 'Verdor dentro de los manglares, 2013–2024',
  chartNational: 'Promedio de Panamá',
  earlyLate: 'Promedio, 2013–15 frente a 2022–24',
  lowest: (y) => `Año más bajo: ${y}`,
  noMangroves: 'No hay manglares mapeados aquí en la línea base de 2000.',
  tooSmall: 'Hay muy poco manglar aquí para una tendencia confiable.',
  rankTrend: 'Tendencia del verdor por provincia',
  rankArea: 'Dónde están los manglares de Panamá',
  rankNote: 'Provincias con al menos 100 ha de manglar. La tendencia es un ajuste lineal a los valores anuales.',
  method: 'Método',
  methodText:
    'La extensión de manglar es el mapa Landsat Mangrove Forests de 2000 (Giri et al.). Para cada año se combina la reflectancia de superficie de Landsat 8, sin nubes, en una imagen mediana, se calcula el NDVI y se promedia dentro de la extensión de manglar de 2000 para cada provincia. El NDVI mide el verdor del dosel, no el área: no se mapean manglares perdidos o ganados desde 2000. Procesado en Google Earth Engine.',
  sources: 'Datos: USGS/NASA Landsat 8 Colección 2, Landsat Mangrove Forests (2000), elevación NASADEM, provincias FAO GAUL 2015, Natural Earth. Hecho con React, TypeScript, MapLibre GL JS y D3.',
  ha: 'ha',
  noData: 'Sin datos',
};

export const DICT: Record<Lang, Dict> = { en, es };

export const num = (v: number, lang: Lang, d = 0) =>
  new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

/** NDVI to three decimals, e.g. 0.849. */
export const ndviFmt = (v: number | null | undefined, lang: Lang) => (v == null ? '—' : num(v, lang, 3));

/** Signed change with a true minus sign, e.g. "+0.006" or "−0.019". */
export function signed(v: number | null | undefined, lang: Lang, d = 3): string {
  if (v == null) return '—';
  const s = num(Math.abs(v), lang, d);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}`;
}
