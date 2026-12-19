import { useRef } from 'react';
import { useListMotion } from '../hooks/useMotion';
// Card grid view of the loaded customer directory rows. Opening and editing call the page's own
// handlers, so permissions and modals behave exactly as in the list view.
const DAY = 86400000;
const lastSeen = value => {
  if (!value) return 'No activity yet';
  const days = Math.floor((Date.now() - new Date(value).getTime()) / DAY);
  return days <= 0 ? 'Active today' : days === 1 ? 'Active yesterday' : days < 30 ? `Active ${days} days ago` : days < 365 ? `Active ${Math.floor(days / 30)} mo ago` : `Active ${Math.floor(days / 365)} yr ago`;
};

export default function CustomerCards({ customers, getStatus, canEdit, onOpen, onEdit }) {
  const listRef = useRef(null);
  useListMotion(listRef, '> li', customers.length);
  if (customers.length === 0) {
    return <div className="dc-empty-state"><strong>No customers found</strong><span>Try adjusting your search or filters.</span></div>;
  }
  return <ul ref={listRef} className="cu-cards">
    {customers.map(customer => {
      const calls = Number(customer.outsideCalls) || 0;
      const shop = Number(customer.carryInServices) || 0;
      const total = Number(customer.totalInteractions) || 0;
      const active = getStatus(customer) === 'Active';
      return <li key={customer.id} className="cu-card">
        <header>
          <span className="cu-card-avatar">{(customer.name || '?').charAt(0).toUpperCase()}</span>
          <div className="cu-card-id">
            <button type="button" onClick={() => onOpen(customer)}>{customer.name}</button>
            <span>{customer.phone}</span>
          </div>
          <span className={`cu-card-status ${active ? 'is-active' : 'is-inactive'}`}>{active ? 'Active' : 'Inactive'}</span>
        </header>
        {(customer.address || customer.email) && <p className="cu-card-contact">{customer.address || customer.email}</p>}
        <dl className="cu-card-stats">
          <div><dt>Field calls</dt><dd>{calls}</dd></div>
          <div><dt>Workshop</dt><dd>{shop}</dd></div>
          <div><dt>Touchpoints</dt><dd>{total}</dd></div>
        </dl>
        <div className="cu-card-mix" aria-hidden="true">
          {calls + shop === 0 ? <span className="is-empty" /> : <>
            {calls > 0 && <span className="is-calls" style={{ flexGrow: calls }} />}
            {shop > 0 && <span className="is-shop" style={{ flexGrow: shop }} />}
          </>}
        </div>
        <footer>
          <small>{lastSeen(customer.lastActivityDate)}</small>
          <div>
            {canEdit && <button type="button" className="cu-card-edit" onClick={() => onEdit(customer)}>Edit</button>}
            <button type="button" className="cu-card-open" onClick={() => onOpen(customer)}>View profile</button>
          </div>
        </footer>
      </li>;
    })}
  </ul>;
}
