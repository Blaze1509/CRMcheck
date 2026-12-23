import PageSkeleton, { ContentSkeleton } from '../components/LoadingSkeleton';
import { ActionButton } from '../components/AsyncAction';
import { QueryToolbar, FilterDetails } from '../components/RecordWorkspace';
import InsightsPanel from '../components/InsightsPanel';
import { PageHeader } from '../components/WorkspaceUI';
import ResponsiveView from '../components/ResponsiveView';
import { useLocation } from 'react-router-dom';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ServiceOverview, ServicePriorities, ServiceAnalytics } from '../components/ServiceInsights';
import { computeInsights } from '../utils/serviceInsights';
import { readCurrentInsightsOpen } from '../utils/insightsPreference';
import CallPipeline from '../components/CallPipeline';
import ListRefreshStatus from '../components/ListRefreshStatus';
import useCallStore from '../store/callStore';
import { callMatchesPage, todayInstants } from '../utils/callFilters';
import { dateRangeInstants } from '../utils/serviceFilters';
import useAuthStore from '../store/authStore';
import useCategoryStore from '../store/categoryStore';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import AddCallForm from '../components/AddCallForm';
import CallCard from '../components/CallCard';
import CallTable from '../components/CallTable';
import ExportModal from '../components/ExportModal';
import BulkDeleteModal from '../components/BulkDeleteModal';
import ShareModal from '../components/ShareModal';
import { exportCallsToExcel } from '../utils/excelExport';
import { animatePageHeader } from '../utils/animations';
import { prefersReducedMotion } from '../utils/motion';
import { useScrollReveal } from '../hooks/useMotion';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const { state } = useLocation();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedCalls, setSelectedCalls] = useState([]);
  const { user, token } = useAuthStore();
  const engineerQueue = user?.role === 'HOST' && typeof state?.engineerQueue === 'string' && state.engineerQueue !== 'ALL' ? state.engineerQueue : '';
  const [filter, setFilter] = useState(engineerQueue ? 'ASSIGNED_AND_PENDING' : user?.role === 'ADMIN' || user?.role === 'HOST' ? 'ALL' : 'MY_TASKS');
  const [dateFilter, setDateFilter] = useState({ type: '', start: '', end: '' });
  const [appliedDateFilter, setAppliedDateFilter] = useState({ type: '', start: '', end: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL_STATUS');
  const [categoryFilter, setCategoryFilter] = useState('ALL_CATEGORIES');
  const [userFilterType, setUserFilterType] = useState(engineerQueue ? 'ASSIGNED_TO' : 'ALL_USERS');
  const [selectedUser, setSelectedUser] = useState(engineerQueue || 'ALL');

  const headerRef = useRef(null);
  const pageRef = useRef(null);

  const { calls, total, scopeTotal, counters, users: callUsers, completedIds, loaded, loading: callsLoading, loadingMore, failed: listFailed, fetchCallPage, refreshCalls, fetchAllCalls, fetchCallInsights, bulkDeleteCalls } = useCallStore();
  const { users, fetchUsers } = useAuthStore();
  const { categories, fetchCategories } = useCategoryStore();
  const [queueView, setQueueView] = useState('list');
  const queueRef = useRef(null);

  // Overview charts read the user's whole call scope once, then again whenever the server counters move
  // (counters change on every create/assign/visit/complete/delete event this page receives).
  const [insightCalls, setInsightCalls] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightsUpdatedAt, setInsightsUpdatedAt] = useState(null);
  const [waitForOverview] = useState(readCurrentInsightsOpen);
  const counterKey = `${counters.total}|${counters.today}|${counters.pending}|${counters.completed}`;
  useEffect(() => {
    // Wait for the first page: its counters settle the key, so the full scope is read once, not once per key change.
    if (!loaded) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      fetchCallInsights()
        .then(rows => { if (alive) { setInsightCalls(rows); setInsightsUpdatedAt(new Date()); } })
        .catch(() => {})
        .finally(() => { if (alive) setInsightsLoading(false); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [loaded, counterKey, fetchCallInsights]);
  const insights = useMemo(() => computeInsights(insightCalls), [insightCalls]);
  // Tiles that open the queue count what the queue will show: an engineer's tabs list only calls assigned to them.
  const isEngineer = user?.role === 'ENGINEER';
  const canManageQueue = ['HOST', 'ADMIN'].includes(user?.role);
  const queueInsights = useMemo(() => isEngineer ? computeInsights(insightCalls.filter(call => call.assignedTo === user.username)) : insights, [isEngineer, insightCalls, insights, user?.username]);

  // A05: live events refresh this list only while the page is mounted.
  useEffect(() => useCallStore.getState().attachView(), []);
  useRealtimeRefresh(() => Promise.all([refreshCalls(), fetchCategories({ force: true }), ...(['HOST', 'ADMIN'].includes(user?.role) ? [fetchUsers()] : [])]));

  useEffect(() => {
    fetchCategories();
    if ((user?.role === 'HOST' || user?.role === 'ADMIN')) {
      fetchUsers();
    }
  }, [user?.role, fetchCategories, fetchUsers]);

  const getFilterOptions = () => {
    if (user?.role === 'HOST') {
      return ['ALL', 'MY_CALLS', 'ASSIGNED_AND_PENDING', 'PENDING', 'COMPLETED'];
    } else if (user?.role === 'ADMIN') {
      return ['ALL', 'MY_CALLS', 'ASSIGNED_TO_ME', 'ASSIGNED_AND_PENDING', 'PENDING', 'COMPLETED'];
    } else if (user?.role === 'ENGINEER') {
      return ['MY_TASKS', 'MY_CREATED', 'PENDING', 'COMPLETED'];
    } else {
      return ['MY_TASKS', 'MY_CREATED', 'PENDING', 'COMPLETED'];
    }
  };

  const [sortConfig, setSortConfig] = useState(engineerQueue ? { key: 'date', direction: 'asc' } : { key: null, direction: null });
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const range = dateRangeInstants(appliedDateFilter);
  const pageQuery = {
    tab: filter, q: debouncedSearch,
    status: statusFilter !== 'ALL_STATUS' ? statusFilter : '', category: categoryFilter !== 'ALL_CATEGORIES' ? categoryFilter : '',
    ...(userFilterType !== 'ALL_USERS' && selectedUser !== 'ALL' ? { userType: userFilterType, user: selectedUser } : {}),
    ...(range ? { dateField: appliedDateFilter.type, from: range.from.toISOString(), to: range.to.toISOString() } : {}),
    ...(sortConfig.key && sortConfig.direction ? { sort: sortConfig.key, dir: sortConfig.direction } : {}),
    ...todayInstants(),
  };
  useEffect(() => {
    fetchCallPage(pageQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pageQuery is derived from exactly these inputs
  }, [filter, debouncedSearch, statusFilter, categoryFilter, userFilterType, selectedUser, appliedDateFilter.type, appliedDateFilter.start, appliedDateFilter.end, sortConfig.key, sortConfig.direction]);

  // Overview tiles and chart legends narrow the queue with the same server-side filters as the toolbar.
  const applyQuickFilter = ({ tab, status, date, sort } = {}) => {
    const options = getFilterOptions();
    // Engineers have no "assigned & pending" tab; their PENDING tab is the same set (own calls still open).
    const target = tab === 'ASSIGNED_AND_PENDING' && isEngineer ? 'PENDING' : tab;
    setFilter(target && options.includes(target) ? target : options[0]);
    setStatusFilter(status || 'ALL_STATUS');
    setCategoryFilter('ALL_CATEGORIES');
    setUserFilterType('ALL_USERS');
    setSelectedUser('ALL');
    setSearchQuery('');
    const nextDate = date || { type: '', start: '', end: '' };
    setDateFilter(nextDate);
    setAppliedDateFilter(nextDate);
    setSortConfig(sort || { key: null, direction: null });
    scrollAfterInsights.current = insightsLoading;
    queueRef.current?.focus({ preventScroll: true });
    queueRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };

  // A tile clicked while the charts above are still loading: they grow and push the queue down, so go to it again.
  const scrollAfterInsights = useRef(Boolean(engineerQueue));
  useEffect(() => {
    if (insightsLoading || !scrollAfterInsights.current) return;
    scrollAfterInsights.current = false;
    queueRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }, [insightsLoading]);

  // Rows arrive filtered and sorted by the server (one or more loaded pages).
  const filteredCalls = calls;
  const loadMoreButton = calls.length < total && (
    <div className="flex flex-col items-center gap-1 py-4">
      <ActionButton type="button" onClick={() => fetchCallPage(pageQuery, { append: true })} disabled={loadingMore}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg border border-stroke bg-white text-charcoal hover:bg-canvas-alt disabled:opacity-60">
        {loadingMore ? 'Loading…' : 'Load more'}
      </ActionButton>
      <p className="text-[11px] text-charcoal-muted">Showing {calls.length} of {total}</p>
    </div>
  );

  // "Select all" covers every COMPLETED call in the filtered set, including rows not loaded yet (as before).
  const completedCalls = completedIds.map(id => ({ id }));
  const isAllSelected = completedCalls.length > 0 && selectedCalls.length === completedCalls.length;

  const handleSelectAll = () => {
    if (isAllSelected) {
      setSelectedCalls([]);
    } else {
      setSelectedCalls(completedCalls.map(c => c.id));
    }
  };

  const handleSelectCall = (callId) => {
    setSelectedCalls(prev =>
      prev.includes(callId) ? prev.filter(id => id !== callId) : [...prev, callId]
    );
  };

  const handleBulkDelete = async (secretPassword) => {
    try {
      const response = await bulkDeleteCalls(selectedCalls, secretPassword);
      if (response.callsData) {
        await exportCallsToExcel(response.callsData);
      }
      setSelectedCalls([]);
      setShowBulkDeleteModal(false);
    } catch {
      // Error handled in store
    }
  };

  const uniqueCategories = categories.map(c => c.name);

  const uniqueUsers = userFilterType === 'ASSIGNED_TO'
    ? [...new Set([...(selectedUser !== 'ALL' ? [selectedUser] : []), ...users.filter(item => ['ENGINEER', 'ADMIN'].includes(item.role)).map(item => item.username)])].sort()
    : callUsers;

  const handleExport = async (exportType, password) => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/verify-secret`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ secretPassword: password })
      });

      const data = await response.json();

      if (response.ok && data.success && data.hasAccess) {
        const allCalls = await fetchAllCalls();
        const dataToExport = exportType === 'filtered'
          ? allCalls.filter(call => callMatchesPage(call, { user, filter, searchQuery, statusFilter, categoryFilter, userFilterType, selectedUser, appliedDateFilter }))
          : allCalls;

        if (dataToExport.length === 0) {
          toast.error('No data to export');
          return;
        }

        await exportCallsToExcel(dataToExport);
        toast.success(`Successfully exported ${dataToExport.length} calls to Excel`);
        setShowExportModal(false);
      } else {
        toast.error(data.error || 'Invalid secret password');
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const loadingPage = !listFailed && (!loaded || (insightsLoading && waitForOverview));
  useScrollReveal(pageRef, '.cf-section-head, .cf-grid-2', !loadingPage);
  useEffect(() => {
    if (!loadingPage) animatePageHeader(headerRef.current);
  }, [loadingPage]);

  if (loadingPage) return <PageSkeleton pathname="/" />;

  return (
    <div ref={pageRef} className="crm-page ">
      {/* Top Header & Action Controls */}
      <PageHeader ref={headerRef} className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Service operations</span>
          <h1>Service <em>calls</em></h1>
          <p>Coordinate incoming calls, assign engineers and keep service work moving.</p>
        </div>
        <div className="cf-header-actions">
          {user?.role === 'HOST' && (
            <ActionButton busy={isExporting} type="button" onClick={() => setShowExportModal(true)} disabled={isExporting} className="cf-btn cf-btn--ghost">
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" /></svg>
              {isExporting ? 'Exporting…' : 'Export Excel'}
            </ActionButton>
          )}
          <button type="button" onClick={() => setShowShareModal(true)} className="cf-btn cf-btn--dark">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13" /></svg>
            Share form
          </button>
          <button type="button" onClick={() => setShowAddForm(true)} className="cf-btn cf-btn--primary">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
            New call
          </button>
        </div>
      </PageHeader>

      <InsightsPanel>
      <div className="service-dashboard-summary">
        <ServiceOverview insights={insights} queueInsights={queueInsights} counters={counters} loading={insightsLoading} ready={Boolean(insightsUpdatedAt)} canManageQueue={canManageQueue} onFilter={applyQuickFilter} />
        <ServicePriorities insights={queueInsights} onFilter={applyQuickFilter} canManageQueue={canManageQueue} loading={insightsLoading} ready={Boolean(insightsUpdatedAt)} />
      </div>
      <ServiceAnalytics insights={insights} queueInsights={queueInsights} calls={insightCalls} onFilter={applyQuickFilter} updatedAt={insightsUpdatedAt} />
      </InsightsPanel>

      {/* Service queue */}
      <section className="crm-record-workspace cf-queue" ref={queueRef} tabIndex={-1} aria-label="Service queue">
<QueryToolbar actions={<> <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="cf-view-toggle" role="group" aria-label="Queue view">
            <button type="button" aria-pressed={queueView === 'list'} onClick={() => setQueueView('list')}>☷ List</button>
            <button type="button" aria-pressed={queueView === 'pipeline'} onClick={() => setQueueView('pipeline')}>▥ Pipeline</button>
          </div>
          {user?.role === 'HOST' && selectedCalls.length > 0 && (
            <button
              onClick={() => setShowBulkDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium text-xs sm:text-sm text-white bg-red-600 hover:bg-red-700 shadow-xs transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete ({selectedCalls.length})
            </button>
          )}

        </div> </>} title="Service queue" total={total} loaded={calls.length} tabs={<> <div className="pt-3 border-t border-gray-100">
          <div className="flex overflow-x-auto scrollbar-hide gap-1.5 py-1 bg-gray-100/70 p-1 rounded-lg border border-gray-200/60">
            {getFilterOptions().map(f => {
              const active = filter === f;
              return (
                <button aria-pressed={filter === f}
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-gray-900 shadow-xs border border-gray-200/80'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                  }`}
                >
                  {f.replace(/_/g, ' ')}
                </button>
              );
            })}
          </div>
        </div> </>}>
