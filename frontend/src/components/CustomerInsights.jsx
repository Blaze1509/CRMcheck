import { useEffect, useMemo, useRef, useState } from 'react';
import { useInsightMotion } from '../hooks/useMotion';
import apiClient from '../api/apiClient';
import { directoryStatus } from '../utils/customerDirectory';
import { insightRows } from '../utils/insightRows';

// Customer analytics: who is active, who is drifting away, how loyal the base is, which
// channels people use, how fast the base grows, and who the most engaged customers are.
// Every number is computed from the full customer directory (same data the page lists).
const DAY = 86400000;
const daysAgo = value => (value ? Math.floor((Date.now() - new Date(value).getTime()) / DAY) : null);
const pct = (value, total) => (total ? Math.round((value / total) * 100) : 0);
const fmt = value => Number(value || 0).toLocaleString('en-IN');
const relative = days => (days == null ? 'No activity' : days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 30 ? `${days} days ago` : days < 365 ? `${Math.floor(days / 30)} mo ago` : `${Math.floor(days / 365)} yr ago`);

function useCustomerDirectory(refreshKey) {
  const [state, setState] = useState({ rows: null, failed: false });
  useEffect(() => {
    // No key until the page's first summary arrives; reading before then would be repeated as soon as it does.
    if (!refreshKey) return undefined;
    let live = true;
    // Every customer with only the analysed fields (see insightRows), plus `top`: the full directory rows of the top
    // customers, which the list below opens in the details modal. (A legacy full array already has complete rows.)
    apiClient.get('/customers/directory', { params: { view: 'insights' } })
      .then(({ data }) => live && setState({
        rows: insightRows(data),
        fullById: Array.isArray(data) ? null : new Map(data.top.map(customer => [customer.id, customer])),
        failed: false,
      }))
      .catch(() => live && setState(prev => ({ ...prev, failed: true })));
    return () => { live = false; };
  }, [refreshKey]);
  return state;
}

function analyse(rows) {
  const total = rows.length;
  const recency = rows.map(c => daysAgo(c.lastActivityDate));
  const active = recency.filter(d => d != null && d <= 30).length;
  const cooling = recency.filter(d => d != null && d > 30 && d <= 90).length;
  const dormant = total - active - cooling;
  const touch = rows.map(c => Number(c.totalInteractions) || 0);
  const oneTime = touch.filter(t => t <= 1).length;
  const repeat = touch.filter(t => t >= 2 && t <= 4).length;
  const loyal = touch.filter(t => t >= 5).length;
  const calls = c => (Number(c.outsideCalls) || 0) > 0;
  const shop = c => (Number(c.carryInServices) || 0) > 0;
  const both = rows.filter(c => calls(c) && shop(c)).length;
  const callsOnly = rows.filter(c => calls(c) && !shop(c)).length;
  const shopOnly = rows.filter(c => !calls(c) && shop(c)).length;
  // New customers per week, oldest first, for the last 12 weeks (week 11 = the current week).
  const weeks = Array.from({ length: 12 }, () => 0);
  rows.forEach(c => { const d = daysAgo(c.createdAt); if (d != null && d < 84) weeks[11 - Math.floor(d / 7)] += 1; });
  const sorted = recency.filter(d => d != null).sort((a, b) => a - b);
  return {
    total, active, cooling, dormant, oneTime, repeat, loyal, both, callsOnly, shopOnly,
    none: total - both - callsOnly - shopOnly,
    weeks,
    newMonth: rows.filter(c => { const d = daysAgo(c.createdAt); return d != null && d < 30; }).length,
    repeatRate: pct(repeat + loyal, total),
    avgTouch: total ? touch.reduce((a, b) => a + b, 0) / total : 0,
    medianRecency: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
    top: [...rows].sort((a, b) => (Number(b.totalInteractions) || 0) - (Number(a.totalInteractions) || 0)).filter(c => (Number(c.totalInteractions) || 0) > 0).slice(0, 5),
  };
}

