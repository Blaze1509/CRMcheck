import { dateRangeInstants } from './serviceFilters';

// The Dashboard filter, unchanged. The list is now filtered by the server (backend services/callList.ts, tested
// against this rule); exports still apply it to the full list.
export function callMatchesPage(call, { user, filter, searchQuery, statusFilter, categoryFilter, userFilterType, selectedUser, appliedDateFilter }) {
  const isEngineerRole = user?.role === 'ENGINEER';
  let tabMatch = true;
  if (filter === 'ALL') tabMatch = true;
  else if (filter === 'MY_CALLS') tabMatch = call.createdBy === user?.username;
  else if (filter === 'MY_TASKS') tabMatch = call.assignedTo === user?.username;
  else if (filter === 'MY_CREATED') tabMatch = call.createdBy === user?.username;
  else if (filter === 'ASSIGNED_TO_ME') tabMatch = call.assignedTo === user?.username;
  else if (filter === 'ASSIGNED_AND_PENDING') tabMatch = call.assignedTo && call.status !== 'COMPLETED';
  else if (filter === 'PENDING') {
    tabMatch = isEngineerRole ? (call.assignedTo === user?.username && call.status !== 'COMPLETED') : (!call.assignedTo && call.status !== 'COMPLETED');
  } else if (filter === 'COMPLETED') {
    tabMatch = isEngineerRole ? (call.assignedTo === user?.username && call.status === 'COMPLETED') : (call.status === 'COMPLETED');
  }
  if (!tabMatch) return false;
  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      (call.customerName || '').toLowerCase().includes(query) ||
      (call.phone || '').toLowerCase().includes(query) ||
      (call.category || '').toLowerCase().includes(query) ||
      (call.problem || '').toLowerCase().includes(query);
    if (!matchesSearch) return false;
  }
  if (statusFilter !== 'ALL_STATUS' && call.status !== statusFilter) return false;
  if (categoryFilter !== 'ALL_CATEGORIES' && call.category !== categoryFilter) return false;
  if (userFilterType !== 'ALL_USERS' && selectedUser !== 'ALL') {
    if (userFilterType === 'CREATED_BY' && call.createdBy !== selectedUser) return false;
    if (userFilterType === 'ASSIGNED_BY' && call.assignedBy !== selectedUser) return false;
    if (userFilterType === 'ASSIGNED_TO' && call.assignedTo !== selectedUser) return false;
    if (userFilterType === 'COMPLETED_BY' && call.completedBy !== selectedUser) return false;
  }
  const range = dateRangeInstants(appliedDateFilter);
  if (range) {
    const callDate = call[appliedDateFilter.type];
    if (!callDate) return false;
    const date = new Date(callDate);
    if (date < range.from || date > range.to) return false;
  }
  return true;
}

// Browser-local "today" boundaries, exactly as the dashboard's Today card computed them.
export function todayInstants(now = new Date()) {
  return { todayFrom: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(), todayTo: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString() };
}
