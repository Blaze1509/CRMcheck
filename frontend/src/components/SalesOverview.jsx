import { SalesIcon } from '../utils/salesUi';

const formatCount = new Intl.NumberFormat('en-IN');
const tileCount = 24;

function ChannelActivity({ title, icon, filtered, total }) {
  const all = Number(total) || 0;
  const matching = Number(filtered) || 0;
  const share = all > 0 ? Math.min(1, Math.max(0, matching / all)) : 0;

  return <article className="sa-overview-channel">
    <header className="sa-overview-heading">
      <span className="sa-overview-icon"><SalesIcon name={icon} size={17} /></span>
      <h3>{title}</h3>
    </header>
    <div className="sa-overview-channel-body">
      <dl className="sa-overview-counts">
        <div><dt>Matching filters</dt><dd>{formatCount.format(matching)}</dd></div>
        <div><dt>Total for these firms</dt><dd>{formatCount.format(all)}</dd></div>
      </dl>
      <div className="sa-overview-share">
        <div className="sa-overview-tiles" aria-hidden="true">
          {Array.from({ length: tileCount }, (_, index) => {
            const fill = Math.min(1, Math.max(0, share * tileCount - index));
            return <span key={index} style={{ '--tile-fill': `${fill * 100}%` }} />;
          })}
        </div>
        <span>{all ? <><b>{Math.round(share * 100)}%</b> of total</> : 'No activity yet'}</span>
      </div>
    </div>
  </article>;
}

export default function SalesOverview({ scopeTotal, total, stats, loading }) {
  return <section className="sa-overview" aria-label="Sales summary" aria-busy={loading}>
    <article className="sa-overview-directory">
      <header className="sa-overview-heading">
        <span className="sa-overview-icon"><SalesIcon name="building" size={17} /></span>
        <h3>Sales directory</h3>
      </header>
      <dl className="sa-overview-firms">
        <div><dt>Firms in your scope</dt><dd>{formatCount.format(scopeTotal ?? total)}</dd></div>
        <div><dt>Matching filters</dt><dd>{formatCount.format(total)}</dd></div>
      </dl>
    </article>
    <ChannelActivity title="Field visits" icon="pin" filtered={stats.filteredVisits} total={stats.totalVisits} />
    <ChannelActivity title="Sales calls" icon="phone" filtered={stats.filteredCalls} total={stats.totalCalls} />
  </section>;
}
