import AnimatedCounter from './AnimatedCounter';
import { NavLink } from 'react-router-dom';

const number = value => Number(value || 0).toLocaleString('en-IN');

/** A scope-wide snapshot from existing server counters, never from the loaded page. */
export function RecordOverview({ title, total, description, metrics, distribution = false, ref }) {
  const maximum = Math.max(1, ...metrics.map(item => Number(item.value) || 0));
  const sum = metrics.reduce((value, item) => value + (Number(item.value) || 0), 0);
  return <section ref={ref} className="crm-overview" aria-label={title}>
    <div className="crm-overview-total">
      <span className="crm-section-kicker">{title}</span>
      <strong><AnimatedCounter value={Number(total) || 0} /></strong>
      <p>{description}</p>
    </div>
    <div className="crm-overview-breakdown">
      {distribution && <div className="crm-status-track" aria-hidden="true">
        {metrics.filter(item => Number(item.value) > 0).map(item => <span key={item.label} className={`crm-tone-${item.tone || 'brand'}`} style={{ flexGrow: Number(item.value) }} />)}
        {sum === 0 && <span className="crm-tone-neutral" style={{ flexGrow: 1 }} />}
      </div>}
      <dl className={distribution ? 'crm-overview-stages' : 'crm-overview-bars'}>
        {metrics.map(item => <div key={item.label} className={`crm-overview-measure crm-tone-${item.tone || 'brand'}`}>
          <dt><i aria-hidden="true" />{item.label}</dt>
          <dd>{number(item.value)}</dd>
          {!distribution && <svg viewBox="0 0 240 5" preserveAspectRatio="none" aria-hidden="true"><rect width="240" height="5" rx="2.5" className="crm-chart-track" /><rect width={240 * Math.max(0, Number(item.value) || 0) / maximum} height="5" rx="2.5" className="crm-chart-fill" /></svg>}
        </div>)}
      </dl>
    </div>
  </section>;
}

/** Search stays prominent; optional refinements stay together and retain feature-owned state. */
export function QueryToolbar({ title, total, loaded, tabs, actions, children }) {
  return <div className="crm-query-toolbar">
    <div className="crm-collection-heading"><div><h2>{title}</h2><span>{loaded === total ? `${number(total)} records` : `${number(loaded)} of ${number(total)} records loaded`}</span></div>{actions && <div className="crm-collection-actions">{actions}</div>}</div>
    {tabs && <div className="crm-view-navigation">{tabs}</div>}
    <div className="crm-query-controls">{children}</div>
  </div>;
}

export function TeamSummary({ users }) {
  const roles = [...new Set(users.map(person => person.role))].sort();
  return <div className="crm-team-summary"><div><span className="crm-section-kicker">TEAM DIRECTORY</span><strong>{number(users.length)} <small>members</small></strong></div><dl>{roles.map(role => <div key={role}><dt>{role?.replaceAll('_', ' ')}</dt><dd>{number(users.filter(person => person.role === role).length)}</dd></div>)}</dl></div>;
}

export function FilterDetails({ children, active = false, label = 'Refine results' }) {
  return <details className="crm-filter-details" open={active || undefined}>
    <summary><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>{label}{active && <span>Applied</span>}<svg className="crm-disclosure-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></summary>
    <div className="crm-filter-fields">{children}</div>
  </details>;
}

export function SettingsFrame({ children }) {
  return <div className="crm-settings-layout"><aside className="crm-settings-rail"><span className="crm-section-kicker">CONFIGURATION</span><h2>Workspace settings</h2><p>Manage the shared information used by your service and sales teams.</p><nav aria-label="Settings sections">{[{ to: '/settings/categories', title: 'Categories', detail: 'Service classifications' }, { to: '/settings/brands', title: 'Brands', detail: 'Partners & product catalog' }, { to: '/settings/locations', title: 'Locations', detail: 'Dispatch hubs' }].map(item => <NavLink key={item.to} to={item.to} className={({ isActive }) => isActive ? 'is-active' : ''}><strong>{item.title}</strong><span>{item.detail}</span><span aria-hidden="true">↗</span></NavLink>)}</nav></aside><div className="crm-settings-content">{children}</div></div>;
}

export function IntakeLayout({ brand, intro, children }) {
  return <div className="crm-intake-shell"><header className="crm-intake-brand">{brand}</header><div className="crm-intake-layout"><aside className="crm-intake-context">{intro}<div className="crm-intake-guidance"><span className="crm-section-kicker">BEFORE YOU SUBMIT</span><p>Check your contact and request details. Fields marked with an asterisk are required.</p></div></aside><section className="crm-intake-form" aria-label="Request details">{children}</section></div></div>;
}
