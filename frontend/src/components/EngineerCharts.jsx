import { useMemo, useState } from 'react';
import { formatHours } from '../utils/formatHours';

// Categorical pair validated on white (same as the Service calls charts): open work = cobalt, completed = teal.
const OPEN = '#2F5BEA';
const DONE = '#0E9F86';

const fmt = value => Math.round(Number(value) || 0).toLocaleString('en-IN');
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const median = values => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Round an axis maximum up to 1, 2, 2.5 or 5 × 10ⁿ so ticks land on readable numbers. */
const niceCeil = value => {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * pow >= value) return step * pow;
  return 10 * pow;
};

/** Evenly spaced ticks from 0 that cover `max` with a little headroom; `integer` keeps whole steps for counts. */
const axisTicks = (max, { integer = false, headroom = 1 } = {}) => {
  let step = niceCeil(Math.max(max, integer ? 1 : 0.01) / 4);
  if (integer) step = Math.max(1, Math.round(step));
  const top = Math.max(step, Math.ceil((max * headroom) / step) * step);
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
};
const axisHours = h => (h === 0 ? '0' : h < 48 ? `${Number(h.toFixed(1))}h` : `${Number((h / 24).toFixed(1))}d`);

const timed = engineers => engineers.filter(e => Number(e.avgResolutionTime) > 0);

/** KPI row: four numbers, each with what it compares to. */
export function EngineerKpis({ engineers }) {
  const assigned = engineers.reduce((s, e) => s + (Number(e.totalAssigned) || 0), 0);
  const completed = engineers.reduce((s, e) => s + (Number(e.completed) || 0), 0);
  const open = engineers.reduce((s, e) => s + (Number(e.pending) || 0), 0);
  const busiest = [...engineers].sort((a, b) => b.pending - a.pending)[0];
  const withTime = timed(engineers);
  const fastest = [...withTime].sort((a, b) => a.avgResolutionTime - b.avgResolutionTime)[0];
  const active = engineers.filter(e => e.totalAssigned > 0).length;
  return (
    <section className="ea-kpis" aria-label="Team summary">
      <div className="cf-kpi"><span>Engineers</span><b>{fmt(engineers.length)}</b><small className="cf-kpi-change">{fmt(active)} with assigned calls</small></div>
      <div className="cf-kpi"><span>Team completion</span><b>{pct(completed, assigned)}%</b><small className="cf-kpi-change">{fmt(completed)} of {fmt(assigned)} calls</small></div>
      <div className="cf-kpi"><span>Open calls</span><b>{fmt(open)}</b><small className="cf-kpi-change">{busiest && busiest.pending > 0 ? `Most with ${busiest.name} (${fmt(busiest.pending)})` : 'No open calls'}</small></div>
      <div className="cf-kpi"><span>Median time to complete</span><b>{formatHours(median(withTime.map(e => e.avgResolutionTime)))}</b><small className="cf-kpi-change">{fastest ? `Fastest: ${fastest.name} · ${formatHours(fastest.avgResolutionTime)}` : 'No timed completions'}</small></div>
    </section>
  );
}

