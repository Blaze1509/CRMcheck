import CallCard from './CallCard';

// Board view of the loaded queue rows. Cards are the existing CallCard, so every action
// (edit, assign, visit, complete) and its permission checks behave exactly as in the list.
const STAGES = [
  { key: 'unassigned', label: 'Unassigned', tone: 'warning', match: c => c.status !== 'COMPLETED' && !c.assignedTo },
  { key: 'assigned', label: 'With engineer', tone: 'brand', match: c => c.status !== 'COMPLETED' && c.status !== 'VISITED' && c.assignedTo },
  { key: 'visited', label: 'Visited', tone: 'violet', match: c => c.status === 'VISITED' && c.assignedTo },
  { key: 'completed', label: 'Completed', tone: 'teal', match: c => c.status === 'COMPLETED' },
];

export default function CallPipeline({ calls, selectedCalls, onSelectCall, showCheckboxes }) {
  return <div className="cf-pipeline">
    {STAGES.map(stage => {
      const rows = calls.filter(stage.match);
      return <section key={stage.key} className="cf-pipeline-col" aria-label={`${stage.label}: ${rows.length}`}>
        <header><span className={`cf-dot cf-tone-${stage.tone}`} />{stage.label}<b>{rows.length}</b></header>
        <div className="cf-pipeline-cards">
          {rows.length === 0 ? <p className="cf-empty">Nothing here</p> : rows.map(call => <CallCard key={call.id} call={call} selectedCalls={selectedCalls} onSelectCall={onSelectCall} showCheckboxes={showCheckboxes} />)}
        </div>
      </section>;
    })}
  </div>;
}
