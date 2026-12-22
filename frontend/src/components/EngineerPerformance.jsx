import { ActionButton } from './AsyncAction';
import { ContentSkeleton } from './LoadingSkeleton';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatHours } from '../utils/formatHours';
import { initials } from '../utils/salesUi';
import EngineerVisuals from './EngineerVisuals';

const number = new Intl.NumberFormat('en-IN');
const ageBands = [
  { key: 'openUnder3Days', label: '0–2 days' },
  { key: 'open3To6Days', label: '3–6 days' },
  { key: 'open7To13Days', label: '7–13 days', older: true },
  { key: 'open14PlusDays', label: '14+ days', older: true },
];
const aged = engineer => engineer.open7To13Days + engineer.open14PlusDays;
const averageHours = engineer => engineer.meanResolutionHours === undefined ? engineer.avgResolutionTime || null : engineer.meanResolutionHours;
const duration = hours => hours === 0 ? '<1m' : formatHours(hours);

function QueueSnapshot({ engineers }) {
  const [selectedName, setSelectedName] = useState('');
  const queue = engineers.filter(row => row.openNow > 0)
    .sort((a, b) => aged(b) - aged(a) || b.openNow - a.openNow || a.name.localeCompare(b.name));
  const selected = queue.find(row => row.name === selectedName) || queue[0];
  const totals = queue.reduce((result, row) => ({
    open: result.open + row.openNow,
    aged: result.aged + aged(row),
    visited: result.visited + row.visitedOpen,
  }), { open: 0, aged: 0, visited: 0 });
  const max = queue.reduce((value, row) => Math.max(value, ...ageBands.map(band => row[band.key])), 1);
  const unavailable = engineers.length > 0 && engineers.some(row => typeof row.openNow !== 'number');

  return <section className="ep-queue" aria-label="Current open queue">
    <header className="ep-queue-header">
      <div><h2>Current open queue</h2><p>Open calls assigned to engineers and admins across all dates</p></div>
      <dl>
        <div><dt>Assigned and open</dt><dd>{unavailable ? '—' : number.format(totals.open)}</dd></div>
        <div><dt>Open 7+ days</dt><dd>{unavailable ? '—' : number.format(totals.aged)}</dd></div>
        <div><dt>Visited, still open</dt><dd>{unavailable ? '—' : number.format(totals.visited)}</dd></div>
      </dl>
    </header>
    {selected ? <div className="ep-queue-grid">
      <section className="ep-panel ep-heatmap" aria-label="Open calls by age">
        <h3>Open calls by age</h3>
        <p>Age starts when the call is created. Select an engineer to review their queue.</p>
        <table>
          <thead><tr><th scope="col">Engineer</th>{ageBands.map(band => <th scope="col" key={band.key}>{band.label}</th>)}</tr></thead>
          <tbody>{queue.map(row => <tr key={row.name} className={selected.name === row.name ? 'is-selected' : ''}>
            <th scope="row"><button type="button" aria-pressed={selected.name === row.name} onClick={() => setSelectedName(row.name)}>
              {row.name}
            </button></th>
            {ageBands.map(band => <td key={band.key}>
              <span className={`ep-heat-cell${band.older ? ' is-older' : ''}${row[band.key] === 0 ? ' is-empty' : ''}`}
                style={{ '--heat-strength': row[band.key] ? .12 + .21 * (row[band.key] / max) : 0 }}>
                {number.format(row[band.key])}
              </span>
            </td>)}
          </tr>)}</tbody>
        </table>
      </section>
      <aside className="ep-panel ep-engineer" aria-label="Selected engineer queue">
        <div className="ep-engineer-heading">
          <span aria-hidden="true">{initials(selected.name)}</span><h3>{selected.name}</h3>
        </div>
        <dl>
          <div><dt>Open calls</dt><dd>{number.format(selected.openNow)}</dd></div>
          <div><dt>Oldest open call</dt><dd>{selected.oldestOpenDays == null ? '—' : `${number.format(selected.oldestOpenDays)}d`}</dd></div>
          <div><dt>Open 7+ days</dt><dd>{number.format(aged(selected))}</dd></div>
          <div><dt>Visited, still open</dt><dd>{number.format(selected.visitedOpen)}</dd></div>
        </dl>
        <Link to="/" state={{ engineerQueue: selected.name }} className="ep-queue-link">Review open calls</Link>
      </aside>
    </div> : <p className="ep-empty">{unavailable ? 'Current queue data is unavailable.' : 'There are no open calls assigned to this team.'}</p>}
  </section>;
}

