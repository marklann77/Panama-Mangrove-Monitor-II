import { useEffect, useState } from 'react';
import { CHANGE_STOPS, MIN_HA, MODES, NATIONAL, NDVI_STOPS, loadAtlas, type AtlasData, type Mode } from './data';
import { DICT, ndviFmt, num, signed, type Lang } from './i18n';
import MapView from './components/MapView';
import Panel from './components/Panel';
import Rankings from './components/Rankings';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('mangrove-lang');
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language.startsWith('es') ? 'es' : 'en';
}

export default function App() {
  const [data, setData] = useState<AtlasData | null>(null);
  const [err, setErr] = useState('');
  const [lang, setLang] = useState<Lang>(initialLang);
  const [mode, setMode] = useState<Mode>('ndvi');
  const [year, setYear] = useState(2024);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const t = DICT[lang];

  useEffect(() => {
    loadAtlas().then(setData).catch((e: Error) => setErr(e.message));
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.appName;
    try {
      localStorage.setItem('mangrove-lang', lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang, t.appName]);

  // Year playback: step one year at a time, stop at the end.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setYear((y) => {
        if (y >= 2024) {
          setPlaying(false);
          return 2024;
        }
        return y + 1;
      });
    }, 700);
    return () => clearInterval(id);
  }, [playing]);

  if (err) return <p className="boot">Could not load data: {err}</p>;
  if (!data) return <p className="boot">{t.appName}…</p>;

  const { stats, years } = data.stats;
  const nat = stats[NATIONAL];
  const worst = Object.entries(stats)
    .filter(([n, p]) => n !== NATIONAL && p.ha >= MIN_HA && p.trend != null)
    .sort((a, b) => (a[1].trend as number) - (b[1].trend as number))[0];
  const provinceNames = Object.keys(stats).filter((n) => n !== NATIONAL && stats[n].ha > 0).sort((a, b) => a.localeCompare(b, lang));

  const stops = mode === 'change' ? CHANGE_STOPS : NDVI_STOPS;
  const grad = `linear-gradient(90deg, ${stops.map(([v, c]) => `${c} ${((v - stops[0][0]) / (stops[stops.length - 1][0] - stops[0][0])) * 100}%`).join(', ')})`;

  return (
    <>
      <header className="top band">
        <div className="brand">
          <span className="mark" aria-hidden="true" />
          {t.appName}
        </div>
        <div className="lang" role="group" aria-label="Language">
          {(['en', 'es'] as const).map((l) => (
            <button key={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
              <span className="long">{l === 'en' ? 'English' : 'Español'}</span>
              <span className="short">{l.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </header>

      <section className="intro">
        <h1>{t.title}</h1>
        <p className="lede">{t.lede(`${num(nat.ha, lang)} ha`, String(nat.low), worst[0])}</p>
        <div className="kpis">
          <div>
            <span className="k">{t.kpiArea}</span>
            <b>{num(nat.ha, lang)} ha</b>
            <span className="d">{t.kpiAreaSub}</span>
          </div>
          <div>
            <span className="k">{t.kpiNdvi}</span>
            <b>{ndviFmt(nat.ndvi[years.length - 1], lang)}</b>
            <span className="d">{t.kpiNdviSub(signed((nat.ndvi[years.length - 1] ?? 0) - (nat.ndvi[0] ?? 0), lang))}</span>
          </div>
          <div>
            <span className="k">{t.kpiLow}</span>
            <b>{nat.low}</b>
            <span className="d">{t.kpiLowSub(ndviFmt(nat.ndvi[years.indexOf(nat.low ?? 2016)], lang))}</span>
          </div>
          <div>
            <span className="k">{t.kpiWorst}</span>
            <b className="neg">{worst[0]}</b>
            <span className="d">{t.kpiWorstSub(signed(worst[1].trend, lang))}</span>
          </div>
        </div>
      </section>

      <section className="stage">
        <div className="controls">
          <div className="seg tabs" role="tablist" aria-label="Map layer">
            {MODES.map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setPlaying(false); }}>
                {t.modes[m]}
              </button>
            ))}
          </div>
          {mode === 'ndvi' && (
            <div className="field year">
              <button className="play" onClick={() => { if (year >= 2024) setYear(2013); setPlaying(!playing); }} aria-label={playing ? t.pause : t.play}>
                {playing ? '❚❚' : '▶'}
              </button>
              <input type="range" min={years[0]} max={years[years.length - 1]} value={year} onChange={(e) => { setYear(+e.target.value); setPlaying(false); }} aria-label={t.year} />
              <output>{year}</output>
            </div>
          )}
          <label className="field pick">
            <span className="sr">{t.province}</span>
            <select value={selected ?? ''} onChange={(e) => setSelected(e.target.value || null)}>
              <option value="">{t.allPanama}</option>
              {provinceNames.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="stage-grid">
          <div className="map-col">
            <MapView data={data} mode={mode} year={year} selected={selected} lang={lang} onSelect={setSelected} />
            <div className="legend">
              <span className="legend-title">{t.legend[mode]}</span>
              {(mode === 'ndvi' || mode === 'change') && (
                <>
                  <span className="legend-bar" style={{ background: grad }} />
                  <span className="legend-ends">
                    <span>{mode === 'ndvi' ? `${t.less} · ${ndviFmt(stops[0][0], lang)}` : `${t.decline} ${signed(stops[0][0], lang, 2)}`}</span>
                    <span>{mode === 'ndvi' ? `${ndviFmt(stops[stops.length - 1][0], lang)} · ${t.more}` : `${t.gain} ${signed(stops[stops.length - 1][0], lang, 2)}`}</span>
                  </span>
                </>
              )}
            </div>
          </div>
          <Panel stats={data.stats} selected={selected} year={mode === 'ndvi' ? year : 2024} lang={lang} onBack={() => setSelected(null)} />
        </div>
      </section>

      <Rankings stats={data.stats} lang={lang} onSelect={(n) => { setSelected(n); document.querySelector('.stage')?.scrollIntoView({ behavior: 'smooth' }); }} />

      <footer className="foot band">
        <h2>{t.method}</h2>
        <p>{t.methodText}</p>
        <p className="muted">{t.sources}</p>
      </footer>
    </>
  );
}