function Ribbon({ a }) {
  const items = [
    ['Customers', a ? fmt(a.total) : '—', 'in the directory'],
    ['Active · 30 days', a ? fmt(a.active) : '—', a ? `${pct(a.active, a.total)}% of all customers` : ''],
    ['Repeat rate', a ? `${a.repeatRate}%` : '—', 'came back at least once'],
    ['Avg. touchpoints', a ? a.avgTouch.toFixed(1) : '—', 'calls + workshop visits'],
    ['New · 30 days', a ? fmt(a.newMonth) : '—', 'first seen this month'],
  ];
  return <dl className="cu-ribbon">
    {items.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd>{value}</dd><small>{note}</small></div>)}
  </dl>;
}

function Lifecycle({ a, onSegment }) {
  const parts = a ? [
    { key: 'active', label: 'Active', range: '≤ 30 days', value: a.active, cls: 'is-active', action: 'active' },
    { key: 'cooling', label: 'Cooling', range: '31–90 days', value: a.cooling, cls: 'is-cooling' },
    { key: 'dormant', label: 'Dormant', range: '90+ days', value: a.dormant, cls: 'is-dormant', action: 'dormant' },
  ] : [];
  return <article className="cu-tile cu-life">
    <header><h3>Customer recency</h3><p>Days since last call or workshop visit</p></header>
    <div className="cu-life-band" role="img" aria-label={parts.map(p => `${p.label} ${p.value}`).join(', ')}>
      {a && a.total > 0 ? parts.map(p => p.value > 0 && <span key={p.key} className={p.cls} style={{ flexGrow: p.value }} />) : <span className="is-empty" />}
    </div>
    <ul className="cu-life-legend">
      {parts.map(p => <li key={p.key}>
        {p.action
          ? <button type="button" onClick={() => onSegment(p.action)} title={`Show ${p.label.toLowerCase()} customers`}><i className={p.cls} /><span>{p.label}<small>{p.range}</small></span><b>{fmt(p.value)}</b><em>{pct(p.value, a.total)}%</em></button>
          : <div><i className={p.cls} /><span>{p.label}<small>{p.range}</small></span><b>{fmt(p.value)}</b><em>{pct(p.value, a.total)}%</em></div>}
      </li>)}
    </ul>
    <p className="cu-foot">{a?.medianRecency != null ? <>Half of your customers were last seen within <b>{a.medianRecency} days</b>.</> : 'No activity recorded yet.'}</p>
  </article>;
}

