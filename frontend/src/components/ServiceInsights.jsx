import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

/*
 * Service-calls overview: hero, KPI tiles, highlights, alerts, priorities and charts.
 * Every figure is computed from the caller's call list (the same scope the server returns
 * for this user); nothing here is invented or sampled.
 */

import { AGING_DAYS, DAY, fmt, startOfDay, dayKey, isoDate, pct, plural } from '../utils/serviceInsights';
import '../styles/service-overview.css';

const ICON_PATHS = {
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2',
  inbox: 'M4 13h4l2 3h4l2-3h4 M4 13l2-8h12l2 8v6H4v-6z',
  clock: 'M12 7v5l3 2 M12 21a9 9 0 100-18 9 9 0 000 18z',
  check: 'M5 12l5 5 9-10',
  user: 'M12 11a4 4 0 100-8 4 4 0 000 8z M4 21v-1a6 6 0 0112 0v1',
  visit: 'M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z M12 12a2 2 0 100-4 2 2 0 000 4z',
  doc: 'M8 3h8l4 4v14H4V3h4 M14 3v5h6 M8 13h8 M8 17h5',
  trend: 'M3 17l6-6 4 4 8-8 M15 7h6v6',
  categories: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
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

const SERIES = { received: '#2F5BEA', completed: '#0E9F86' };
const shortDate = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function ActivityChart({ calls }) {
  const [days, setDays] = useState(14);
  const [hover, setHover] = useState(null);
  const data = useMemo(() => series(calls, days), [calls, days]);
  const W = 640, H = 220, L = 34, R = 40, T = 14, B = 28;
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
  const last = data[data.length - 1];
  const lastI = data.length - 1;
  // End labels only when the two line ends sit apart; otherwise the legend and tooltip carry them.
  const endsApart = last && Math.abs(y(last.received) - y(last.completed)) >= 14;
  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const index = Math.round(((px - L) / (W - L - R)) * (data.length - 1));
    setHover(index >= 0 && index < data.length ? index : null);
  };
  return <article className="cf-card cf-chart-card">
    <header className="cf-card-head">
      <div><h3>Service activity</h3><p>Calls received vs completed per day</p></div>
      <div className="cf-legend">
        <span className="cf-key" style={{ '--key': SERIES.received }} />Received
        <span className="cf-key" style={{ '--key': SERIES.completed }} />Completed
        <select aria-label="Activity range" value={days} onChange={e => setDays(Number(e.target.value))} className="cf-pill-select">
          <option value={7}>Past 7 days</option><option value={14}>Past 14 days</option><option value={30}>Past 30 days</option>
        </select>
      </div>
    </header>
    <div className="cf-chart-totals"><span><b>{fmt(totals.received)}</b> received</span><span><b>{fmt(totals.completed)}</b> completed</span></div>
    <svg className="cf-line-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Received ${totals.received}, completed ${totals.completed} over the past ${days} days`}
      onMouseLeave={() => setHover(null)} onMouseMove={pick}>
      {[0, 1, 2, 3, 4].map(i => <g key={i}><line x1={L} x2={W - R} y1={y(i * step)} y2={y(i * step)} className="cf-grid" /><text x={L - 8} y={y(i * step) + 4} textAnchor="end" className="cf-axis">{i * step}</text></g>)}
      <path d={area} className="cf-area" style={{ fill: SERIES.received }} />
      <path d={smoothPath(received)} className="cf-line" style={{ stroke: SERIES.received }} />
      <path d={smoothPath(done)} className="cf-line" style={{ stroke: SERIES.completed }} />
      {last && <>
        <circle cx={x(lastI)} cy={y(last.received)} r="4" className="cf-point" style={{ fill: SERIES.received }} />
        <circle cx={x(lastI)} cy={y(last.completed)} r="4" className="cf-point" style={{ fill: SERIES.completed }} />
        {endsApart && <>
          <text x={x(lastI) + 10} y={y(last.received) + 4} className="cf-end-label">{fmt(last.received)}</text>
          <text x={x(lastI) + 10} y={y(last.completed) + 4} className="cf-end-label">{fmt(last.completed)}</text>
        </>}
      </>}
      {data.map((d, i) => (i % labelEvery === 0 || i === lastI) && <text key={d.key} x={x(i)} y={H - 8} textAnchor="middle" className="cf-axis">{shortDate(d.date)}</text>)}
      {hover !== null && (() => {
        const d = data[hover]; const hx = x(hover); const boxW = 132; const bx = Math.min(Math.max(hx - boxW / 2, L), W - R - boxW);
        return <g className="cf-hover" pointerEvents="none">
          <line x1={hx} x2={hx} y1={T} y2={y(0)} className="cf-hover-guide" />
          <circle cx={hx} cy={y(d.received)} r="5" className="cf-point" style={{ fill: SERIES.received }} />
          <circle cx={hx} cy={y(d.completed)} r="5" className="cf-point" style={{ fill: SERIES.completed }} />
          <rect x={bx} y={T} width={boxW} height="58" rx="8" className="cf-tip" />
          <text x={bx + 12} y={T + 18} className="cf-tip-title">{d.date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</text>
          <circle cx={bx + 16} cy={T + 32} r="4" style={{ fill: SERIES.received }} /><text x={bx + 26} y={T + 36} className="cf-tip-row">{d.received} received</text>
          <circle cx={bx + 16} cy={T + 46} r="4" style={{ fill: SERIES.completed }} /><text x={bx + 26} y={T + 50} className="cf-tip-row">{d.completed} completed</text>
        </g>;
      })()}
    </svg>
    <table className="sr-only">
      <caption>Calls received and completed per day, past {days} days</caption>
      <thead><tr><th scope="col">Date</th><th scope="col">Received</th><th scope="col">Completed</th></tr></thead>
      <tbody>{data.map(d => <tr key={d.key}><th scope="row">{shortDate(d.date)}</th><td>{d.received}</td><td>{d.completed}</td></tr>)}</tbody>
    </table>
  </article>;
}

// Workflow stages in order, one cobalt ramp from dark (needs action) to light (done).
const STAGES = [
  { key: 'unassigned', label: 'Unassigned', fill: '#1E3A9E', ink: 'white', action: { tab: 'PENDING' } },
  { key: 'engineer', label: 'With engineer', fill: '#2F5BEA', ink: 'white', action: { tab: 'ASSIGNED_AND_PENDING', status: 'ASSIGNED' } },
  { key: 'visited', label: 'Visited', fill: '#6684EA', ink: 'white', action: { status: 'VISITED' } },
  { key: 'completed', label: 'Completed', fill: '#9AAEF0', ink: 'rgb(15 23 42)', action: { tab: 'COMPLETED' } },
];

function Distribution({ insights, onFilter }) {
  const values = {
    unassigned: insights.unassigned.length,
    engineer: insights.assignedOpen.length - insights.visited.length,
    visited: insights.visited.length,
    completed: insights.completed.length,
  };
  const parts = STAGES.map(s => ({ ...s, value: Math.max(0, values[s.key]) }));
  const total = parts.reduce((s, p) => s + p.value, 0);
  const [active, setActive] = useState(null);
  const open = total - values.completed;
  return <article className="cf-card cf-donut-card cf-split-card">
    <header className="cf-card-head"><div><h3>Call distribution</h3><p>Where every call stands · click to filter</p></div></header>
    <div className="cf-split-figure"><b>{fmt(total)}</b><span>calls · {fmt(open)} still open</span></div>
    <div className={`cf-split ${active ? 'has-focus' : ''}`} role="group" aria-label={parts.map(p => `${p.label} ${p.value} (${pct(p.value, total)}%)`).join(', ')}>
      {total > 0 && parts.filter(p => p.value > 0).map(p => {
        const share = pct(p.value, total);
        return <button key={p.key} type="button" className={`cf-split-part ${active === p.key ? 'is-active' : ''}`}
          style={{ flexGrow: p.value, '--fill': p.fill, '--ink': p.ink }}
          title={`${p.label}: ${fmt(p.value)} (${share}%)`} aria-label={`${p.label}: ${p.value} calls, ${share}%. Show these calls`}
          onMouseEnter={() => setActive(p.key)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(p.key)} onBlur={() => setActive(null)}
          onClick={() => onFilter(p.action)}>{share >= 10 ? `${share}%` : ''}</button>;
      })}
    </div>
    <ul className="cf-split-legend">
      {parts.map(p => <li key={p.key}><button type="button" className={active === p.key ? 'is-active' : ''} onMouseEnter={() => setActive(p.key)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(p.key)} onBlur={() => setActive(null)} onClick={() => onFilter(p.action)}>
        <span className="cf-key cf-key--block" style={{ '--key': p.fill }} />{p.label}<b>{fmt(p.value)}</b>
      </button></li>)}
    </ul>
  </article>;
}

function CallBreakdown({ title, subtitle, rows, empty, icon, totalLabel, tone }) {
  const total = rows.reduce((sum, [, value]) => sum + value, 0);
  const visibleRows = rows.slice(0, 6);

  return <article className={`cf-card cf-breakdown cf-breakdown--${tone}`}>
    <header className="cf-breakdown-head">
      <span className="cf-breakdown-icon"><InsightIcon name={icon} /></span>
      <div className="cf-breakdown-heading"><h3>{title}</h3><p>{subtitle}</p></div>
      <div className="cf-breakdown-total"><strong>{fmt(total)}</strong><span>{totalLabel}</span></div>
    </header>
    {visibleRows.length === 0 ? <p className="cf-breakdown-empty">{empty}</p> : (
      <div className="cf-breakdown-body">
        <ul className="cf-breakdown-rows">
          {visibleRows.map(([name, value]) => (
            <li key={name}>
              <span className="cf-breakdown-name">{name}</span>
              <strong className="cf-breakdown-count">{fmt(value)}<span className="sr-only"> {value === 1 ? 'call' : 'calls'}</span></strong>
              <span className="cf-breakdown-share">{pct(value, total)}%<span className="sr-only"> of total</span></span>
              <span className="cf-breakdown-track" aria-hidden="true">
                <span style={{ width: `${(value / total) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
        {rows.length > visibleRows.length && <p className="cf-breakdown-note">Showing {visibleRows.length} of {fmt(rows.length)}</p>}
      </div>
    )}
  </article>;
}

const challansLink = { to: '/dc', state: { filter: 'PENDING' } };
const assignmentFilter = { tab: 'PENDING' };

function agingFilter(cutoff) {
  return {
    tab: 'ASSIGNED_AND_PENDING',
    date: { type: 'createdAt', start: '2000-01-01', end: isoDate(new Date(cutoff.getTime() - DAY)) },
    sort: { key: 'date', direction: 'asc' },
  };
}

function SummaryAction({ item, className, onFilter, children }) {
  const presentation = { className, 'data-tone': item.tone };
  if (item.to) return <Link {...presentation} to={item.to} state={item.state}>{children}</Link>;
  if (item.action) return <button {...presentation} type="button" onClick={() => onFilter(item.action)}>{children}</button>;
  return <div {...presentation}>{children}</div>;
}

function ServiceBacklog({ counters, insights, ready }) {
  const rate = pct(counters.completed, counters.total);
  return (
    <article className="service-summary-card service-backlog">
      <h2><span className="service-summary-icon"><InsightIcon name="pulse" /></span> Open service work</h2>
      <div className="service-backlog-main">
        <div><strong>{fmt(counters.pending)}</strong><span>{counters.pending === 1 ? 'open call' : 'open calls'}</span></div>
        <div className="service-completion" role="img" aria-label={`${rate}% of all calls completed`}>
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle className="service-completion-track" cx="40" cy="40" r="34" />
            {rate > 0 && <circle className="service-completion-fill" cx="40" cy="40" r="34" pathLength="100" strokeDasharray={`${rate} 100`} />}
          </svg>
          <span aria-hidden="true"><b>{rate}%</b><small>closed</small></span>
        </div>
      </div>
      <p className="service-backlog-total"><b>{fmt(counters.completed)}</b> completed out of <b>{fmt(counters.total)}</b> total</p>
      <dl className="service-backlog-detail">
        <div><dt><i /> Unassigned</dt><dd>{ready ? fmt(insights.unassigned.length) : '—'}</dd></div>
        <div><dt><i /> Open {AGING_DAYS}+ days</dt><dd>{ready ? fmt(insights.aging.length) : '—'}</dd></div>
      </dl>
    </article>
  );
}

function ServiceWeek({ insights, ready, loading }) {
  const received = insights.receivedWeek.length;
  const closed = insights.completedWeek.length;
  const scale = Math.max(received, closed, 1);
  const [category, categoryCount] = insights.categoriesWeek[0] || [];
  const [closer, closeCount] = insights.closers[0] || [];

  return (
    <article className="service-summary-card service-week">
      <header className="service-summary-heading">
        <h2><span className="service-summary-icon"><InsightIcon name="trend" /></span> Weekly activity</h2>
        <span>Last 7 days</span>
      </header>
      {ready ? <>
        <dl className="service-week-bars">
          <div><dt>Received</dt><dd>{fmt(received)}<span aria-hidden="true"><i style={{ '--share': `${received / scale * 100}%` }} /></span></dd></div>
          <div><dt>Completed</dt><dd>{fmt(closed)}<span aria-hidden="true"><i style={{ '--share': `${closed / scale * 100}%` }} /></span></dd></div>
        </dl>
        <dl className="service-week-detail">
          <div><dt>Top category</dt><dd>{category ? `${category} · ${plural(categoryCount, 'call')}` : '—'}</dd></div>
          <div><dt>Most calls closed</dt><dd>{closer ? `${closer} · ${fmt(closeCount)}` : '—'}</dd></div>
          <div><dt>Avg. resolution <small>(all calls)</small></dt><dd>{insights.avgResolution === null ? '—' : insights.avgResolution < 1 ? 'Under 1 day' : `${insights.avgResolution.toFixed(1)} days`}</dd></div>
        </dl>
      </> : <p className="service-summary-empty" role="status">{loading ? 'Loading weekly activity…' : 'Weekly activity is unavailable.'}</p>}
    </article>
  );
}

export function ServiceOverview({ insights, queueInsights, counters, loading, ready, canManageQueue, onFilter }) {
  const alerts = [
    queueInsights.agingAssigned.length > 0 && { label: 'Assigned calls aging', detail: `Open ${AGING_DAYS}+ days`, value: queueInsights.agingAssigned.length, icon: 'clock', tone: 'amber', action: agingFilter(queueInsights.agingCutoff) },
    insights.unassigned.length > 0 && { label: 'Awaiting assignment', detail: 'No engineer assigned', value: insights.unassigned.length, icon: 'user', tone: 'indigo', action: canManageQueue ? assignmentFilter : undefined },
    canManageQueue && insights.dcPending.length > 0 && { label: 'Pending challans', detail: 'Work is already completed', value: insights.dcPending.length, icon: 'doc', tone: 'violet', ...challansLink },
    insights.repeat.length > 0 && { label: 'Repeat callers', detail: 'Customers who called again', value: insights.repeat.length, icon: 'phone', tone: 'teal' },
  ].filter(Boolean);
  const oldest = queueInsights.oldestDays >= AGING_DAYS ? queueInsights.oldestOpen : null;

  return (
    <section className="service-summary" aria-label="Service overview">
      <ServiceBacklog counters={counters} insights={queueInsights} ready={ready} />
      <article className="service-summary-card service-attention">
        <header className="service-summary-heading">
          <h2><span className="service-summary-icon"><InsightIcon name="clock" /></span> Needs attention</h2>
          {ready && alerts.length > 0 && <span className="service-attention-count">{plural(alerts.length, 'issue type')}</span>}
        </header>
        {ready ? <>
          {alerts.length ? (
            <ul className="service-attention-list">
              {alerts.map(item => <li key={item.label}>
                <SummaryAction item={item} className="service-attention-row" onFilter={onFilter}>
                  <span className="service-summary-icon" data-tone={item.tone}><InsightIcon name={item.icon} /></span>
                  <span className="service-attention-label"><b>{item.label}</b><small>{item.detail}</small></span>
                  <strong>{fmt(item.value)}</strong>
                  {(item.action || item.to) && <span className="service-action-arrow"><InsightIcon name="arrow" /></span>}
                </SummaryAction>
              </li>)}
            </ul>
          ) : <div className="service-summary-empty"><span className="service-summary-icon" data-tone="teal"><InsightIcon name="check" /></span><div><b>All clear</b><p>No service alerts in your queue.</p></div></div>}
          {oldest && <p className="service-oldest"><span>Oldest open call</span><b>{oldest.customerName} · {plural(queueInsights.oldestDays, 'day')}</b></p>}
        </> : <p className="service-summary-empty" role="status">{loading ? 'Checking the service queue…' : 'Queue alerts are unavailable.'}</p>}
      </article>
      <ServiceWeek insights={insights} ready={ready} loading={loading} />
    </section>
  );
}

export function ServicePriorities({ insights, onFilter, canManageQueue, loading, ready }) {
  const today = isoDate(new Date());
  const intakeChange = insights.todayCalls.length - insights.yesterdayCalls.length;
  const tasks = [
    canManageQueue && { label: 'Awaiting assignment', value: insights.unassigned.length, icon: 'user', tone: 'indigo', cta: 'Assign calls', action: assignmentFilter },
    { label: `Assigned, open ${AGING_DAYS}+ days`, value: insights.agingAssigned.length, icon: 'clock', tone: 'amber', cta: 'Review calls', action: agingFilter(insights.agingCutoff) },
    { label: 'Visited, still open', value: insights.visited.length, icon: 'visit', tone: 'teal', cta: 'Review visits', action: { status: 'VISITED' } },
    canManageQueue && { label: 'Pending challans', value: insights.dcPending.length, icon: 'doc', tone: 'violet', cta: 'Open challans', ...challansLink },
  ].filter(Boolean);
  const todayActivity = [
    { label: 'Logged today', detail: intakeChange ? `${intakeChange > 0 ? '+' : '−'}${fmt(Math.abs(intakeChange))} vs yesterday` : 'Same as yesterday', value: insights.todayCalls.length, icon: 'inbox', tone: 'indigo', action: { date: { type: 'createdAt', start: today, end: today } } },
    { label: 'Completed today', value: insights.completedToday.length, icon: 'check', tone: 'teal', action: { tab: 'COMPLETED', date: { type: 'completedAt', start: today, end: today } } },
  ];
  const activeQueues = tasks.filter(task => task.value > 0).length;

  return (
    <section className="service-priorities" aria-labelledby="service-priorities-title">
      <header className="service-priorities-heading">
        <h2 id="service-priorities-title">Today's <em>priorities</em></h2>
        {ready && <span className="service-priority-status" data-active={activeQueues > 0}><i />{activeQueues ? plural(activeQueues, 'queue with work', 'queues with work') : 'Queues clear'}</span>}
      </header>
      {ready ? (
        <div className="service-priorities-body" data-compact={!canManageQueue}>
          {tasks.map(task => (
            <SummaryAction key={task.label} className={`service-priority-card${task.value ? ' has-work' : ''}`} item={task} onFilter={onFilter}>
              <span className="service-summary-icon" data-tone={task.tone}><InsightIcon name={task.icon} /></span>
              <strong>{fmt(task.value)}</strong>
              <span className="service-priority-label">{task.label}</span>
              <span className="service-priority-action">{task.cta}<InsightIcon name="arrow" /></span>
            </SummaryAction>
          ))}
          <div className="service-day-activity" role="group" aria-label="Today's activity">
            {todayActivity.map(item => (
              <SummaryAction key={item.label} className="service-day-row" item={item} onFilter={onFilter}>
                <span className="service-summary-icon" data-tone={item.tone}><InsightIcon name={item.icon} /></span>
                <span>{item.label}{item.detail && <small>{item.detail}</small>}</span><strong>{fmt(item.value)}</strong>
              </SummaryAction>
            ))}
          </div>
        </div>
      ) : <p className="service-summary-empty" role="status">{loading ? 'Loading today’s priorities…' : 'Today’s priorities are unavailable.'}</p>}
    </section>
  );
}

/** Charts and breakdowns. */
export function ServiceAnalytics({ insights, queueInsights = insights, calls, onFilter, updatedAt }) {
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
        <Distribution insights={queueInsights} onFilter={onFilter} />
        <ActivityChart calls={calls} />
      </div>
      <div className="cf-grid-2 cf-breakdowns">
        <CallBreakdown title="Engineer workload" subtitle="Open calls by engineer" rows={insights.workload} empty="No open calls are assigned right now." icon="user" totalLabel="assigned open" tone="indigo" />
        <CallBreakdown title="Top categories" subtitle="Call volume by category" rows={insights.categoriesAll} empty="No categorized calls yet." icon="categories" totalLabel="categorized" tone="teal" />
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