<div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="relative flex-1 min-w-[220px]">
            <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input aria-label="Search customer, phone, category, or notes..."
              type="text"
              placeholder="Search customer, phone, category, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800 placeholder-gray-400"
            />
            {searchQuery && (
              <button aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                &times;
              </button>
            )}
          </div>

          <select aria-label="All Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800 min-w-[120px]"
          >
            <option value="ALL_STATUS">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="VISITED">Visited</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <select aria-label="All Categories"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800 min-w-[140px]"
          >
            <option value="ALL_CATEGORIES">All Categories</option>
            {uniqueCategories.map((cat, index) => (
              <option key={index} value={cat}>{cat}</option>
            ))}
          </select>

          <select aria-label="All Users"
            value={userFilterType}
            onChange={(e) => {
              setUserFilterType(e.target.value);
              setSelectedUser('ALL');
            }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800 min-w-[120px]"
          >
            <option value="ALL_USERS">All Users</option>
            <option value="CREATED_BY">Created By</option>
            <option value="ASSIGNED_BY">Assigned By</option>
            {user?.role === 'HOST' && <option value="ASSIGNED_TO">Assigned To</option>}
            <option value="COMPLETED_BY">Completed By</option>
          </select>

          {userFilterType !== 'ALL_USERS' && (
            <select aria-label="All Users"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800 min-w-[120px]"
            >
              <option value="ALL">All Users</option>
              {uniqueUsers.map((user, index) => (
                <option key={index} value={user}>{user}</option>
              ))}
            </select>
          )}

          {(searchQuery || statusFilter !== 'ALL_STATUS' || categoryFilter !== 'ALL_CATEGORIES' || userFilterType !== 'ALL_USERS') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL_STATUS');
                setCategoryFilter('ALL_CATEGORIES');
                setUserFilterType('ALL_USERS');
                setSelectedUser('ALL');
              }}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs sm:text-sm font-medium transition-colors"
            >
              Reset
            </button>
          )}
        </div>
