import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

/*
 * Service-calls overview: hero, KPI tiles, highlights, alerts, priorities and charts.
 * Every figure is computed from the caller's call list (the same scope the server returns
 * for this user); nothing here is invented or sampled.
 */

import { AGING_DAYS, DAY, fmt, startOfDay, dayKey, isoDate, pct, plural } from '../utils/serviceInsights';

const ICON_PATHS = {
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2',
  inbox: 'M4 13h4l2 3h4l2-3h4 M4 13l2-8h12l2 8v6H4v-6z',
  clock: 'M12 7v5l3 2 M12 21a9 9 0 100-18 9 9 0 000 18z',
  check: 'M5 12l5 5 9-10',
  user: 'M12 11a4 4 0 100-8 4 4 0 000 8z M4 21v-1a6 6 0 0112 0v1',
  visit: 'M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z M12 12a2 2 0 100-4 2 2 0 000 4z',
  doc: 'M8 3h8l4 4v14H4V3h4 M14 3v5h6 M8 13h8 M8 17h5',
  trend: 'M3 17l6-6 4 4 8-8 M15 7h6v6',
};
export function InsightIcon({ name }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON_PATHS[name]} /></svg>;
}

function series(calls, days, now = new Date()) {
  const today = startOfDay(now);
  const buckets = Array.from({ length: days }, (_, i) => { const date = new Date(today.getTime() - (days - 1 - i) * DAY); return { date, key: dayKey(date), received: 0, completed: 0 }; });
  const index = Object.fromEntries(buckets.map((b, i) => [b.key, i]));
  for (const c of calls) {
    const r = index[dayKey(c.createdAt)]; if (r !== undefined) buckets[r].received += 1;
    if (c.completedAt) { const k = index[dayKey(c.completedAt)]; if (k !== undefined) buckets[k].completed += 1; }
  }
  return buckets;
}

// Open backlog at the end of each day: created by then and not yet completed by then.
function backlogSeries(calls, days, now = new Date()) {
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => {
    const end = new Date(today.getTime() - (days - 2 - i) * DAY);
    return calls.filter(c => new Date(c.createdAt) < end && !(c.completedAt && new Date(c.completedAt) < end)).length;
  });
}

