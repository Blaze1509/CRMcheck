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

// The page's date range as instants: both days in local time (a bare "YYYY-MM-DD" would parse as UTC,
// which in India drops everything logged before 05:30 on the first day).
export function dateRangeInstants({ type, start, end }) {
  if (!type || !start || !end) return null;
  return { from: new Date(`${start}T00:00:00`), to: new Date(`${end}T23:59:59.999`) };
}
