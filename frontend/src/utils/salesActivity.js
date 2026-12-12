// Index each activity once so filtering/counting does not rescan the whole history per row.
export function buildSalesActivityIndex(logs, { entryFilter = 'ALL', salesExecutiveFilter = 'ALL', startDate = '', endDate = '' } = {}) {
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;
  if (start) start.setHours(0, 0, 0, 0);
  if (end) end.setHours(23, 59, 59, 999);
  const index = new Map();
  for (const log of logs) {
    if (log.logType !== 'VISIT' && log.logType !== 'CALL') continue;
    let activity = index.get(log.salesEntryId);
    if (!activity) {
      activity = { visitMatches: false, callMatches: false, visitCount: 0, callCount: 0 };
      index.set(log.salesEntryId, activity);
    }
    const date = start || end ? new Date(log.loggedAt) : null;
    const matchesDate = !date || (Number.isFinite(date.getTime()) && (!start || date >= start) && (!end || date <= end));
    const matchesUser = salesExecutiveFilter === 'ALL' || log.loggedBy === salesExecutiveFilter;
    if (matchesDate && matchesUser) activity[log.logType === 'VISIT' ? 'visitMatches' : 'callMatches'] = true;
    if (matchesDate && (entryFilter === 'CREATED_BY' || matchesUser)) activity[log.logType === 'VISIT' ? 'visitCount' : 'callCount']++;
  }
  return index;
}
