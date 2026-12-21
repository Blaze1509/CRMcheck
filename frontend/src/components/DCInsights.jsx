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
const format = new Intl.NumberFormat('en-IN');
const owner = call => call.completedBy || 'Unassigned';
const waitingSince = call => new Date(call.completedAt || call.createdAt || 0).getTime() || 0;
const PAGE_SIZE = 4;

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

function PaperStack({ count }) {
  return <span className="dc-paper-stack" aria-hidden="true">
    {Array.from({ length: Math.max(1, Math.min(3, count)) }, (_, index) => <i key={index} />)}
  </span>;
}

function Backlog({ view, totalPending, onReviewPending, onOpenChallan }) {
  const [selection, setSelection] = useState(null);
  const [visibleRows, setVisibleRows] = useState(PAGE_SIZE);
  const select = (type, value) => {
    setSelection(current => current?.type === type && current.value === value ? null : { type, value });
    setVisibleRows(PAGE_SIZE);
  };
  const activeBucket = selection?.type === 'age' && view?.buckets.find(bucket => bucket.tone === selection.value && bucket.count > 0);
  const activePerson = selection?.type === 'owner' && view?.people.find(person => person.name === selection.value);
  const activeSelection = activeBucket || activePerson;
  const matching = view?.rows.filter(({ call, age }) => {
    if (activeBucket) return activeBucket.test(age);
    if (activePerson) return owner(call) === activePerson.name;
    return true;
  }) || [];
  const shown = matching.slice(0, activeSelection ? visibleRows : 1);
  const partial = view && totalPending > view.pending;

  return <article className="cf-card dc-backlog">
    <header className="dc-backlog-header">
      <div><h3>Paperwork backlog</h3><p>Pending challans aged from call completion</p></div>
      <button type="button" className="dc-review-button" onClick={onReviewPending}>Review pending<span aria-hidden="true"> ↗</span></button>
    </header>
    <div className="dc-backlog-grid">
      <section className={`dc-backlog-summary${view?.overdue ? ' has-overdue' : ''}`} aria-label="Backlog summary">
        <div className="dc-backlog-total">
          <span>Pending challans</span>
          <strong>{view ? format.format(view.pending) : '—'}</strong>
          {view && <span className="dc-overdue-count">{view.overdue ? `${format.format(view.overdue)} overdue · 8+ days` : 'No overdue challans'}</span>}
        </div>
        <dl>
          <div><dt>Closed in 7 days</dt><dd>{view ? format.format(view.closedWeek) : '—'}</dd></div>
          <div><dt>Avg. time to close</dt><dd>{duration(view?.closeHours)}</dd></div>
        </dl>
      </section>
      <section className="dc-age-panel" aria-label="Backlog by age">
        <h4>How long they’ve waited</h4>
        <p>Select an age group to see its oldest challans.</p>
        <ul className="dc-age-folders">
          {(view?.buckets || AGE_BUCKETS).map(bucket => <li key={bucket.tone}>
            <button type="button" className={bucket.tone} aria-pressed={activeBucket?.tone === bucket.tone}
              disabled={!bucket.count} onClick={() => select('age', bucket.tone)}>
              <PaperStack count={bucket.count ?? 0} />
              <b>{bucket.count == null ? '—' : format.format(bucket.count)}</b>
              <span>{bucket.label}</span>
            </button>
          </li>)}
        </ul>
      </section>
      <section className="dc-owners-panel" aria-label="Pending challans by call completer">
        <h4>Waiting on</h4>
        <p>Grouped by who completed the call</p>
        {view?.people.length ? <ul className="dc-owner-list">
          {view.people.slice(0, 5).map(person => <li key={person.name}>
            <button type="button" aria-pressed={activePerson?.name === person.name} onClick={() => select('owner', person.name)}>
              <span className="dc-avatar" aria-hidden="true">{person.name.slice(0, 1).toUpperCase()}</span>
              <span className="dc-owner-name"><b>{person.name}</b><small className={person.overdue ? 'is-overdue' : ''}>{person.overdue ? `${format.format(person.overdue)} overdue` : 'Within 7 days'}</small></span>
              <span className="dc-owner-count">{format.format(person.count)}<span className="sr-only"> pending</span></span>
            </button>
          </li>)}
        </ul> : <p className="dc-owner-empty">{view ? 'No pending challans' : 'Waiting for backlog data'}</p>}
        {view?.people.length > 5 && <p className="dc-owner-more">Top 5 of {format.format(view.people.length)} people</p>}
      </section>
    </div>
    {view && <section className="dc-backlog-preview" aria-label="Challans to review">
      <div className="dc-preview-header">
        <h4 aria-live="polite">{activeSelection ? `${activeBucket?.label || activePerson.name} · ${format.format(matching.length)} pending` : 'Oldest pending'}</h4>
        {activeSelection && <button type="button" onClick={() => setSelection(null)}>Clear selection</button>}
      </div>
      {partial && <p className="dc-preview-scope">Based on {format.format(view.pending)} of {format.format(totalPending)} pending challans.</p>}
      {shown.length ? <ul className="dc-preview-list">
        {shown.map(({ call, age }) => <li key={call.id}>
          <button type="button" onClick={() => onOpenChallan(call)}>
            <span><b>{call.customerName}</b><small>{owner(call)}{call.category && ` · ${call.category}`}</small></span>
            <span className={`dc-preview-age${age >= 8 ? ' is-overdue' : ''}`}>{age === 0 ? 'Today' : `${format.format(age)} ${age === 1 ? 'day' : 'days'}`}</span>
            <span className="dc-preview-action">View<span className="sr-only"> challan</span><span aria-hidden="true"> ↗</span></span>
          </button>
        </li>)}
      </ul> : <p className="dc-preview-scope">All paperwork is up to date.</p>}
      {activeSelection && matching.length > visibleRows && <button type="button" className="dc-preview-more" onClick={() => setVisibleRows(value => value + PAGE_SIZE)}>Show more challans</button>}
    </section>}
  </article>;
}

