// Fields GET /customers/directory returns; an edit response may carry more, but the row keeps the directory shape.
export const DIRECTORY_FIELDS = ['id', 'name', 'phone', 'email', 'address', 'outsideCalls', 'carryInServices', 'totalInteractions', 'lastActivityDate', 'createdAt'];

export function patchDirectoryRow(row, updated) {
  const next = { ...row };
  for (const field of DIRECTORY_FIELDS) if (field in updated) next[field] = updated[field];
  return next;
}

// The directory's status rule: active when the last activity is within `activeDays` of `now`.
export function directoryStatus(customer, activeDays, now = new Date()) {
  if (!customer.lastActivityDate) return 'Inactive';
  const daysSinceActivity = (now - new Date(customer.lastActivityDate)) / (1000 * 60 * 60 * 24);
  return daysSinceActivity <= activeDays ? 'Active' : 'Inactive';
}

// Where a customer came from, read from the two counters (same rule as the server's `source` filter).
export const CUSTOMER_SOURCES = {
  CALLS: { label: 'Field calls', short: 'Field' },
  CARRY_IN: { label: 'Carry-in', short: 'Carry-in' },
  BOTH: { label: 'Field + Carry-in', short: 'Both' },
};
export function customerSource(customer) {
  const calls = Number(customer?.outsideCalls) > 0;
  const carryIn = Number(customer?.carryInServices) > 0;
  if (calls && carryIn) return 'BOTH';
  if (calls) return 'CALLS';
  if (carryIn) return 'CARRY_IN';
  return null;
}

// The page filter, unchanged (the list itself is filtered by the server; exports apply this to the full list).
export function customerMatchesPage(customer, { searchQuery, statusFilter, sourceFilter = 'ALL_SOURCES', appliedDateRange, activeDays, now = new Date() }) {
  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      customer.name.toLowerCase().includes(query) ||
      customer.phone.toLowerCase().includes(query) ||
      (customer.email && customer.email.toLowerCase().includes(query)) ||
      (customer.address && customer.address.toLowerCase().includes(query));
    if (!matchesSearch) return false;
  }
  if (statusFilter !== 'ALL_STATUS') {
    const status = directoryStatus(customer, activeDays, now);
    if (statusFilter === 'ACTIVE' && status !== 'Active') return false;
    if (statusFilter === 'INACTIVE' && status !== 'Inactive') return false;
  }
  if (sourceFilter !== 'ALL_SOURCES' && customerSource(customer) !== sourceFilter) return false;
  if (appliedDateRange.type && appliedDateRange.start && appliedDateRange.end) {
    const dateField = customer[appliedDateRange.type];
    if (!dateField) return false;
    const date = new Date(dateField);
    const start = new Date(appliedDateRange.start);
    const end = new Date(appliedDateRange.end);
    end.setHours(23, 59, 59, 999);
    if (date < start || date > end) return false;
  }
  return true;
}
