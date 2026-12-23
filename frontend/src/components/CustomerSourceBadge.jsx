import { CUSTOMER_SOURCES, customerSource } from '../utils/customerDirectory';

// Label showing whether a customer came from field calls, carry-in (workshop) services, or both.
export default function CustomerSourceBadge({ customer, short = false, className = '' }) {
  const source = customerSource(customer);
  if (!source) return null;
  const { label, short: shortLabel } = CUSTOMER_SOURCES[source];
  return <span className={`cu-source cu-source--${source.toLowerCase().replace('_', '-')} ${className}`} title={`Customer source: ${label}`}>
    {short ? shortLabel : label}
  </span>;
}
