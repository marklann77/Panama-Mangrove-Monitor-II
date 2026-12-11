import { MIN_HA, NATIONAL, type Stats } from '../data';
import { DICT, ndviFmt, num, signed, type Lang } from '../i18n';
import TrendChart from './TrendChart';

interface Props {
  stats: Stats;
  selected: string | null;
  year: number;
  lang: Lang;
  onBack: () => void;
}

/** Details for the selected province, or for all of Panama when nothing is selected. */
export default function Panel({ stats, selected, year, lang, onBack }: Props) {
  const t = DICT[lang];
  const key = selected ?? NATIONAL;
  const p = stats.stats[key];
  const nat = stats.stats[NATIONAL];
  const yi = stats.years.indexOf(year);
  const title = selected ?? t.allPanama;

  if (!p || p.ha === 0) {
    return (
      <aside className="panel">
        <div className="panel-head">
          <h2>{title}</h2>
          <button className="ghost" onClick={onBack}>← {t.back}</button>
        </div>
        <p className="muted">{t.noMangroves}</p>
      </aside>
    );
  }

  const small = p.ha < MIN_HA;
  const share = (p.ha / nat.ha) * 100;

  return (
    <aside className="panel" aria-live="polite">
      <div className="panel-head">
        <h2>{title}</h2>
        {selected && <button className="ghost" onClick={onBack}>← {t.back}</button>}
      </div>

      <div className="mini-kpis">
        <div>
          <span className="k">{t.area}</span>
          <b>{num(p.ha, lang)} {t.ha}</b>
          {selected && <span className="d">{t.shareOf(`${num(share, lang, 1)}%`)}</span>}
        </div>
        <div>
          <span className="k">{t.ndviYear(year)}</span>
          <b>{ndviFmt(p.ndvi[yi], lang)}</b>
          {!small && p.trend != null && (
            <span className={`d ${p.trend < -0.005 ? 'neg' : p.trend > 0.005 ? 'pos' : ''}`}>
              {t.trend}: {signed(p.trend, lang)} {t.perDecade}
            </span>
          )}
        </div>
      </div>

      {small ? (
        <p className="note">{t.tooSmall}</p>
      ) : (
        <>
          <h3>{t.chartTitle}</h3>
          <TrendChart
            years={stats.years}
            series={p.ndvi}
            national={nat.ndvi}
            year={year}
            lang={lang}
            showNational={!!selected}
            nationalLabel={t.chartNational}
            title={`${title}, ${t.chartTitle}`}
          />
          <div className="facts">
            <div>
              <span className="k">{t.earlyLate}</span>
              <b>
                {ndviFmt(p.early, lang)} → {ndviFmt(p.late, lang)}
              </b>
            </div>
            {p.low != null && (
              <div>
                <span className="k">{t.lowest(p.low)}</span>
                <b>{ndviFmt(p.ndvi[stats.years.indexOf(p.low)], lang)}</b>
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