<FilterDetails active={Boolean(appliedDateFilter.type)} label="Date range"><div className="mb-4 pb-4 border-b border-gray-100">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[140px]">
              <label htmlFor="field-dashboard-18207" className="block text-[11px] font-medium text-gray-500 mb-1">
                Date Field
              </label>
              <select  id="field-dashboard-18207"
                value={dateFilter.type}
                onChange={(e) => setDateFilter(prev => ({ ...prev, type: e.target.value }))}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800"
              >
                <option value="">Select Date Field</option>
                <option value="createdAt">Created Date</option>
                <option value="assignedAt">Assigned Date</option>
                <option value="completedAt">Completed Date</option>
                <option value="lastCalledAt">Last Called Date</option>
              </select>
            </div>
            <div className="flex-1 min-w-[120px]">
              <label htmlFor="field-dashboard-19125" className="block text-[11px] font-medium text-gray-500 mb-1">
                Start Date
              </label>
              <input id="field-dashboard-19125"
                type="date"
                value={dateFilter.start}
                onChange={(e) => setDateFilter(prev => ({ ...prev, start: e.target.value }))}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800"
              />
            </div>
            <div className="flex-1 min-w-[120px]">
              <label htmlFor="field-dashboard-19713" className="block text-[11px] font-medium text-gray-500 mb-1">
                End Date
              </label>
              <input id="field-dashboard-19713"
                type="date"
                value={dateFilter.end}
                onChange={(e) => setDateFilter(prev => ({ ...prev, end: e.target.value }))}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/15 focus:border-brand bg-white text-gray-800"
              />
            </div>
            <button
              onClick={() => setAppliedDateFilter(dateFilter)}
              disabled={!dateFilter.type || !dateFilter.start || !dateFilter.end}
              className="px-4 py-1.5 bg-brand hover:bg-brand-hover text-white rounded-lg text-xs sm:text-sm font-semibold shadow-xs transition-all disabled:cursor-not-allowed"
            >
              Apply
            </button>
            {appliedDateFilter.type && (
              <button
                onClick={() => {
                  setDateFilter({ type: '', start: '', end: '' });
                  setAppliedDateFilter({ type: '', start: '', end: '' });
                }}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs sm:text-sm font-medium transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div></FilterDetails>
</QueryToolbar>

      {/* Desktop Table View */}
      <ListRefreshStatus refreshing={callsLoading && calls.length > 0} failed={listFailed} onRetry={() => fetchCallPage(pageQuery)} />
      {callsLoading && calls.length === 0 && (
        <ContentSkeleton label="service calls" />
      )}
      {queueView === 'pipeline' ? <>
        <CallPipeline calls={filteredCalls} selectedCalls={selectedCalls} onSelectCall={handleSelectCall} showCheckboxes={user?.role === 'HOST'} />
        {loadMoreButton}
      </> : <>
      <ResponsiveView desktop breakpoint={1360}><div className="hidden min-[1360px]:block">
        {user?.role === 'HOST' && completedCalls.length > 0 && (
          <div className="crm-panel mb-4 bg-white p-3.5 rounded-lg shadow-xs border border-gray-200 flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleSelectAll}
                className="w-4 h-4 text-brand rounded focus:ring-brand accent-brand"
              />
              <span className="font-medium text-xs sm:text-sm text-gray-800">
                Select All Completed Calls ({completedCalls.length})
              </span>
            </label>
            {selectedCalls.length > 0 && (
              <span className="text-xs font-semibold text-brand bg-brand-light px-2 py-0.5 rounded-md border border-brand/20">
                {selectedCalls.length} Selected
              </span>
            )}
          </div>
        )}
        {filteredCalls.length === 0 ? (
          <div className="crm-panel bg-white border border-gray-200 rounded-lg text-center py-16 px-4">
            <div className="w-12 h-12 bg-gray-100 text-gray-400 rounded-lg flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h4 className="text-base font-semibold text-gray-900 mb-1">No Calls Found</h4>
            <p className="text-xs text-gray-500">Try adjusting your search criteria or filter parameters.</p>
          </div>
        ) : (
          <>
          <CallTable
            calls={filteredCalls}
            selectedCalls={selectedCalls}
            onSelectCall={handleSelectCall}
            showCheckboxes={user?.role === 'HOST'}
            sortConfig={sortConfig}
            onSort={setSortConfig}
          />
          {loadMoreButton}
          </>
        )}
      </div></ResponsiveView>

      {/* Mobile Card View */}
      <ResponsiveView breakpoint={1360}><div className="min-[1360px]:hidden">
        {user?.role === 'HOST' && completedCalls.length > 0 && (
          <div className="crm-panel mb-4 bg-white p-3.5 rounded-lg shadow-xs border border-gray-200 flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleSelectAll}
                className="w-4 h-4 text-brand rounded focus:ring-brand accent-brand"
              />
              <span className="font-medium text-xs sm:text-sm text-gray-800">
                Select All Completed ({completedCalls.length})
              </span>
            </label>
            {selectedCalls.length > 0 && (
              <span className="text-xs font-semibold text-brand bg-brand-light px-2 py-0.5 rounded-md border border-brand/20">
                {selectedCalls.length} Selected
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCalls.length === 0 ? (
            <div className="crm-panel col-span-full bg-white border border-gray-200 rounded-lg text-center py-16 px-4">
              <h4 className="text-base font-semibold text-gray-900 mb-1">No Calls Found</h4>
              <p className="text-xs text-gray-500">Try adjusting your search criteria or filter parameters.</p>
            </div>
          ) : (
            filteredCalls.map(call => (
              <CallCard
                key={call.id}
                call={call}
                selectedCalls={selectedCalls}
                onSelectCall={handleSelectCall}
                showCheckboxes={user?.role === 'HOST'}
              />
            ))
          )}
        </div>
        {loadMoreButton}
      </div></ResponsiveView>
      </>}
</section>

      <button type="button" className="cf-fab" onClick={() => setShowAddForm(true)} aria-label="Add new call" title="Add new call">
        <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
      </button>

      {showAddForm && <AddCallForm onClose={() => setShowAddForm(false)} />}
      {showShareModal && (
        <ShareModal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
        />
      )}
      {showExportModal && (
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleExport}
          totalCount={scopeTotal}
          filteredCount={total}
          title="Export Calls to Excel"
        />
      )}
      {showBulkDeleteModal && (
        <BulkDeleteModal
          isOpen={showBulkDeleteModal}
          onClose={() => setShowBulkDeleteModal(false)}
          onConfirm={handleBulkDelete}
          selectedCount={selectedCalls.length}
        />
      )}
    </div>
  );
};

export default Dashboard;