const comparisons = [
  { value: 'completed', label: 'Most closed' },
  { value: 'pending', label: 'Most still open' },
  { value: 'totalAssigned', label: 'Most assigned' },
  { value: 'completionRate', label: 'Highest close rate' },
  { value: 'avgResolutionTime', label: 'Shortest average time' },
  { value: 'medianResolutionHours', label: 'Shortest median time' },
  { value: 'p90ResolutionHours', label: 'Shortest 90th percentile' },
  { value: 'name', label: 'Engineer name' },
];

function compare(a, b, field) {
  if (field === 'name') return a.name.localeCompare(b.name);
  if (field === 'medianResolutionHours' || field === 'p90ResolutionHours') return (a[field] ?? Infinity) - (b[field] ?? Infinity) || a.name.localeCompare(b.name);
  if (field === 'avgResolutionTime') return (averageHours(a) ?? Infinity) - (averageHours(b) ?? Infinity) || a.name.localeCompare(b.name);
  return b[field] - a[field] || a.name.localeCompare(b.name);
}

function Outcomes({ engineers, periodLabel, loading, failed, onRetry }) {
  const [sort, setSort] = useState('completed');
  const rows = [...engineers].sort((a, b) => compare(a, b, sort));
  const assigned = rows.reduce((sum, row) => sum + row.totalAssigned, 0);
  const closed = rows.reduce((sum, row) => sum + row.completed, 0);
  return <section className="ep-panel ep-outcomes" aria-label="Period outcomes" aria-busy={loading}>
    <header className="ep-outcomes-head">
      <div><h2>Period outcomes</h2><p>Calls created in the selected period and assigned to this team.</p></div>
      {rows.length > 0 && <label><span className="sr-only">Sort period outcomes</span>
        <select value={sort} onChange={event => setSort(event.target.value)}>
          {comparisons.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>}
    </header>
    {loading ? <ContentSkeleton label="engineer outcomes" variant="cards" />
      : failed ? <p className="ep-empty">Could not load outcomes. <ActionButton type="button" onClick={onRetry}>Retry</ActionButton></p>
        : rows.length === 0 ? <p className="ep-empty">No engineers to compare.</p> : <>
          <div className="ep-outcomes-summary">
            <strong>{number.format(closed)} of {number.format(assigned)} closed</strong><span>{periodLabel}</span>
          </div>
          <div className="ep-outcome-labels" aria-hidden="true">
            <span>Engineer</span><span>Assigned</span><span>Closed</span><span>Still open</span><span>Close rate</span><span>Median to close</span><span>Average to close</span><span>90th percentile</span>
          </div>
          <ul className="ep-outcome-list" role="list">
            {rows.map(row => <li key={row.name}>
              <strong className="ep-outcome-name">{row.name}</strong>
              <dl>
                <div><dt>Assigned</dt><dd>{number.format(row.totalAssigned)}</dd></div>
                <div><dt>Closed</dt><dd>{number.format(row.completed)}</dd></div>
                <div><dt>Still open</dt><dd>{number.format(row.pending)}</dd></div>
                <div><dt>Close rate</dt><dd>
                  {row.totalAssigned ? <>{row.completionRate}%<span className="ep-rate-marker" aria-hidden="true"><i style={{ width: `${row.completionRate}%` }} /></span></> : '—'}
                </dd></div>
                <div><dt>Median to close</dt><dd>{duration(row.medianResolutionHours)}</dd>
                  {row.timedCompletions > 0 && <small>{number.format(row.timedCompletions)} timed</small>}
                </div>
                <div><dt>Average to close</dt><dd>{duration(averageHours(row))}</dd></div>
                <div><dt>90th percentile</dt><dd>{duration(row.p90ResolutionHours)}</dd></div>
              </dl>
            </li>)}
          </ul>
          <p className="ep-outcomes-note">Closure times are measured from assignment to completion. The 90th percentile highlights the longer end of the timed calls.</p>
        </>}
  </section>;
}

export default function EngineerPerformance({ queueEngineers, engineers, periodLabel, loading, failed, onRetry }) {
  return <div className="ep-performance">
    {queueEngineers && <QueueSnapshot engineers={queueEngineers} />}
    <EngineerVisuals queueEngineers={queueEngineers} engineers={engineers} loading={loading} periodLabel={periodLabel} />
    <Outcomes engineers={engineers} periodLabel={periodLabel} loading={loading} failed={failed} onRetry={onRetry} />
  </div>;
}
