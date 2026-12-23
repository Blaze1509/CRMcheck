import CustomerSourceBadge from './CustomerSourceBadge';
const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const numberFormat = new Intl.NumberFormat('en-IN');

export default function CustomerWorkspaceRecords({ customers, getStatus, canEdit, onOpen, onEdit, onReset }) {
  if (customers.length === 0) {
    return <div className="cu-workspace-empty">
      <strong>No customers match these filters</strong>
      <button type="button" className="cu-workspace-reset" onClick={onReset}>Reset filters</button>
    </div>;
  }

  return <ul className="cu-workspace-records" aria-label="Customer records">
    {customers.map((customer) => {
      const initials = customer.name?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase() || '?';
      const status = getStatus(customer);
      const metrics = [
        ['Calls', customer.outsideCalls],
        ['Workshop', customer.carryInServices],
        ['Total', customer.totalInteractions],
      ];
      return <li key={customer.id} className="cu-workspace-record">
        <header>
          <span className="cu-workspace-avatar" aria-hidden="true">{initials}</span>
          <div className="cu-workspace-identity">
            <h3><button type="button" onClick={() => onOpen(customer)}>{customer.name}</button></h3>
            <CustomerSourceBadge customer={customer} />
            {customer.phone && <a href={`tel:${customer.phone}`}>{customer.phone}</a>}
            {customer.email && <a href={`mailto:${customer.email}`}>{customer.email}</a>}
          </div>
          <span className={`cu-workspace-status ${status === 'Active' ? 'is-active' : ''}`}>{status}</span>
        </header>
        <p className="cu-workspace-address">{customer.address || 'Address unavailable'}</p>
        <dl className="cu-workspace-metrics">
          {metrics.map(([label, value]) => <div key={label}>
            <dt>{label}</dt><dd>{numberFormat.format(value ?? 0)}</dd>
          </div>)}
        </dl>
        <footer>
          <div className="cu-workspace-date">
            <span>Last activity</span>
            {customer.lastActivityDate
              ? <time dateTime={customer.lastActivityDate}>{dateFormat.format(new Date(customer.lastActivityDate))}</time>
              : <strong>None recorded</strong>}
          </div>
          <div className="cu-workspace-actions">
            {canEdit && <button type="button" onClick={() => onEdit(customer)}>Edit</button>}
            <button type="button" className="cu-workspace-profile" onClick={() => onOpen(customer)}>View profile</button>
          </div>
        </footer>
      </li>;
    })}
  </ul>;
}