function Loyalty({ a }) {
  const segs = a ? [
    { label: 'One-time', note: '0–1 touchpoints', value: a.oneTime, cls: 'is-one' },
    { label: 'Repeat', note: '2–4 touchpoints', value: a.repeat, cls: 'is-repeat' },
    { label: 'Loyal', note: '5+ touchpoints', value: a.loyal, cls: 'is-loyal' },
  ] : [];
  // 100 cells, one per percent; largest-remainder rounding so the cells always add up to 100.
  const cells = [];
  if (a && a.total > 0) {
    const exact = segs.map(s => (s.value / a.total) * 100);
    const base = exact.map(Math.floor);
    let left = 100 - base.reduce((x, y) => x + y, 0);
    exact.map((v, i) => [v - base[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { base[i] += 1; left -= 1; } });
    base.forEach((n, i) => { for (let k = 0; k < n; k += 1) cells.push(segs[i].cls); });
  }
  return <article className="cu-tile cu-loyal">
    <header><h3>Loyalty mix</h3><p>Each square is 1% of customers</p></header>
    <div className="cu-waffle" aria-hidden="true">
      {Array.from({ length: 100 }, (_, i) => <span key={i} className={cells[i] || ''} />)}
    </div>
    <ul className="cu-key">
      {segs.map(s => <li key={s.label}><i className={s.cls} /><span>{s.label}<small>{s.note}</small></span><b>{pct(s.value, a.total)}%</b></li>)}
    </ul>
  </article>;
}

function Channels({ a }) {
  const reach = a ? a.total - a.none : 0;
  return <article className="cu-tile cu-chan">
    <header><h3>Service channels</h3><p>How customers reach you</p></header>
    <svg viewBox="0 0 240 150" className="cu-venn" role="img" aria-label={a ? `Field calls only ${a.callsOnly}, both ${a.both}, workshop only ${a.shopOnly}` : 'Loading'}>
      <circle cx="88" cy="75" r="62" className="is-calls" />
      <circle cx="152" cy="75" r="62" className="is-shop" />
      <text x="58" y="80" textAnchor="middle" className="cu-venn-n">{a ? fmt(a.callsOnly) : '—'}</text>
      <text x="120" y="80" textAnchor="middle" className="cu-venn-n is-both">{a ? fmt(a.both) : '—'}</text>
      <text x="182" y="80" textAnchor="middle" className="cu-venn-n">{a ? fmt(a.shopOnly) : '—'}</text>
      <text x="120" y="98" textAnchor="middle" className="cu-venn-l">both</text>
    </svg>
    <div className="cu-venn-labels"><span><i className="is-calls" />Field calls</span><span><i className="is-shop" />Workshop</span></div>
    <p className="cu-foot">{a ? <><b>{pct(a.both, reach)}%</b> use both channels{a.none > 0 ? ` · ${fmt(a.none)} with no visits` : ''}</> : ''}</p>
  </article>;
}

function Growth({ a }) {
  const weeks = a?.weeks || Array(12).fill(0);
  const max = Math.max(1, ...weeks);
  const W = 600, H = 150, step = W / (weeks.length - 1);
  const pts = weeks.map((v, i) => [i * step, H - 8 - (v / max) * (H - 24)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const recent = weeks.slice(6).reduce((x, y) => x + y, 0);
  const before = weeks.slice(0, 6).reduce((x, y) => x + y, 0);
  const change = before ? Math.round(((recent - before) / before) * 100) : null;
  return <article className="cu-tile cu-growth">
    <header>
      <div><h3>New customers</h3><p>First-time customers per week · last 12 weeks</p></div>
      <div className="cu-growth-total"><b>{a ? fmt(weeks.reduce((x, y) => x + y, 0)) : '—'}</b>
        {change != null && <span className={change >= 0 ? 'is-up' : 'is-down'}>{change >= 0 ? '▲' : '▼'} {Math.abs(change)}% vs prior 6 wks</span>}</div>
    </header>
    <div className="cu-area">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="cuArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(47 91 234)" stopOpacity=".22" /><stop offset="100%" stopColor="rgb(47 91 234)" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map(f => <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className="cu-area-grid" />)}
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#cuArea)" />
        <path d={line} className="cu-area-line" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="cu-area-dots">{pts.map(([x, y], i) => <span key={i} style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }} title={`${weeks[i]} new`} className={i === weeks.length - 1 ? 'is-now' : ''} />)}</div>
    </div>
    <div className="cu-area-axis"><span>12 wks ago</span><span>6 wks ago</span><span>This week</span></div>
  </article>;
}

function TopCustomers({ a, onOpen }) {
  const top = a?.top || [];
  const max = Math.max(1, ...top.map(c => Number(c.totalInteractions) || 0));
  return <article className="cu-tile cu-top">
    <header><h3>Most engaged</h3><p>Ranked by total touchpoints</p></header>
    {a && top.length === 0 ? <p className="cu-foot">No customer activity yet.</p> : <ol className="cu-rank">
      {top.map((c, i) => {
        const calls = Number(c.outsideCalls) || 0, shop = Number(c.carryInServices) || 0, sum = Number(c.totalInteractions) || 0;
        return <li key={c.id}>
          <span className="cu-rank-n">{String(i + 1).padStart(2, '0')}</span>
          <div className="cu-rank-who">
            <button type="button" onClick={() => onOpen(c)}>{c.name}</button>
            <small>{relative(daysAgo(c.lastActivityDate))}</small>
          </div>
          <div className="cu-rank-mix" title={`${calls} field calls · ${shop} workshop visits`} style={{ width: `${Math.max(18, (sum / max) * 100)}%` }}>
            {calls > 0 && <span className="is-calls" style={{ flexGrow: calls }} />}
            {shop > 0 && <span className="is-shop" style={{ flexGrow: shop }} />}
          </div>
          <b>{sum}</b>
        </li>;
      })}
    </ol>}
  </article>;
}

