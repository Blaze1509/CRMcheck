// The Carry-in page filter, unchanged. The list is now filtered by the server (backend services/serviceList.ts,
// tested against this rule); exports still apply it to the full list.
export function serviceMatchesPage(service, { searchQuery, statusFilter, categoryFilter, userFilterType, selectedUser, appliedDateFilter }) {
  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      (service.customerName || '').toLowerCase().includes(query) ||
      (service.phone || '').toLowerCase().includes(query) ||
      (service.category || '').toLowerCase().includes(query) ||
      (service.serviceDescription || '').toLowerCase().includes(query);
    if (!matchesSearch) return false;
  }
  if (statusFilter !== 'ALL_STATUS' && service.status !== statusFilter) return false;
  if (categoryFilter !== 'ALL_CATEGORIES' && service.category !== categoryFilter) return false;
  if (userFilterType !== 'ALL_USERS' && selectedUser !== 'ALL') {
    if (userFilterType === 'CREATED_BY' && service.createdBy !== selectedUser) return false;
    if (userFilterType === 'COMPLETED_BY' && service.completedBy !== selectedUser) return false;
    if (userFilterType === 'DELIVERED_BY' && service.deliveredBy !== selectedUser) return false;
  }
  const range = dateRangeInstants(appliedDateFilter);
  if (range) {
    const serviceDate = service[appliedDateFilter.type];
    if (!serviceDate) return false;
    const date = new Date(serviceDate);
    if (date < range.from || date > range.to) return false;
  }
  return true;
}

// The page's date range as instants: start parsed as given, end extended to 23:59:59.999 local time.
export function dateRangeInstants({ type, start, end }) {
  if (!type || !start || !end) return null;
  const to = new Date(end);
  to.setHours(23, 59, 59, 999);
  return { from: new Date(start), to };
}