export default function DCInsights({ counts, onReviewPending, onOpenChallan }) {
  const refreshKey = counts ? `${counts.ALL}-${counts.PENDING}-${counts.COMPLETED}` : '';
  const { data, failed } = useDCInsights(refreshKey);
  const view = useMemo(() => {
    if (!data) return null;
    const rows = data.pending.map(call => ({ call, age: dcAgeDays(call) }))
      .sort((a, b) => b.age - a.age || waitingSince(a.call) - waitingSince(b.call));
    const byPerson = new Map();
    let overdue = 0;
    for (const { call, age } of rows) {
      const name = owner(call);
      const person = byPerson.get(name) ?? { name, count: 0, overdue: 0 };
      person.count++;
      if (age >= 8) {
        person.overdue++;
        overdue++;
      }
      byPerson.set(name, person);
    }
    const spans = data.completed.filter(c => c.dcCompletedAt && c.completedAt).map(c => (new Date(c.dcCompletedAt) - new Date(c.completedAt)) / 3600000).filter(h => h >= 0);
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 6);
    const closed = data.completed.filter(c => c.dcCompletedAt && new Date(c.dcCompletedAt) >= start);
    return {
      pending: data.pending.length,
      rows,
      closeHours: spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length : null,
      closedWeek: closed.length,
      buckets: AGE_BUCKETS.map(bucket => ({ ...bucket, count: rows.filter(({ age }) => bucket.test(age)).length })),
      people: [...byPerson.values()].sort((a, b) => b.overdue - a.overdue || b.count - a.count || a.name.localeCompare(b.name)),
      overdue,
    };
  }, [data]);
  const rootRef = useRef(null);
  useInsightMotion(rootRef, Boolean(view));

  return <div ref={rootRef} className={`cf-motion-root ${view ? '' : 'is-loading'}`}>
    <Backlog view={view} totalPending={counts?.PENDING} onReviewPending={onReviewPending} onOpenChallan={onOpenChallan} />
    {failed && <p className="ws-insights-error">Challan insights could not be refreshed. Use the challan register below to review records.</p>}
  </div>;
}