/** Main chart: one stacked bar per engineer, completed + open, sorted by workload. */
function WorkloadChart({ engineers, periodLabel }) {
  const [hover, setHover] = useState(null);
  const rows = useMemo(() => [...engineers].sort((a, b) => b.totalAssigned - a.totalAssigned || a.name.localeCompare(b.name)), [engineers]);
  const shown = rows.slice(0, 12);
  const ticks = axisTicks(Math.max(1, ...shown.map(r => r.totalAssigned)), { integer: true });
  const max = ticks[ticks.length - 1];
  return (
    <article className="cf-card ea-card ea-card--main">
      <header className="cf-card-head">
        <div><h3>Workload and outcome</h3><p>Calls assigned to each engineer · {periodLabel}</p></div>
        <div className="cf-legend ea-legend">
          <span><i className="cf-key cf-key--block" style={{ '--key': DONE }} />Completed</span>
          <span><i className="cf-key cf-key--block" style={{ '--key': OPEN }} />Open</span>
        </div>
      </header>
      <div className="ea-work" onMouseLeave={() => setHover(null)}>
        <div className="ea-work-grid" aria-hidden="true">{ticks.map(t => <span key={t} style={{ left: `${(t / max) * 100}%` }} />)}</div>
        <ul>
          {shown.map(r => {
            const done = Number(r.completed) || 0;
            const open = Number(r.pending) || 0;
            const active = hover === r.name;
            return (
              <li key={r.name} className={hover && !active ? 'is-dim' : ''} onMouseEnter={() => setHover(r.name)}
                tabIndex={0} onFocus={() => setHover(r.name)} onBlur={() => setHover(null)}
                aria-label={`${r.name}: ${r.totalAssigned} assigned, ${done} completed, ${open} open, ${r.completionRate}% completion`}>
                <span className="ea-work-name" title={r.name}>{r.name}</span>
                <span className="ea-work-track">
                  {r.totalAssigned > 0 ? (
                    <span className="ea-work-bar" style={{ width: `${(r.totalAssigned / max) * 100}%` }}>
                      {done > 0 && <span style={{ flexGrow: done, background: DONE }} />}
                      {open > 0 && <span style={{ flexGrow: open, background: OPEN }} />}
                    </span>
                  ) : <span className="ea-work-none">No calls</span>}
                  {active && (
                    <span className="ea-tip" role="tooltip" style={{ left: `${Math.min(100, (r.totalAssigned / max) * 100)}%` }}>
                      <strong>{r.name}</strong>
                      <span><i className="cf-key cf-key--block" style={{ '--key': DONE }} />Completed<b>{fmt(done)}</b></span>
                      <span><i className="cf-key cf-key--block" style={{ '--key': OPEN }} />Open<b>{fmt(open)}</b></span>
                      <span className="ea-tip-foot">Completion<b>{r.completionRate}%</b></span>
                    </span>
                  )}
                </span>
                <b className="ea-work-total">{fmt(r.totalAssigned)}</b>
              </li>
            );
          })}
        </ul>
        <div className="ea-work-axis" aria-hidden="true">{ticks.map(t => <span key={t} style={{ left: `${(t / max) * 100}%` }}>{fmt(t)}</span>)}</div>
      </div>
      {rows.length > shown.length && <p className="ea-note">{fmt(rows.length - shown.length)} more engineers in the table below</p>}
    </article>
  );
}