function Sparkline({ values, tone }) {
  if (!values.length) return null;
  const W = 100, H = 28, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i * W) / Math.max(1, values.length - 1), H - 3 - (v / max) * (H - 6)]);
  const line = smoothPath(pts);
  return <svg className={`cf-spark cf-tone-${tone}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
    <path d={`${line} L${W},${H} L0,${H} Z`} className="cf-spark-area" />
    <path d={line} className="cf-spark-line" vectorEffect="non-scaling-stroke" />
  </svg>;
}

// Smooth curve whose control points stay between neighbouring values, so it never dips below 0
// or peaks above a real data point.
function smoothPath(points) {
  if (points.length < 2) return '';
  const clamp = (v, a, b) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i - 1] || points[i]; const [x1, y1] = points[i]; const [x2, y2] = points[i + 1]; const [x3, y3] = points[i + 2] || points[i + 1];
    const c1y = clamp(y1 + (y2 - y0) / 6, y1, y2);
    const c2y = clamp(y2 - (y3 - y1) / 6, y1, y2);
    d += ` C${x1 + (x2 - x0) / 6},${c1y} ${x2 - (x3 - x1) / 6},${c2y} ${x2},${y2}`;
  }
  return d;
}

function ActivityChart({ calls }) {
  const [days, setDays] = useState(14);
  const [hover, setHover] = useState(null);
  const data = useMemo(() => series(calls, days), [calls, days]);
  const W = 640, H = 220, L = 34, R = 12, T = 14, B = 28;
  const max = Math.max(4, ...data.map(d => Math.max(d.received, d.completed)));
  const step = Math.ceil(max / 4);
  const top = step * 4;
  const x = i => L + (i * (W - L - R)) / Math.max(1, data.length - 1);
  const y = v => T + (H - T - B) * (1 - v / top);
  const pts = key => data.map((d, i) => [x(i), y(d[key])]);
  const received = pts('received'), done = pts('completed');
  const area = `${smoothPath(received)} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const labelEvery = days > 14 ? 5 : days > 7 ? 2 : 1;
  const totals = data.reduce((acc, d) => ({ received: acc.received + d.received, completed: acc.completed + d.completed }), { received: 0, completed: 0 });
  return <article className="cf-card cf-chart-card">
    <header className="cf-card-head">
      <div><h3>Service activity</h3><p>Calls received vs completed per day</p></div>
      <div className="cf-legend"><span className="cf-dot cf-dot--brand" />Received<span className="cf-dot cf-dot--teal" />Completed
        <select aria-label="Activity range" value={days} onChange={e => setDays(Number(e.target.value))} className="cf-pill-select">
          <option value={7}>Past 7 days</option><option value={14}>Past 14 days</option><option value={30}>Past 30 days</option>
        </select>
      </div>
    </header>
    <div className="cf-chart-totals"><span><b>{fmt(totals.received)}</b> received</span><span><b>{fmt(totals.completed)}</b> completed</span></div>
    <svg className="cf-line-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Received ${totals.received}, completed ${totals.completed} over ${days} days`}
      onMouseLeave={() => setHover(null)}
      onMouseMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const px = ((event.clientX - box.left) / box.width) * W;
        const index = Math.round(((px - L) / (W - L - R)) * (data.length - 1));
        setHover(index >= 0 && index < data.length ? index : null);
      }}>
      <defs><linearGradient id="cf-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="rgb(var(--crm-primary))" stopOpacity=".22" /><stop offset="100%" stopColor="rgb(var(--crm-primary))" stopOpacity="0" /></linearGradient></defs>
      {[0, 1, 2, 3, 4].map(i => <g key={i}><line x1={L} x2={W - R} y1={y(i * step)} y2={y(i * step)} className="cf-grid" /><text x={L - 8} y={y(i * step) + 4} textAnchor="end" className="cf-axis">{i * step}</text></g>)}
      <path d={area} fill="url(#cf-area)" />
      <path d={smoothPath(received)} className="cf-line cf-line--brand" />
      <path d={smoothPath(done)} className="cf-line cf-line--teal" />
      {received.map(([px, py], i) => <circle key={`r${i}`} cx={px} cy={py} r="3" className="cf-point cf-point--brand"><title>{`${data[i].date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}: ${data[i].received} received, ${data[i].completed} completed`}</title></circle>)}
      {done.map(([px, py], i) => <circle key={`c${i}`} cx={px} cy={py} r="3" className="cf-point cf-point--teal" />)}
      {data.map((d, i) => (i % labelEvery === 0 || i === data.length - 1) && <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" className="cf-axis">{d.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</text>)}
      {hover !== null && (() => {
        const d = data[hover]; const hx = x(hover); const boxW = 124; const bx = Math.min(Math.max(hx - boxW / 2, L), W - R - boxW);
        return <g className="cf-hover" pointerEvents="none">
          <line x1={hx} x2={hx} y1={T} y2={y(0)} className="cf-hover-guide" />
          <circle cx={hx} cy={y(d.received)} r="5" className="cf-point cf-point--brand" />
          <circle cx={hx} cy={y(d.completed)} r="5" className="cf-point cf-point--teal" />
          <rect x={bx} y={T} width={boxW} height="54" rx="8" className="cf-tip" />
          <text x={bx + 10} y={T + 17} className="cf-tip-title">{d.date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</text>
          <text x={bx + 10} y={T + 33} className="cf-tip-row">● {d.received} received</text>
          <text x={bx + 10} y={T + 47} className="cf-tip-row cf-tip-row--teal">● {d.completed} completed</text>
        </g>;
      })()}
    </svg>
  </article>;
}

function Distribution({ insights, onFilter }) {
  const parts = [
    { label: 'Unassigned', value: insights.unassigned.length, tone: 'warning', action: { tab: 'PENDING' } },
    { label: 'With engineer', value: insights.assignedOpen.length - insights.visited.length, tone: 'brand', action: { tab: 'ASSIGNED_AND_PENDING' } },
    { label: 'Visited', value: insights.visited.length, tone: 'violet', action: { status: 'VISITED' } },
    { label: 'Completed', value: insights.completed.length, tone: 'teal', action: { tab: 'COMPLETED' } },
  ];
  const total = parts.reduce((s, p) => s + p.value, 0);
  const [active, setActive] = useState(null);
  const focus = parts.find(p => p.label === active);
  const R = 52, C = 2 * Math.PI * R, GAP = total > 0 && parts.filter(p => p.value > 0).length > 1 ? 1.5 : 0;
  let offset = 0;
  return <article className="cf-card cf-donut-card">
    <header className="cf-card-head"><div><h3>Call distribution</h3><p>Where every call stands · click to filter</p></div></header>
    <div className="cf-donut-body">
      <svg viewBox="0 0 140 140" className={`cf-donut ${active ? 'has-focus' : ''}`} role="img" aria-label={parts.map(p => `${p.label} ${p.value}`).join(', ')}>
        <circle cx="70" cy="70" r={R} className="cf-donut-track" />
        {total > 0 && parts.map(p => { const len = (p.value / total) * C; const el = p.value > 0 && <circle key={p.label} cx="70" cy="70" r={R} className={`cf-donut-seg cf-tone-${p.tone} ${active === p.label ? 'is-active' : ''}`} strokeDasharray={`${Math.max(0, len - GAP)} ${C - Math.max(0, len - GAP)}`} strokeDashoffset={-offset} onMouseEnter={() => setActive(p.label)} onMouseLeave={() => setActive(null)} onClick={() => onFilter(p.action)} />; offset += len; return el; })}
        <circle cx="70" cy="70" r="38" className="cf-donut-inner" />
        <text x="70" y="68" textAnchor="middle" className="cf-donut-total">{fmt(focus ? focus.value : total)}</text>
        <text x="70" y="85" textAnchor="middle" className="cf-donut-label">{focus ? focus.label : 'Total calls'}</text>
      </svg>
      <ul className="cf-donut-legend">
        {parts.map(p => <li key={p.label}><button type="button" className={active === p.label ? 'is-active' : ''} onMouseEnter={() => setActive(p.label)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(p.label)} onBlur={() => setActive(null)} onClick={() => onFilter(p.action)}><span className={`cf-dot cf-tone-${p.tone}`} />{p.label}<b>{fmt(p.value)}</b><small>{pct(p.value, total)}%</small></button></li>)}
      </ul>
    </div>
  </article>;
}

function BarList({ title, subtitle, rows, empty, tone = 'brand' }) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  const sum = rows.reduce((s, r) => s + r[1], 0);
  return <article className="cf-card">
    <header className="cf-card-head"><div><h3>{title}</h3><p>{subtitle}</p></div>{rows.length > 0 && <span className="cf-card-meta">{fmt(sum)} total</span>}</header>
    {rows.length === 0 ? <p className="cf-empty">{empty}</p> : <ul className="cf-bars">
      {rows.slice(0, 6).map(([name, value], n) => <li key={name}>
        <span className={`cf-bar-avatar ${n === 0 ? `cf-tone-${tone} is-top` : ''}`}>{name.slice(0, 1).toUpperCase()}</span>
        <span className="cf-bar-name" title={name}>{name}</span>
        <span className="cf-bar-track"><span className={`cf-bar-fill cf-tone-${tone}`} style={{ width: `${(value / max) * 100}%` }} /></span>
        <b>{fmt(value)}<small>{pct(value, sum)}%</small></b>
      </li>)}
    </ul>}
  </article>;
}

/** Top half of the page: navy hero, KPI tiles, highlights and alerts. */
export function ServiceOverview({ insights, counters, loading, canSeeChallans, calls = [] }) {
  const i = insights;
  const spark = useMemo(() => {
    const days = series(calls, 14);
    let running = 0;
    return {
      total: days.map(d => (running += d.received)),
      received: days.map(d => d.received),
      backlog: backlogSeries(calls, 14),
      completed: days.map(d => d.completed),
    };
  }, [calls]);
  const skeleton = <ul className="cf-skeleton" aria-hidden="true">{[86, 72, 90, 64].map(w => <li key={w} style={{ width: `${w}%` }} />)}</ul>;
  const today = counters.today ?? i.todayCalls.length;
  const delta = i.todayCalls.length - i.yesterdayCalls.length;
  const completionRate = pct(counters.completed, counters.total);
  const highlights = [
    `${plural(i.todayCalls.length, 'call')} logged today${i.yesterdayCalls.length ? `, ${fmt(i.yesterdayCalls.length)} yesterday` : ''}.`,
    `${plural(i.completedWeek.length, 'call')} completed in the last 7 days against ${fmt(i.receivedWeek.length)} received.`,
    i.closers[0] ? `${i.closers[0][0]} closed the most this week (${fmt(i.closers[0][1])}).` : 'No calls were closed in the last 7 days.',
    i.categoriesWeek[0] ? `Busiest category this week: ${i.categoriesWeek[0][0]} (${fmt(i.categoriesWeek[0][1])}).` : null,
    i.avgResolution !== null ? `Average time to complete a call: ${i.avgResolution < 1 ? 'under a day' : `${i.avgResolution.toFixed(1)} days`}.` : null,
  ].filter(Boolean);
  const alerts = [
    i.aging.length ? `${plural(i.aging.length, 'open call')} ${i.aging.length === 1 ? 'is' : 'are'} ${AGING_DAYS}+ days old.` : null,
    i.unassigned.length ? `${plural(i.unassigned.length, 'call')} waiting for an engineer.` : null,
    i.oldestOpen && i.oldestDays >= AGING_DAYS ? `Oldest open call is ${fmt(i.oldestDays)} days old: ${i.oldestOpen.customerName}.` : null,
    canSeeChallans && i.dcPending.length ? `${plural(i.dcPending.length, 'challan')} still pending after completion.` : null,
    i.repeat.length ? `${plural(i.repeat.length, 'open call')} from customers who called more than once.` : null,
  ].filter(Boolean);
  return <section className="cf-overview" aria-label="Service overview">
    <div className="cf-hero">
      <span className="cf-hero-kicker">OPEN SERVICE WORK</span>
      <strong className="cf-hero-value">{fmt(counters.pending)}</strong>
      <span className={`cf-chip ${delta >= 0 ? 'cf-chip--up' : 'cf-chip--down'}`}>{delta >= 0 ? '▲' : '▼'} {fmt(Math.abs(delta))} vs yesterday</span>
      <p>{counters.pending ? `${pct(i.unassigned.length, i.open.length)}% of open calls have no engineer yet and ${fmt(i.aging.length)} ${i.aging.length === 1 ? 'is' : 'are'} older than ${AGING_DAYS} days.` : 'Nothing open right now. Every call is completed.'}</p>
      <div className="cf-hero-minis">
        <div><b>{fmt(counters.total)}</b><span>Total</span></div>
        <div><b>{fmt(today)}</b><span>Today</span></div>
        <div><b>{fmt(counters.completed)}</b><span>Completed</span></div>
      </div>
    </div>
    <div className="cf-kpis">
      <div className="cf-kpi cf-tone-brand"><div className="cf-kpi-top"><span className="cf-kpi-icon"><InsightIcon name="phone" /></span><small className="cf-kpi-note">14 days</small></div><b>{fmt(counters.total)}</b><span>Total calls</span><Sparkline values={spark.total} tone="brand" /></div>
      <div className="cf-kpi cf-tone-blue"><div className="cf-kpi-top"><span className="cf-kpi-icon"><InsightIcon name="inbox" /></span><em className={delta >= 0 ? 'is-up' : 'is-down'}>{delta >= 0 ? '▲' : '▼'} {fmt(Math.abs(delta))}</em></div><b>{fmt(today)}</b><span>Today's inflow</span><Sparkline values={spark.received} tone="blue" /></div>
      <div className="cf-kpi cf-tone-warning"><div className="cf-kpi-top"><span className="cf-kpi-icon"><InsightIcon name="clock" /></span>{i.aging.length > 0 && <em className="is-alert">Attention</em>}</div><b className="is-warning">{fmt(counters.pending)}</b><span>Pending / open</span><Sparkline values={spark.backlog} tone="warning" /></div>
      <div className="cf-kpi cf-tone-teal"><div className="cf-kpi-top"><span className="cf-kpi-icon"><InsightIcon name="check" /></span><em className="is-up">{completionRate}%</em></div><b className="is-teal">{fmt(counters.completed)}</b><span>Completed</span><Sparkline values={spark.completed} tone="teal" /></div>
    </div>
    <div className="cf-highlights cf-card">
      <h3><span className="cf-heading-icon cf-tone-teal"><InsightIcon name="trend" /></span>Today's highlights</h3>
      {loading ? skeleton : <ul>{highlights.map((text, n) => <li key={n}><span className={`cf-dot ${n % 2 ? 'cf-dot--brand' : 'cf-dot--teal'}`} />{text}</li>)}</ul>}
    </div>
    <div className={`cf-alerts ${alerts.length ? '' : 'is-clear'}`}>
      <h3><span className="cf-heading-icon"><InsightIcon name={alerts.length ? 'clock' : 'check'} /></span>{alerts.length ? 'Needs attention' : 'All clear'}{alerts.length > 0 && <span className="cf-alert-count">{alerts.length}</span>}</h3>
      {loading ? skeleton : alerts.length ? <ul>{alerts.map((text, n) => <li key={n}><span className="cf-dot cf-dot--danger" />{text}</li>)}</ul> : <p>No aging or unassigned calls. Nice work.</p>}
    </div>
  </section>;
}

/** "Today's priorities": each tile counts something actionable and applies the matching queue filter. */
export function ServicePriorities({ insights, onFilter, canSeeChallans, canAssign }) {
  const todayIso = isoDate(new Date());
  const agingEnd = isoDate(new Date(insights.agingCutoff.getTime() - DAY));
  const tiles = [
    canAssign && { label: 'Awaiting assignment', value: insights.unassigned.length, unit: 'calls', tone: 'warning', cta: 'Assign', action: { tab: 'PENDING' } },
    { label: `Stuck ${AGING_DAYS}+ days`, value: insights.agingAssigned.length, unit: 'calls', tone: 'danger', cta: 'Review', action: { tab: 'ASSIGNED_AND_PENDING', date: { type: 'createdAt', start: '2000-01-01', end: agingEnd }, sort: { key: 'date', direction: 'asc' } } },
    { label: 'Visited, not closed', value: insights.visited.length, unit: 'calls', tone: 'violet', cta: 'Complete', action: { status: 'VISITED' } },
    { label: 'Logged today', value: insights.todayCalls.length, unit: 'new', tone: 'brand', cta: 'View', action: { date: { type: 'createdAt', start: todayIso, end: todayIso } } },
    { label: 'Completed today', value: insights.completedToday.length, unit: 'closed', tone: 'teal', cta: 'View log', action: { tab: 'COMPLETED', date: { type: 'completedAt', start: todayIso, end: todayIso } } },
    canSeeChallans && { label: 'Challans pending', value: insights.dcPending.length, unit: 'open', tone: 'blue', cta: 'Open challans', to: '/dc' },
  ].filter(Boolean);
  const actionable = tiles.filter(t => t.value > 0 && ['warning', 'danger', 'violet', 'blue'].includes(t.tone)).length;
  return <section className="cf-section" aria-label="Today's priorities">
    <div className="cf-section-head"><h2>Today's <em>priorities</em></h2><span className="cf-badge">{plural(actionable, 'action item')}</span></div>
    <div className="cf-priorities">
      {tiles.map(t => <div key={t.label} className={`cf-card cf-priority cf-tone-${t.tone} ${t.value > 0 ? 'has-items' : 'is-zero'}`}>
        <div className="cf-priority-top"><span>{t.label}</span><span className={`cf-dot cf-tone-${t.tone}`} /></div>
        <div className={`cf-priority-value cf-text-${t.tone}`}><b>{fmt(t.value)}</b><small>{t.unit}</small></div>
        {t.to ? <Link to={t.to} className="cf-priority-cta">{t.cta}<span aria-hidden="true">→</span></Link> : <button type="button" className="cf-priority-cta" onClick={() => onFilter(t.action)}>{t.cta}<span aria-hidden="true">→</span></button>}
      </div>)}
    </div>
  </section>;
}

/** Charts and breakdowns. */
export function ServiceAnalytics({ insights, calls, onFilter, updatedAt }) {
  const timeline = [
    { icon: 'inbox', tone: 'brand', title: 'Calls received', detail: 'New service calls, last 7 days', value: insights.receivedWeek.length },
    { icon: 'check', tone: 'teal', title: 'Calls completed', detail: 'Closed by engineers, last 7 days', value: insights.completedWeek.length },
    { icon: 'visit', tone: 'violet', title: 'Visited, awaiting completion', detail: 'Engineer visited, work still open', value: insights.visited.length },
    { icon: 'clock', tone: 'danger', title: `Open ${AGING_DAYS}+ days`, detail: `${fmt(insights.agingUnassigned.length)} of them still unassigned`, value: insights.aging.length },
    { icon: 'user', tone: 'warning', title: 'Repeat callers', detail: 'Open calls from customers who called again', value: insights.repeat.length },
  ];
  return <>
    <section className="cf-section" aria-label="Service intelligence">
      <div className="cf-section-head"><h2>Service <em>intelligence</em></h2><span className="cf-badge">{plural(insights.open.length, 'open call')}</span>{updatedAt && <span className="cf-updated"><i aria-hidden="true" />Live · updated {updatedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>}</div>
      <div className="cf-grid-2">
        <Distribution insights={insights} onFilter={onFilter} />
        <ActivityChart calls={calls} />
      </div>
      <div className="cf-grid-2">
        <BarList title="Engineer workload" subtitle="Open calls assigned to each engineer" rows={insights.workload} empty="No open calls are assigned right now." />
        <BarList title="Top categories" subtitle="All calls by category" rows={insights.categoriesAll} empty="No calls recorded yet." tone="teal" />
      </div>
    </section>
    <section className="cf-section" aria-label="Service health timeline">
      <div className="cf-section-head"><h2>Service <em>health</em></h2><span className="cf-badge">Last 7 days</span></div>
      <ul className="cf-card cf-timeline">
        {timeline.map(row => <li key={row.title} className={`cf-tone-${row.tone}`}><span className="cf-kpi-icon cf-timeline-node"><InsightIcon name={row.icon} /></span><div><b>{row.title}</b><span>{row.detail}</span></div><strong className={`cf-text-${row.tone}`}>{fmt(row.value)}</strong></li>)}
      </ul>
    </section>
  </>;
}