function WorkspaceOverview({ rows, summary, failed, onSegment }) {
  const groups = useMemo(() => {
    const now = new Date();
    return rows?.reduce((counts, customer) => {
      if (directoryStatus(customer, 30, now) === 'Active') counts.active++;
      if (customer.totalInteractions >= 2) counts.returning++;
      return counts;
    }, { active: 0, returning: 0 });
  }, [rows]);
  const total = rows?.length;
  const inactive = groups && total - groups.active;
  const channels = [['Field calls', summary.outsideCalls], ['Workshop services', summary.carryInServices]];
  const channelTotal = summary.outsideCalls + summary.carryInServices;

  return <section className="cu-workspace-overview" aria-label="Customer overview">
    <article>
      <h3>Customer activity</h3>
      <p>Active within the last 30 days</p>
      <div className="cu-workspace-activity">
        <div className="cu-workspace-ring" style={{ '--active-share': `${pct(groups?.active, total)}%` }}>
          <strong>{total == null ? '—' : fmt(total)}</strong>
          <span>Customers</span>
        </div>
        <div className="cu-workspace-overview-list">
          <button type="button" onClick={() => onSegment('active')}><span><i />Active</span><b>{groups ? fmt(groups.active) : '—'}</b></button>
          <button type="button" onClick={() => onSegment('inactive')}><span><i />Inactive</span><b>{groups ? fmt(inactive) : '—'}</b></button>
        </div>
      </div>
    </article>
    <article>
      <h3>Service interactions</h3>
      <p>All-time activity by service channel</p>
      <div className="cu-workspace-channel-total"><strong>{fmt(summary.totalInteractions)}</strong> total interactions</div>
      <div className="cu-workspace-channel-track" aria-hidden="true">
        {channels.map(([label, value]) => <span key={label} style={{ width: `${channelTotal ? (value / channelTotal) * 100 : 0}%` }} />)}
      </div>
      <dl className="cu-workspace-overview-list cu-workspace-channels">
        {channels.map(([label, value]) => <div key={label}><dt><i />{label}</dt><dd>{fmt(value)}</dd></div>)}
      </dl>
    </article>
    <article>
      <h3>Returning customers</h3>
      <p>Accounts with at least two interactions</p>
      <div className="cu-workspace-loyalty">
        <strong>{groups ? `${pct(groups.returning, total)}%` : '—'}</strong>
        {groups && <p>{fmt(groups.returning)} of {fmt(total)} customers returned</p>}
      </div>
    </article>
    {failed && <p className="ws-insights-error">Customer overview could not be refreshed.</p>}
  </section>;
}

export default function CustomerInsights({ refreshKey, onSegment, onOpenCustomer, workspaceSummary = null }) {
  const { rows, fullById, failed } = useCustomerDirectory(refreshKey);
  const a = useMemo(() => {
    if (!rows || workspaceSummary) return null;
    const result = analyse(rows);
    return { ...result, top: result.top.map(customer => fullById?.get(customer.id) || customer) };
  }, [rows, fullById, workspaceSummary]);
  const rootRef = useRef(null);
  useInsightMotion(rootRef, Boolean(a));
  if (workspaceSummary) return <WorkspaceOverview rows={rows} summary={workspaceSummary} failed={failed} onSegment={onSegment} />;
  return <section ref={rootRef} className={`cu-insights ${a ? '' : 'is-loading'}`} aria-label="Customer insights">
    <Ribbon a={a} />
    <div className="cu-bento">
      <Lifecycle a={a} onSegment={onSegment} />
      <Loyalty a={a} />
      <Channels a={a} />
      <Growth a={a} />
      <TopCustomers a={a} onOpen={onOpenCustomer} />
    </div>
    {failed && <p className="ws-insights-error">Customer insights could not be loaded. The directory below is up to date.</p>}
  </section>;
}
