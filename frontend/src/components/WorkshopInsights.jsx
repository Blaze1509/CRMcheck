import { useEffect, useMemo, useRef, useState } from 'react';
import { useInsightMotion } from '../hooks/useMotion';
import useCarryInServiceStore from '../store/carryInServiceStore';

// Workshop analytics row: 7-day activity with headline numbers (left) and the repair-status
// donut with pickup waiting times (right). Status counts come from the page; activity and
// waiting times are loaded once per change in those counts.
const STAGES = [
  { status: 'PENDING', label: 'In repair', color: 'rgb(15 23 42)' },
  { status: 'COMPLETED_NOT_COLLECTED', label: 'Ready for pickup', color: 'rgb(47 91 234)' },
  { status: 'COMPLETED_AND_COLLECTED', label: 'Delivered', color: 'rgb(196 192 180)' },
];
const DAY = 86400000;
const dayKey = value => { const d = new Date(value); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const daysSince = value => (value ? Math.floor((Date.now() - new Date(value).getTime()) / DAY) : 0);
const duration = hours => (hours == null ? '—' : hours < 24 ? `${Math.max(1, Math.round(hours))} h` : `${(hours / 24).toFixed(1)} d`);
const pct = (value, total) => (total ? Math.round((value / total) * 100) : 0);

function useWorkshopInsights(refreshKey) {
  const fetchWorkshopInsights = useCarryInServiceStore(state => state.fetchWorkshopInsights);
  const [state, setState] = useState({ data: null, failed: false });
  useEffect(() => {
    // No key until the page's counts arrive; reading before then would be repeated as soon as they do.
    if (!refreshKey) return undefined;
    let live = true;
    fetchWorkshopInsights(7)
      .then(data => live && setState({ data, failed: false }))
      .catch(() => live && setState(prev => ({ ...prev, failed: true })));
    return () => { live = false; };
  }, [fetchWorkshopInsights, refreshKey]);
  return state;
}

function Activity({ data }) {
  const view = useMemo(() => {
    if (!data) return null;
    const days = Array.from({ length: data.days }, (_, n) => new Date(data.from.getTime() + n * DAY));
    const count = (rows, field) => rows.reduce((map, row) => { const key = dayKey(row[field]); map[key] = (map[key] || 0) + 1; return map; }, {});
    const received = count(data.received, 'createdAt');
    const completed = count(data.completed, 'completedAt');
    const series = days.map(day => ({ day, received: received[dayKey(day)] || 0, completed: completed[dayKey(day)] || 0 }));
    const spans = data.completed.filter(row => row.createdAt && row.completedAt).map(row => (new Date(row.completedAt) - new Date(row.createdAt)) / 3600000);
    return {
      series,
      max: Math.max(1, ...series.map(s => Math.max(s.received, s.completed))) * 1.12,
      received: data.received.length,
      completed: data.completed.length,
      turnaround: spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length : null,
    };
  }, [data]);

  return <article className="cf-card ws-activity">
    <header className="cf-card-head">
      <div><h3>Workshop activity</h3><p>Last 7 days · tickets received and repaired</p></div>
      <div className="ws-legend"><span><i className="is-received" />Received</span><span><i className="is-completed" />Repaired</span></div>
    </header>
    <dl className="ws-stats">
      <div><dt>Received</dt><dd>{view ? view.received : '—'}</dd></div>
      <div><dt>Repaired</dt><dd>{view ? view.completed : '—'}</dd></div>
      <div><dt>Avg. repair time</dt><dd>{view ? duration(view.turnaround) : '—'}</dd></div>
    </dl>
    <div className="ws-chart" role="img" aria-label={view ? view.series.map(s => `${s.day.toDateString()}: ${s.received} received, ${s.completed} repaired`).join('; ') : 'Loading'}>
      {(view?.series || Array.from({ length: 7 }, (_, n) => ({ day: new Date(Date.now() - (6 - n) * DAY), received: 0, completed: 0 }))).map((s, n, all) => (
        <div key={n} className={`ws-chart-day ${n === all.length - 1 ? 'is-today' : ''}`}>
          <div className="ws-chart-bars">
            <span className="is-received" style={{ height: `${view ? (s.received / view.max) * 100 : 0}%` }} data-value={s.received || ''} />
            <span className="is-completed" style={{ height: `${view ? (s.completed / view.max) * 100 : 0}%` }} data-value={s.completed || ''} />
          </div>
          <small>{n === all.length - 1 ? 'Today' : s.day.toLocaleDateString('en-IN', { weekday: 'short' })}<em>{s.day.getDate()}</em></small>
        </div>
      ))}
    </div>
  </article>;
}

function Status({ counts, activeStatus, onFilterStatus, waiting }) {
  const parts = STAGES.map(stage => ({ ...stage, value: counts?.[stage.status] || 0 }));
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const [hover, setHover] = useState(null);
  const focus = parts.find(p => p.status === (hover || (activeStatus !== 'ALL_STATUS' ? activeStatus : null)));
  const R = 52, C = 2 * Math.PI * R, GAP = parts.filter(p => p.value > 0).length > 1 ? 2 : 0;
  let offset = 0;
  const buckets = [['0–1 days', w => w <= 1], ['2–4 days', w => w >= 2 && w <= 4], ['5+ days', w => w >= 5]]
    .map(([label, test]) => [label, waiting ? waiting.filter(row => test(daysSince(row.completedAt))).length : 0]);
  const waitingTotal = waiting?.length || 0;

  return <article className="cf-card ws-status">
    <header className="cf-card-head"><div><h3>Repair status</h3><p>All carry-in tickets · select a stage</p></div></header>
    <div className="ws-status-body">
      <svg viewBox="0 0 140 140" className="ws-donut" role="img" aria-label={parts.map(p => `${p.label} ${p.value}`).join(', ')}>
        <circle cx="70" cy="70" r={R} className="ws-donut-track" />
        {total > 0 && parts.map(p => {
          const len = (p.value / total) * C;
          const el = p.value > 0 && <circle key={p.status} cx="70" cy="70" r={R} className={`ws-donut-seg ${focus && focus.status !== p.status ? 'is-dim' : ''}`} style={{ stroke: p.color }}
            strokeDasharray={`${Math.max(0, len - GAP)} ${C - Math.max(0, len - GAP)}`} strokeDashoffset={-offset}
            onMouseEnter={() => setHover(p.status)} onMouseLeave={() => setHover(null)} onClick={() => onFilterStatus(activeStatus === p.status ? 'ALL_STATUS' : p.status)} />;
          offset += len;
          return el;
        })}
        <text x="70" y="70" textAnchor="middle" className="ws-donut-total">{focus ? focus.value : total}</text>
        <text x="70" y="88" textAnchor="middle" className="ws-donut-label">{focus ? focus.label : 'Tickets'}</text>
      </svg>
      <ul className="ws-status-legend">
        {parts.map(p => <li key={p.status}>
          <button type="button" aria-pressed={activeStatus === p.status} onMouseEnter={() => setHover(p.status)} onMouseLeave={() => setHover(null)}
            onClick={() => onFilterStatus(activeStatus === p.status ? 'ALL_STATUS' : p.status)}>
            <i style={{ background: p.color }} />{p.label}<b>{p.value}</b><small>{pct(p.value, total)}%</small>
          </button>
        </li>)}
      </ul>
    </div>
    <div className="ws-waiting">
      <div className="ws-waiting-head"><span>Pickup waiting time</span><small>{waitingTotal} {waitingTotal === 1 ? 'device' : 'devices'} since repair</small></div>
      <div className="ws-waiting-bar" aria-hidden="true">
        {waitingTotal === 0 ? <span className="is-empty" /> : buckets.map(([label, value], n) => value > 0 && <span key={label} className={`is-${n}`} style={{ flexGrow: value }} />)}
      </div>
      <ul>{buckets.map(([label, value], n) => <li key={label}><i className={`is-${n}`} />{label}<b>{value}</b></li>)}</ul>
    </div>
  </article>;
}

export default function WorkshopInsights({ counts, activeStatus, onFilterStatus, onReviewPickups }) {
  const refreshKey = counts ? `${counts.ALL}-${counts.PENDING}-${counts.COMPLETED_NOT_COLLECTED}-${counts.COMPLETED_AND_COLLECTED}` : '';
  const { data, failed } = useWorkshopInsights(refreshKey);
  const late = data ? data.waiting.filter(row => daysSince(row.completedAt) >= 3).length : 0;
  const ready = counts?.COMPLETED_NOT_COLLECTED || 0;
  const rootRef = useRef(null);
  useInsightMotion(rootRef, Boolean(data));

  return <div ref={rootRef} className={`cf-motion-root ${data ? '' : 'is-loading'}`}>
    <section className="ws-insights" aria-label="Workshop insights">
      <Activity data={data} />
      <Status counts={counts} activeStatus={activeStatus} onFilterStatus={onFilterStatus} waiting={data?.waiting} />
    </section>
    {failed && <p className="ws-insights-error">Workshop charts could not be loaded. The queue below is up to date.</p>}
    {ready > 0 && (
      <div className={`cf-followup ${late > 0 ? 'is-late' : ''}`} role="status">
        <span className="cf-followup-icon" aria-hidden="true">
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" d="M12 7v5l3 2" /></svg>
        </span>
        <div>
          <strong>Pickup follow-up</strong>
          <span>{late > 0 ? `${late} waiting 3+ days · ` : ''}{ready} ready for pickup · {counts?.PENDING || 0} in repair</span>
        </div>
        <button type="button" className="cf-btn cf-btn--ghost" onClick={onReviewPickups}>Review pickups</button>
      </div>
    )}
  </div>;
}
