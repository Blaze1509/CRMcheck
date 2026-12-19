import { useEffect, useMemo, useRef, useState } from 'react';
import { useInsightMotion } from '../hooks/useMotion';
import useDCStore from '../store/dcStore';
import { dcAgeDays } from '../utils/dcAge';

// Delivery-challan analytics: backlog size and age, who holds pending papers, closing speed,
// and the pending/completed split with the last 7 days of closures.
const AGE_BUCKETS = [
  { label: '0–2 days', test: d => d <= 2, tone: 'is-fresh' },
  { label: '3–7 days', test: d => d >= 3 && d <= 7, tone: 'is-week' },
  { label: '8–14 days', test: d => d >= 8 && d <= 14, tone: 'is-old' },
  { label: '15+ days', test: d => d >= 15, tone: 'is-stale' },
];
const duration = hours => (hours == null ? '—' : hours < 24 ? `${Math.max(1, Math.round(hours))} h` : `${(hours / 24).toFixed(1)} d`);

function useDCInsights(refreshKey) {
  const fetchDCInsights = useDCStore(state => state.fetchDCInsights);
  const [state, setState] = useState({ data: null, failed: false });
  useEffect(() => {
    let live = true;
    fetchDCInsights()
      .then(data => live && setState({ data, failed: false }))
      .catch(() => live && setState(prev => ({ ...prev, failed: true })));
    return () => { live = false; };
  }, [fetchDCInsights, refreshKey]);
  return state;
}

function Backlog({ view }) {
  const maxBucket = Math.max(1, ...(view?.buckets || []).map(b => b.value));
  const maxPerson = Math.max(1, ...(view?.people || []).map(p => p[1]));
  return <article className="cf-card dc-backlog">
    <header className="cf-card-head"><div><h3>Paperwork backlog</h3><p>Pending challans · age counted from call completion</p></div></header>
    <div className="dc-backlog-body">
      <dl className="dc-stats">
        <div><dt>Pending papers</dt><dd>{view ? view.pending : '—'}</dd></div>
        <div><dt>Oldest pending</dt><dd>{view ? (view.pending ? `${view.oldest} d` : '—') : '—'}</dd></div>
        <div><dt>Avg. time to close</dt><dd>{view ? duration(view.closeHours) : '—'}</dd></div>
        <div><dt>Closed · 7 days</dt><dd>{view ? view.closedWeek : '—'}</dd></div>
      </dl>
      <section aria-label="Backlog by age">
        <h4>By age</h4>
        <ul className="dc-age">
          {(view?.buckets || AGE_BUCKETS.map(b => ({ ...b, value: 0 }))).map(b => <li key={b.label}>
            <span>{b.label}</span>
            <span className="dc-age-track"><span className={b.tone} style={{ width: `${(b.value / maxBucket) * 100}%` }} /></span>
            <b>{b.value}</b>
          </li>)}
        </ul>
      </section>
      <section aria-label="Pending challans by engineer">
        <h4>Waiting on</h4>
        {view && view.people.length === 0 ? <p className="dc-empty">No pending papers. All clear.</p> : <ul className="dc-people">
          {(view?.people || []).slice(0, 5).map(([name, value]) => <li key={name}>
            <span className="dc-avatar">{name.slice(0, 1).toUpperCase()}</span>
            <span className="dc-person" title={name}>{name}</span>
            <span className="dc-person-track"><span style={{ width: `${(value / maxPerson) * 100}%` }} /></span>
            <b>{value}</b>
          </li>)}
        </ul>}
      </section>
    </div>
  </article>;
}

export default function DCInsights({ counts, onReviewOldest }) {
  const refreshKey = counts ? `${counts.ALL}-${counts.PENDING}-${counts.COMPLETED}` : '';
  const { data, failed } = useDCInsights(refreshKey);
  const view = useMemo(() => {
    if (!data) return null;
    const ages = data.pending.map(dcAgeDays);
    const byPerson = data.pending.reduce((map, call) => { const name = call.completedBy || 'Unassigned'; map[name] = (map[name] || 0) + 1; return map; }, {});
    const spans = data.completed.filter(c => c.dcCompletedAt && c.completedAt).map(c => (new Date(c.dcCompletedAt) - new Date(c.completedAt)) / 3600000).filter(h => h >= 0);
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 6);
    const closed = data.completed.filter(c => c.dcCompletedAt && new Date(c.dcCompletedAt) >= start);
    return {
      pending: data.pending.length,
      oldest: ages.length ? Math.max(...ages) : 0,
      closeHours: spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length : null,
      closedWeek: closed.length,
      buckets: AGE_BUCKETS.map(b => ({ ...b, value: ages.filter(b.test).length })),
      people: Object.entries(byPerson).sort((a, b) => b[1] - a[1]),
      overdue: ages.filter(d => d >= 8).length,
    };
  }, [data]);
  const rootRef = useRef(null);
  useInsightMotion(rootRef, Boolean(view));

  return <div ref={rootRef} className={`cf-motion-root ${view ? '' : 'is-loading'}`}>
    <Backlog view={view} />
    {failed && <p className="ws-insights-error">Challan charts could not be loaded. The list below is up to date.</p>}
    {view && view.overdue > 0 && (
      <div className="cf-followup is-late" role="status">
        <span className="cf-followup-icon" aria-hidden="true">
          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" /></svg>
        </span>
        <div>
          <strong>Paperwork overdue</strong>
          <span>{view.overdue} {view.overdue === 1 ? 'challan has' : 'challans have'} been pending for more than a week · oldest {view.oldest} days</span>
        </div>
        <button type="button" className="cf-btn cf-btn--ghost" onClick={onReviewOldest}>Review pending</button>
      </div>
    )}
  </div>;
}