/** Secondary chart: speed (x) against completion rate (y), one dot per engineer. */
function SpeedScatter({ engineers }) {
  const [hover, setHover] = useState(null);
  const points = timed(engineers);
  const W = 400, H = 280, M = { t: 24, r: 16, b: 40, l: 40 };
  const iw = W - M.l - M.r, ih = H - M.t - M.b;
  const xTicks = axisTicks(Math.max(...points.map(p => p.avgResolutionTime), 1), { headroom: 1.1 });
  const maxX = xTicks[xTicks.length - 1];
  const x = h => M.l + (h / maxX) * iw;
  const y = r => M.t + ih - (r / 100) * ih;
  const medX = median(points.map(p => p.avgResolutionTime));
  const assigned = engineers.reduce((s, e) => s + e.totalAssigned, 0);
  const teamRate = pct(engineers.reduce((s, e) => s + e.completed, 0), assigned);
  const labelAll = points.length <= 10;
  const hovered = points.find(p => p.name === hover);
  const missing = engineers.length - points.length;
  return (
    <article className="cf-card ea-card">
      <header className="cf-card-head"><div><h3>Speed and completion</h3><p>Average time to complete against completion rate</p></div></header>
      {points.length === 0 ? <p className="cf-empty">No completed calls with timing in this period</p> : (
        <div className="ea-scatter">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Scatter of ${points.length} engineers. Team median ${formatHours(medX)}, team completion ${teamRate}%.`}>
            {[0, 25, 50, 75, 100].map(r => (
              <g key={r}>
                <line className="cf-grid" x1={M.l} x2={W - M.r} y1={y(r)} y2={y(r)} />
                <text className="cf-axis" x={M.l - 8} y={y(r) + 4} textAnchor="end">{r}%</text>
              </g>
            ))}
            {xTicks.map(t => <text key={t} className="cf-axis" x={x(t)} y={H - M.b + 18} textAnchor="middle">{axisHours(t)}</text>)}
            <text className="cf-axis ea-axis-title" x={W - M.r} y={H - 4} textAnchor="end">Avg time to complete →</text>
            <line className="ea-ref" x1={x(medX)} x2={x(medX)} y1={M.t} y2={M.t + ih} />
            <text className="ea-ref-label" x={x(medX) + 4} y={M.t - 8}>Median {formatHours(medX)}</text>
            <line className="ea-ref" x1={M.l} x2={W - M.r} y1={y(teamRate)} y2={y(teamRate)} />
            <text className="ea-ref-label" x={W - M.r} y={y(teamRate) - 6} textAnchor="end">Team {teamRate}%</text>
            <text className="ea-quadrant" x={M.l + 8} y={M.t + 14}>Faster, more completed</text>
            {points.map(p => {
              const cx = x(p.avgResolutionTime), cy = y(p.completionRate);
              const right = cx > M.l + iw * 0.7;
              const active = hover === p.name;
              return (
                <g key={p.name} className={`ea-dot ${hover && !active ? 'is-dim' : ''}`} tabIndex={0}
                  onMouseEnter={() => setHover(p.name)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.name)} onBlur={() => setHover(null)}
                  aria-label={`${p.name}: ${formatHours(p.avgResolutionTime)} average, ${p.completionRate}% completion`}>
                  <circle cx={cx} cy={cy} r={16} fill="transparent" />
                  <circle cx={cx} cy={cy} r={active ? 7 : 5.5} fill={OPEN} stroke="white" strokeWidth={2} />
                  {(labelAll || active) && <text className="ea-dot-label" x={right ? cx - 10 : cx + 10} y={cy + 4} textAnchor={right ? 'end' : 'start'}>{p.name}</text>}
                </g>
              );
            })}
            {hovered && (() => {
              const cx = x(hovered.avgResolutionTime), cy = y(hovered.completionRate);
              const tx = Math.min(Math.max(cx - 70, M.l), W - M.r - 140), ty = cy > M.t + 70 ? cy - 64 : cy + 14;
              return (
                <g className="ea-svg-tip" pointerEvents="none">
                  <rect x={tx} y={ty} width={140} height={50} rx={8} className="cf-tip" />
                  <text x={tx + 10} y={ty + 18} className="cf-tip-title">{hovered.name}</text>
                  <text x={tx + 10} y={ty + 36} className="cf-tip-row">{formatHours(hovered.avgResolutionTime)} avg · {hovered.completionRate}%</text>
                </g>
              );
            })()}
          </svg>
        </div>
      )}
      {missing > 0 && points.length > 0 && <p className="ea-note">{fmt(missing)} without timed completions not shown</p>}
    </article>
  );
}

/** Ranked list: average time to complete, fastest first, with a team-median marker. */
function ResolutionRank({ engineers }) {
  const rows = [...timed(engineers)].sort((a, b) => a.avgResolutionTime - b.avgResolutionTime);
  const max = Math.max(...rows.map(r => r.avgResolutionTime), 0) || 1;
  const med = median(rows.map(r => r.avgResolutionTime));
  return (
    <article className="cf-card ea-card">
      <header className="cf-card-head">
        <div><h3>Time to complete</h3><p>Average from assignment to completion · fastest first</p></div>
        {rows.length > 0 && <span className="cf-card-meta">Median {formatHours(med)}</span>}
      </header>
      {rows.length === 0 ? <p className="cf-empty">No timed completions in this period</p> : (
        <ul className="ea-rank">
          {rows.slice(0, 10).map(r => (
            <li key={r.name} title={`${r.name}: ${formatHours(r.avgResolutionTime)} across ${fmt(r.completed)} completed calls`}>
              <span className="ea-rank-name">{r.name}</span>
              <span className="ea-rank-track">
                <span className="ea-rank-fill" style={{ width: `${(r.avgResolutionTime / max) * 100}%` }} />
                <span className="ea-rank-median" style={{ left: `${(med / max) * 100}%` }} aria-hidden="true" />
              </span>
              <b>{formatHours(r.avgResolutionTime)}</b>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** Month buckets for the audit trail: records removed per month, calls and services stacked. */
export function CleanupChart({ callDeletes, serviceDeletes }) {
  const [hover, setHover] = useState(null);
  const months = useMemo(() => {
    const now = new Date();
    const list = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en-IN', { month: 'short' }), calls: 0, services: 0 };
    });
    const byKey = new Map(list.map(m => [m.key, m]));
    const add = (rows, field, count) => rows.forEach(row => {
      const d = new Date(row.deletedAt);
      const bucket = byKey.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (bucket) bucket[field] += Number(row[count]) || 0;
    });
    add(callDeletes, 'calls', 'callCount');
    add(serviceDeletes, 'services', 'serviceCount');
    return list;
  }, [callDeletes, serviceDeletes]);
  const max = niceCeil(Math.max(1, ...months.map(m => m.calls + m.services)));
  const totalRemoved = months.reduce((s, m) => s + m.calls + m.services, 0);
  return (
    <article className="cf-card ea-card ea-cleanup">
      <header className="cf-card-head">
        <div><h3>Cleanup activity</h3><p>Records removed per month · last 6 months · {fmt(totalRemoved)} total</p></div>
        <div className="cf-legend ea-legend">
          <span><i className="cf-key cf-key--block" style={{ '--key': OPEN }} />Calls</span>
          <span><i className="cf-key cf-key--block" style={{ '--key': DONE }} />Workshop</span>
        </div>
      </header>
      <div className="ea-columns" onMouseLeave={() => setHover(null)}>
        {months.map(m => {
          const sum = m.calls + m.services;
          return (
            <div key={m.key} className={`ea-col ${hover && hover !== m.key ? 'is-dim' : ''}`} tabIndex={0}
              onMouseEnter={() => setHover(m.key)} onFocus={() => setHover(m.key)} onBlur={() => setHover(null)}
              aria-label={`${m.label}: ${m.calls} calls and ${m.services} workshop records removed`}>
              <span className="ea-col-value">{sum > 0 ? fmt(sum) : ''}</span>
              <span className="ea-col-track">
                <span className="ea-col-stack" style={{ height: `${(sum / max) * 100}%` }}>
                  {m.services > 0 && <span style={{ flexGrow: m.services, background: DONE }} />}
                  {m.calls > 0 && <span style={{ flexGrow: m.calls, background: OPEN }} />}
                </span>
              </span>
              <span className="ea-col-label">{m.label}</span>
              {hover === m.key && sum > 0 && (
                <span className="ea-tip ea-tip--col" role="tooltip">
                  <strong>{m.label}</strong>
                  <span><i className="cf-key cf-key--block" style={{ '--key': OPEN }} />Calls<b>{fmt(m.calls)}</b></span>
                  <span><i className="cf-key cf-key--block" style={{ '--key': DONE }} />Workshop<b>{fmt(m.services)}</b></span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function EngineerCharts({ engineers, periodLabel = 'selected period' }) {
  if (!engineers.length) return null;
  return (
    <section className="ea-charts" aria-label="Engineer performance charts">
      <WorkloadChart engineers={engineers} periodLabel={periodLabel} />
      <SpeedScatter engineers={engineers} />
      <ResolutionRank engineers={engineers} />
    </section>
  );
}
