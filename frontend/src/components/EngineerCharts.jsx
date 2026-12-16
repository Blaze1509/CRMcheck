const number = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 });

export default function EngineerCharts({ engineers }) {
  if (!engineers.length) return null;
  const maximum = Math.max(1, ...engineers.flatMap(row => [Number(row.totalAssigned) || 0, Number(row.completed) || 0, Number(row.pending) || 0]));
  const maxHours = Math.max(1, ...engineers.map(row => Number(row.avgResolutionTime) || 0));
  return <section className="crm-analytics-composition" aria-label="Engineer performance charts">
    <div className="crm-chart-panel crm-chart-panel--workload">
      <header><div><span className="crm-section-kicker">TEAM WORKLOAD</span><h2>Assignments &amp; outcomes</h2><p>Compare assigned, completed and pending calls for each engineer.</p></div><div className="crm-chart-legend"><span className="crm-tone-brand"><i />Assigned</span><span className="crm-tone-teal"><i />Completed</span><span className="crm-tone-warning"><i />Pending</span></div></header>
      <div className="crm-engineer-chart">
        {engineers.map(row => <div className="crm-engineer-bar-group" key={row.name}>
          <strong>{row.name}</strong>
          <div>{[{ label: 'Assigned', value: row.totalAssigned, tone: 'brand' }, { label: 'Completed', value: row.completed, tone: 'teal' }, { label: 'Pending', value: row.pending, tone: 'warning' }].map(item => <div key={item.label} className={`crm-engineer-bar crm-tone-${item.tone}`}><span className="sr-only">{item.label}</span><svg viewBox="0 0 400 8" preserveAspectRatio="none" aria-hidden="true"><rect width="400" height="8" rx="3" className="crm-chart-track" /><rect width={400 * (Number(item.value) || 0) / maximum} height="8" rx="3" className="crm-chart-fill" /></svg><span>{number(item.value)}</span></div>)}</div>
        </div>)}
      </div>
      <footer><span>0 calls</span><span>{number(maximum)} calls</span></footer>
    </div>
    <div className="crm-chart-panel">
      <header><span className="crm-section-kicker">RESOLUTION</span><h2>Time to completion</h2><p>Average resolution time, in hours. Zero means no timed resolutions.</p></header>
      <div className="crm-resolution-chart">{engineers.map(row => <div key={row.name} className="crm-tone-brand"><div><strong>{row.name}</strong><span>{Number(row.avgResolutionTime) > 0 ? `${number(row.avgResolutionTime)}h` : 'N/A'}</span></div><svg viewBox="0 0 240 7" preserveAspectRatio="none" aria-hidden="true"><rect width="240" height="7" rx="3" className="crm-chart-track" /><rect width={240 * (Number(row.avgResolutionTime) || 0) / maxHours} height="7" rx="3" className="crm-chart-fill" /></svg></div>)}</div>
    </div>
    <div className="crm-chart-panel crm-chart-panel--rates">
      <header><span className="crm-section-kicker">COMPLETION</span><h2>Completion rate by engineer</h2></header>
      <div className="crm-rate-chart">{engineers.map(row => <div key={row.name}><strong>{row.name}</strong><svg viewBox="0 0 400 18" preserveAspectRatio="none" aria-hidden="true"><path d="M5 9H395" className="crm-rate-track" /><circle cx={5 + 390 * Math.max(0, Math.min(100, Number(row.completionRate) || 0)) / 100} cy="9" r="5" /></svg><span>{number(row.completionRate)}%</span></div>)}</div>
      <footer><span>0%</span><span>100%</span></footer>
    </div>
  </section>;
}
