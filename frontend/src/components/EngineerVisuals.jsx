import { useState } from 'react';

const n = new Intl.NumberFormat('en-IN');
const signed = new Intl.NumberFormat('en-IN', { signDisplay: 'exceptZero' });
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekLabel = value => date.format(new Date(`${value}T00:00:00Z`));
const timingBands = [
  { key: 'closedUnder24h', label: 'Under 24 hours' },
  { key: 'closed24To72h', label: '1–2 days' },
  { key: 'closed72To168h', label: '3–6 days' },
  { key: 'closed168hPlus', label: '7+ days' },
];

function WeeklyFlow({ engineers, chartScope }) {
  const [selectedWeek, setSelectedWeek] = useState('');
  const byWeek = new Map();
  for (const engineer of engineers) {
    for (const item of engineer.weeklyActivity ?? []) {
      const week = byWeek.get(item.week) ?? { week: item.week, assigned: 0, closed: 0 };
      week.assigned += item.assigned;
      week.closed += item.closed;
      byWeek.set(item.week, week);
    }
  }
  const weeks = [...byWeek.values()].sort((a, b) => a.week.localeCompare(b.week));
  const max = Math.max(0, ...weeks.map(item => Math.max(item.assigned, item.closed)));
  const scale = Math.max(1, Math.ceil(max / 3));
  const total = weeks.reduce((sum, week) => ({ assigned: sum.assigned + week.assigned, closed: sum.closed + week.closed }), { assigned: 0, closed: 0 });
  const latest = weeks.at(-1);
  const detail = byWeek.get(selectedWeek) ?? latest;

  return <article className="ep-panel ep-flow" aria-label="Weekly workload flow">
    <header><h3>Weekly workload flow</h3><p>Eight weeks of recorded assignments and closures for current assignees, in IST. This week is partial.</p></header>
    {!max ? <p className="ep-empty">{weeks.length ? 'No recorded events in the last eight weeks.' : 'Weekly event data is unavailable.'}</p> : <>
      <div className="ep-flow-legend"><span><i className="is-assigned" />{n.format(total.assigned)} assigned</span><span><i className="is-closed" />{n.format(total.closed)} closed</span></div>
      <div className="ep-flow-graph">
        <div className="ep-flow-axis" aria-hidden="true">{[3, 2, 1, 0].map(tick => <span key={tick}>{n.format(tick * scale)}</span>)}</div>
        <div className="ep-flow-weeks" key={chartScope}>
          {weeks.map((week, index) => <button type="button" className="ep-flow-week" key={week.week} aria-pressed={detail?.week === week.week}
            aria-label={`Week of ${weekLabel(week.week)}: ${n.format(week.assigned)} assigned, ${n.format(week.closed)} closed`}
            onClick={() => setSelectedWeek(week.week)}>
            <span className="ep-flow-bars" aria-hidden="true">
              <i className="is-assigned" style={{ height: `${week.assigned * 100 / (scale * 3)}%`, '--flow-delay': `${index * 25}ms` }} />
              <i className="is-closed" style={{ height: `${week.closed * 100 / (scale * 3)}%`, '--flow-delay': `${index * 25}ms` }} />
            </span>
            <span className="ep-flow-date"><time dateTime={week.week}>{weekLabel(week.week)}</time></span>
          </button>)}
        </div>
      </div>
      {detail && <dl className="ep-flow-detail" aria-live="polite">
        <div><dt>Week of</dt><dd>{weekLabel(detail.week)}</dd></div>
        <div><dt>Assigned</dt><dd>{n.format(detail.assigned)}</dd></div>
        <div><dt>Closed</dt><dd>{n.format(detail.closed)}</dd></div>
        <div><dt>Assigned minus closed</dt><dd>{signed.format(detail.assigned - detail.closed)}</dd></div>
      </dl>}
    </>}
  </article>;
}

function ClosureDistribution({ engineers, loading, periodLabel, chartScope }) {
  const ready = engineers.some(row => row.closedUnder24h !== undefined);
  const bands = timingBands.map(band => ({
    ...band, count: engineers.reduce((sum, row) => sum + (row[band.key] ?? 0), 0),
  }));
  const timed = bands.reduce((sum, band) => sum + band.count, 0);
  const closed = engineers.reduce((sum, row) => sum + row.completed, 0);

  return <article className="ep-panel ep-distribution" aria-label="Closure time distribution" aria-busy={loading}>
    <header><h3>Closure time distribution</h3><p>Assignment to completion for calls in the selected period.</p></header>
    {loading ? <p className="ep-empty">Loading closure times…</p>
      : !ready || !timed ? <p className="ep-empty">{ready ? 'No timed closures in this period.' : 'Closure distribution data is unavailable.'}</p>
        : <>
          <div className="ep-distribution-summary"><strong>{Math.round(bands[0].count * 100 / timed)}%</strong><span>closed within 24h</span></div>
          <dl className="ep-distribution-bars" key={`${chartScope}-${periodLabel}`}>
            {bands.map(band => <div key={band.key}>
              <dt>{band.label}</dt><dd>{n.format(band.count)} <small>({Math.round(band.count * 100 / timed)}%)</small></dd>
              <span aria-hidden="true"><i style={{ width: `${band.count * 100 / timed}%` }} /></span>
            </div>)}
          </dl>
          <p className="ep-distribution-coverage">{n.format(timed)} of {n.format(closed)} closed calls had valid timing.</p>
        </>}
  </article>;
}

export default function EngineerVisuals({ queueEngineers, engineers, loading, periodLabel }) {
  const [selectedName, setSelectedName] = useState('');
  if (!queueEngineers?.length) return null;
  const chartScope = queueEngineers.some(row => row.name === selectedName) ? selectedName : '';
  const forScope = rows => chartScope ? rows.filter(row => row.name === chartScope) : rows;
  return <section className="ep-visuals" aria-label="Activity breakdown">
    <header className="ep-visuals-head">
      <h2>Activity breakdown</h2>
      <select aria-label="Engineer for activity charts" value={chartScope} onChange={event => setSelectedName(event.target.value)}>
        <option value="">All engineers</option>
        {queueEngineers.map(row => <option value={row.name} key={row.name}>{row.name}</option>)}
      </select>
    </header>
    <div className="ep-visuals-grid">
      <WeeklyFlow engineers={forScope(queueEngineers)} chartScope={chartScope} />
      <ClosureDistribution engineers={forScope(engineers)} chartScope={chartScope} loading={loading} periodLabel={periodLabel} />
    </div>
  </section>;
}
