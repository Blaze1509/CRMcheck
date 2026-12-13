import { buildSalesActivityIndex } from './salesActivity';

const NAME_FIELDS = ['firmName', 'contactPerson1Name', 'contactPerson2Name', 'accountContactName', 'city', 'createdBy'];

// SalesDashboard's search rule: name fields match anywhere, other fields match from the start.
export function salesSearchMatches(entry, filterField, searchQuery) {
  if (!searchQuery.trim()) return true;
  const q = searchQuery.toLowerCase();
  if (filterField === 'anyName') {
    return [entry.contactPerson1Name, entry.contactPerson2Name, entry.accountContactName].filter(Boolean).map(n => n.toLowerCase()).some(n => n.includes(q));
  }
  if (filterField === 'anyNumber') {
    return [entry.contactPerson1Number, entry.contactPerson2Number, entry.accountContactNumber].filter(Boolean).map(n => n.toLowerCase()).some(n => n.startsWith(q));
  }
  const value = entry[filterField];
  if (!value) return false;
  const v = value.toLowerCase();
  return NAME_FIELDS.includes(filterField) ? v.includes(q) : v.startsWith(q);
}

// Browser-local day bounds for the date range (start 00:00, end 23:59:59.999), as the page always used.
export function salesDateInstants({ startDate, endDate }) {
  const from = startDate ? new Date(startDate) : null;
  const to = endDate ? new Date(endDate) : null;
  if (from) from.setHours(0, 0, 0, 0);
  if (to) to.setHours(23, 59, 59, 999);
  return { from, to };
}

// The page filter, unchanged. The list is now filtered by the server (backend services/salesList.ts, tested
// against this rule and utils/salesActivity.js); exports apply it to the complete entries and logs.
export function filterSalesEntries(entries, logs, { filterField, searchQuery, cityFilter, areaFilter, entryFilter, salesExecutiveFilter, dateRange }) {
  const activity = buildSalesActivityIndex(logs, { entryFilter, salesExecutiveFilter, startDate: dateRange.startDate, endDate: dateRange.endDate });
  const { from, to } = salesDateInstants(dateRange);
  const dateActive = dateRange.startDate || dateRange.endDate;
  const inRange = (value) => {
    if (!value) return false;
    const d = new Date(value);
    return (!from || d >= from) && (!to || d <= to);
  };
  return entries.filter(entry => {
    const targetUser = salesExecutiveFilter !== 'ALL' ? salesExecutiveFilter : null;
    if (entryFilter === 'CREATED_BY' || entryFilter === 'ALL') {
      if (targetUser && entry.createdBy !== targetUser) return false;
      if (dateActive && !inRange(entry.createdAt)) return false;
    }
    if (entryFilter === 'VISITED_BY' && !activity.get(entry.id)?.visitMatches) return false;
    if (entryFilter === 'CALLED_BY' && !activity.get(entry.id)?.callMatches) return false;
    if (!salesSearchMatches(entry, filterField, searchQuery)) return false;
    if (cityFilter !== 'ALL' && entry.city !== cityFilter) return false;
    if (areaFilter !== 'ALL' && entry.area !== areaFilter) return false;
    return true;
  });
}
