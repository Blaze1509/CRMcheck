import { useMemo, useState } from 'react';

const OPEN = 'rgb(var(--crm-primary))';
const DONE = 'rgb(var(--crm-sidebar))';
const fmt = value => Math.round(Number(value) || 0).toLocaleString('en-IN');

/** Round an axis maximum up to 1, 2, 2.5 or 5 × 10ⁿ so ticks land on readable numbers. */
const niceCeil = value => {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * pow >= value) return step * pow;
  return 10 * pow;
};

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
