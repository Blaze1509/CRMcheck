// Service-call figures for the dashboard, computed from the caller's call list.
export const DAY = 24 * 60 * 60 * 1000;
export const AGING_DAYS = 3;
export const fmt = value => Number(value || 0).toLocaleString('en-IN');
export const startOfDay = date => { const d = new Date(date); d.setHours(0, 0, 0, 0); return d; };
export const dayKey = date => { const d = new Date(date); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
export const isoDate = date => { const d = new Date(date); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const isOpen = call => call.status !== 'COMPLETED';
const hasAssignee = call => Boolean(call.assignedTo);
export const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
export const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

// `settled`: totals of old finished calls, { assignedTo, category, count, resolved, resolutionDays } per group.
export function computeInsights(calls, now = new Date(), settled = []) {
  const today = startOfDay(now);
  const yesterday = new Date(today.getTime() - DAY);
  const agingCutoff = new Date(today.getTime() - (AGING_DAYS - 1) * DAY); // created on or before today-3
  const weekAgo = new Date(today.getTime() - 6 * DAY);
  const open = calls.filter(isOpen);
  const unassigned = open.filter(c => !hasAssignee(c));
  const assignedOpen = open.filter(hasAssignee);
  const visited = open.filter(c => c.status === 'VISITED');
  const completed = calls.filter(c => c.status === 'COMPLETED');
  const aging = open.filter(c => new Date(c.createdAt) < agingCutoff);
  const agingAssigned = assignedOpen.filter(c => new Date(c.createdAt) < agingCutoff);
  const agingUnassigned = unassigned.filter(c => new Date(c.createdAt) < agingCutoff);
  const todayCalls = calls.filter(c => new Date(c.createdAt) >= today);
  const yesterdayCalls = calls.filter(c => { const t = new Date(c.createdAt); return t >= yesterday && t < today; });
  const completedToday = completed.filter(c => c.completedAt && new Date(c.completedAt) >= today);
  const completedWeek = completed.filter(c => c.completedAt && new Date(c.completedAt) >= weekAgo);
  const receivedWeek = calls.filter(c => new Date(c.createdAt) >= weekAgo);
  const dcPending = calls.filter(c => c.dcRequired && c.dcStatus !== 'COMPLETED' && c.status === 'COMPLETED');
  const repeat = open.filter(c => Number(c.callCount) > 1);
  const oldestOpen = open.reduce((oldest, c) => (!oldest || new Date(c.createdAt) < new Date(oldest.createdAt) ? c : oldest), null);

  const tally = (list, key) => Object.entries(list.reduce((acc, c) => { const k = c[key]; if (k) acc[k] = (acc[k] || 0) + 1; return acc; }, {})).sort((a, b) => b[1] - a[1]);
  const workload = tally(assignedOpen, 'assignedTo');
  const categoriesWeek = tally(receivedWeek, 'category');
  const categoryTotals = Object.fromEntries(tally(calls, 'category'));
  for (const { category, count } of settled) if (category) categoryTotals[category] = (categoryTotals[category] || 0) + count;
  const categoriesAll = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const closers = tally(completedWeek, 'completedBy');

  const resolutionDays = completed.filter(c => c.completedAt).map(c => (new Date(c.completedAt) - new Date(c.createdAt)) / DAY).filter(d => d >= 0);
  const resolvedCount = settled.reduce((sum, group) => sum + group.resolved, resolutionDays.length);
  const resolvedDays = settled.reduce((sum, group) => sum + group.resolutionDays, resolutionDays.reduce((a, b) => a + b, 0));
  const avgResolution = resolvedCount ? resolvedDays / resolvedCount : null;

  return {
    total: settled.reduce((sum, group) => sum + group.count, calls.length), open, unassigned, assignedOpen, visited, completed, aging, agingAssigned, agingUnassigned,
    todayCalls, yesterdayCalls, completedToday, completedWeek, receivedWeek, dcPending, repeat, oldestOpen,
    workload, categoriesWeek, categoriesAll, closers, avgResolution, agingCutoff,
    oldestDays: oldestOpen ? Math.floor((today - startOfDay(oldestOpen.createdAt)) / DAY) : 0,
  };
}

