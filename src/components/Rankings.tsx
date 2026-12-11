import { CHANGE_STOPS, MIN_HA, NATIONAL, colorAt, type Stats } from '../data';
import { DICT, num, signed, type Lang } from '../i18n';

interface Props {
  stats: Stats;
  lang: Lang;
  onSelect: (name: string) => void;
}

/** Two ranked lists: greenness trend (diverging bars) and mangrove area. */
export default function Rankings({ stats, lang, onSelect }: Props) {
  const t = DICT[lang];
  const rows = Object.entries(stats.stats)
    .filter(([name, p]) => name !== NATIONAL && p.ha >= MIN_HA && p.trend != null)
    .map(([name, p]) => ({ name, ha: p.ha, trend: p.trend as number }));
  const byTrend = [...rows].sort((a, b) => a.trend - b.trend);
  const byArea = [...rows].sort((a, b) => b.ha - a.ha);
  const maxT = Math.max(...rows.map((r) => Math.abs(r.trend)));
  const maxA = Math.max(...rows.map((r) => r.ha));
  // Trend is per decade; the colour scale is for 10-year change, so they share units.
  const col = (v: number) => colorAt(CHANGE_STOPS, v * 3);

  return (
    <section className="rank band" aria-labelledby="rank-h">
      <div className="rank-grid">
        <div>
          <h2 id="rank-h">{t.rankTrend}</h2>
          <ol>
            {byTrend.map((r) => (
              <li key={r.name}>
                <button onClick={() => onSelect(r.name)}>
                  <span className="r-name">{r.name}</span>
                  <span className="r-div">
                    <span className="zero" />
                    <span
                      className="r-fill"
                      style={{
                        background: col(r.trend),
                        width: `${(Math.abs(r.trend) / maxT) * 50}%`,
                        [r.trend < 0 ? 'right' : 'left']: '50%',
                      }}
                    />
                  </span>
                  <span className={`r-val ${r.trend < -0.005 ? 'neg' : r.trend > 0.005 ? 'pos' : ''}`}>{signed(r.trend, lang)}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h2>{t.rankArea}</h2>
          <ol>
            {byArea.map((r) => (
              <li key={r.name}>
                <button onClick={() => onSelect(r.name)}>
                  <span className="r-name">{r.name}</span>
                  <span className="r-bar">
                    <span style={{ width: `${(r.ha / maxA) * 100}%` }} />
                  </span>
                  <span className="r-val">{num(r.ha, lang)} {t.ha}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="note">{t.rankNote}</p>
    </section>
  );
}
