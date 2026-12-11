import { useEffect, useRef, useState } from 'react';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { ndviFmt, type Lang } from '../i18n';

interface Props {
  years: number[];
  series: (number | null)[]; // selected province
  national: (number | null)[]; // Panama average, drawn for comparison
  year: number; // highlighted year
  lang: Lang;
  showNational: boolean;
  nationalLabel: string;
  title: string;
}

type Pt = [number, number];

/** Yearly NDVI as a D3 line chart, with the national average as a dashed reference line. */
export default function TrendChart({ years, series, national, year, lang, showNational, nationalLabel, title }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const pts = (s: (number | null)[]): Pt[] => years.map((y, i) => [y, s[i]] as [number, number | null]).filter((d): d is Pt => d[1] != null);
  const a = pts(series);
  const b = showNational ? pts(national) : [];
  if (a.length < 2) return <div ref={ref} />;

  const H = 170;
  const m = { t: 12, r: 14, b: 22, l: 40 };
  const all = [...a, ...b].map((d) => d[1]);
  const lo = Math.floor((Math.min(...all) - 0.01) * 50) / 50;
  const hi = Math.ceil((Math.max(...all) + 0.01) * 50) / 50;
  const x = scaleLinear().domain([years[0], years[years.length - 1]]).range([m.l, w - m.r]);
  const y = scaleLinear().domain([lo, hi]).range([H - m.b, m.t]);
  const path = line<Pt>().x((d) => x(d[0])).y((d) => y(d[1]));
  const ticks = y.ticks(4);
  const cur = a.find((d) => d[0] === year);
  const right = cur ? x(cur[0]) > w * 0.62 : false;

  return (
    <div ref={ref} className="fig-trend">
      <svg width={w} height={H} role="img" aria-label={title}>
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={m.l} x2={w - m.r} y1={y(tk)} y2={y(tk)} className="grid" />
            <text x={m.l - 6} y={y(tk) + 4} textAnchor="end" className="lab">{ndviFmt(tk, lang).replace(/0$/, '')}</text>
          </g>
        ))}
        {b.length > 1 && <path d={path(b) ?? ''} fill="none" stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="4 4" />}
        <path d={path(a) ?? ''} fill="none" stroke="var(--mangrove)" strokeWidth={2.4} />
        {a.map((d) => (
          <circle key={d[0]} cx={x(d[0])} cy={y(d[1])} r={d[0] === year ? 5 : 2.5} fill={d[0] === year ? 'var(--ink)' : 'var(--mangrove)'} stroke="var(--panel)" strokeWidth={d[0] === year ? 2 : 0} />
        ))}
        {cur && (
          <text x={x(cur[0]) + (right ? -9 : 9)} y={Math.max(m.t + 10, y(cur[1]) - 9)} textAnchor={right ? 'end' : 'start'} className="lab strong">
            {ndviFmt(cur[1], lang)}
          </text>
        )}
        {[years[0], 2016, 2020, years[years.length - 1]].map((yr) => (
          <text key={yr} x={x(yr)} y={H - 5} textAnchor={yr === years[0] ? 'start' : yr === years[years.length - 1] ? 'end' : 'middle'} className="lab">
            {yr}
          </text>
        ))}
      </svg>
      {b.length > 1 && (
        <div className="chart-key">
          <span><i className="k-line" /> {title.split(',')[0]}</span>
          <span><i className="k-line dash" /> {nationalLabel}</span>
        </div>
      )}
    </div>
  );
}
