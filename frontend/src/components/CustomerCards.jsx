import { useRef } from 'react';
import { useListMotion } from '../hooks/useMotion';
import CustomerSourceBadge from './CustomerSourceBadge';
// Card grid view of the loaded customer directory rows. Opening and editing call the page's own
// handlers, so permissions and modals behave exactly as in the list view.
const DAY = 86400000;
const number = new Intl.NumberFormat('en-IN');
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const lastSeen = value => {
  const recorded = value ? new Date(value) : null;
  if (!recorded || !Number.isFinite(recorded.getTime())) return 'No activity recorded';
  const days = Math.floor((Date.now() - recorded.getTime()) / DAY);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : date.format(recorded);
};

export default function CustomerCards({ customers, getStatus, canEdit, onOpen, onEdit }) {
  const listRef = useRef(null);
  useListMotion(listRef, '> li', customers.length);
  if (customers.length === 0) {
    return <div className="dc-empty-state"><strong>No customers found</strong><span>Try adjusting your search or filters.</span></div>;
  }
  return <ul ref={listRef} className="cu-cards">
    {customers.map(customer => {
      const active = getStatus(customer) === 'Active';
      const initials = customer.name?.match(/\S+/g)?.slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() || '?';
      const recorded = customer.lastActivityDate;
      const activity = lastSeen(recorded);

      return <li key={customer.id} className={`cu-card${active ? ' is-active' : ''}`}>
        <header>
          <span className="cu-card-avatar" aria-hidden="true">{initials}</span>
          <div className="cu-card-id">
            <h3><button type="button" onClick={() => onOpen(customer)}>{customer.name}</button></h3>
            <CustomerSourceBadge customer={customer} />
            <div className="cu-card-contact">
              {customer.phone && <a href={`tel:${customer.phone}`}>{customer.phone}</a>}
              {(customer.address || customer.email) && <span>{customer.address || customer.email}</span>}
            </div>
          </div>
          <span className="cu-card-status">{active ? 'Active' : 'Inactive'}</span>
        </header>
        <dl className="cu-card-metrics">
          <div><dt>Field calls</dt><dd>{number.format(Number(customer.outsideCalls) || 0)}</dd></div>
          <div><dt>Workshop</dt><dd>{number.format(Number(customer.carryInServices) || 0)}</dd></div>
          <div><dt>Total</dt><dd>{number.format(Number(customer.totalInteractions) || 0)}</dd></div>
        </dl>
        <footer>
          <div className="cu-card-date">
            <span>Last activity</span>
            {activity === 'No activity recorded' ? <strong>{activity}</strong> : <time dateTime={recorded}>{activity}</time>}
          </div>
          <div className="cu-card-actions">
            {canEdit && <button type="button" className="cu-card-edit" onClick={() => onEdit(customer)}>Edit</button>}
            <button type="button" className="cu-card-open" onClick={() => onOpen(customer)}>View profile</button>
          </div>
        </footer>
      </li>;
    })}
  </ul>;
}
