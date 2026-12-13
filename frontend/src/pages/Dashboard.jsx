import ResponsiveView from '../components/ResponsiveView';
import React, { useState, useEffect, useRef } from 'react';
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
import AnimatedCounter from '../components/AnimatedCounter';
import { exportCallsToExcel } from '../utils/excelExport';
import { animatePageHeader, animateStaggerCascade } from '../utils/animations';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedCalls, setSelectedCalls] = useState([]);
  const { user, token } = useAuthStore();
  const [filter, setFilter] = useState(user?.role === 'ADMIN' || user?.role === 'HOST' ? 'ALL' : 'MY_TASKS');
  const [dateFilter, setDateFilter] = useState({ type: '', start: '', end: '' });
  const [appliedDateFilter, setAppliedDateFilter] = useState({ type: '', start: '', end: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL_STATUS');
  const [categoryFilter, setCategoryFilter] = useState('ALL_CATEGORIES');
  const [userFilterType, setUserFilterType] = useState('ALL_USERS');
  const [selectedUser, setSelectedUser] = useState('ALL');

  const headerRef = useRef(null);
  const statsRef = useRef(null);

  useEffect(() => {
    animatePageHeader(headerRef.current);
    animateStaggerCascade(statsRef.current, '> div');
  }, []);
  
  const { calls, total, scopeTotal, counters, users: callUsers, completedIds, loading: callsLoading, loadingMore, failed: listFailed, fetchCallPage, refreshCalls, fetchAllCalls, bulkDeleteCalls } = useCallStore();
  const { users, fetchUsers } = useAuthStore();
  const { categories, fetchCategories } = useCategoryStore();
  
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

  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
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

  // Rows arrive filtered and sorted by the server (one or more loaded pages).
  const filteredCalls = calls;
  const loadMoreButton = calls.length < total && (
    <div className="flex flex-col items-center gap-1 py-4">
      <button type="button" onClick={() => fetchCallPage(pageQuery, { append: true })} disabled={loadingMore}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg border border-[#E0E2E5] bg-white text-[#2C2C2C] hover:bg-[#F0F2F5] disabled:opacity-60">
        {loadingMore ? 'Loading…' : 'Load more'}
      </button>
      <p className="text-[11px] text-[#666666]">Showing {calls.length} of {total}</p>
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
    } catch (error) {
      // Error handled in store
    }
  };

  const uniqueCategories = categories.map(c => c.name);
  
  const uniqueUsers = callUsers;
  const getTotalCalls = () => counters.total;
  const getTodaysCalls = () => counters.today;
  const getPendingCalls = () => counters.pending;
  const getCompletedCalls = () => counters.completed;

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

  return (
    <div className="crm-page ">
      {/* Top Header & Action Controls */}
      <div ref={headerRef} className="crm-page-header flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4 pb-6 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-semibold text-brand uppercase tracking-wider bg-brand-light px-2.5 py-0.5 rounded-md border border-brand/15">
              Service Operations
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Call Management
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Real-time dispatch, engineer tracking, and service lifecycle management.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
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

          {user?.role === 'HOST' && (
            <button
              onClick={() => setShowExportModal(true)}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium text-xs sm:text-sm bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 shadow-xs transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {isExporting ? 'Exporting...' : 'Export Excel'}
            </button>
          )}

          <button
            onClick={() => setShowShareModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-medium text-xs sm:text-sm bg-charcoal hover:bg-black text-white shadow-xs transition-colors"
          >
            <svg className="w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Share Form
          </button>

          <button
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-medium text-xs sm:text-sm text-white bg-brand hover:bg-brand-hover shadow-xs transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            Add New Call
          </button>
        </div>
      </div>

      {/* Enterprise Stats Cards */}
      <div ref={statsRef} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="crm-stat-card crm-panel bg-white p-4 rounded-lg border border-gray-200 shadow-xs">
          <div className="crm-stat-card flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500">Total Calls</p>
            <span className="w-2 h-2 rounded-full bg-gray-400"></span>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-2"><AnimatedCounter value={getTotalCalls()} /></p>
          <p className="text-[11px] text-gray-400 mt-1">Overall registered</p>
        </div>

        <div className="crm-stat-card crm-panel bg-white p-4 rounded-lg border border-gray-200 shadow-xs">
          <div className="crm-stat-card flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500">Today's Inflow</p>
            <span className="w-2 h-2 rounded-full bg-brand"></span>
          </div>
          <p className="text-2xl font-bold text-gray-900 mt-2"><AnimatedCounter value={getTodaysCalls()} /></p>
          <p className="text-[11px] text-gray-400 mt-1">Logged today</p>
        </div>

        <div className="crm-stat-card crm-panel bg-white p-4 rounded-lg border border-gray-200 shadow-xs border-l-4 border-l-amber-500">
          <div className="crm-stat-card flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-amber-700">Pending / Open</p>
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
          </div>
          <p className="text-2xl font-bold text-amber-600 mt-2"><AnimatedCounter value={getPendingCalls()} /></p>
          <p className="text-[11px] text-amber-600/70 mt-1">In-progress / queued</p>
        </div>

        <div className="crm-stat-card crm-panel bg-white p-4 rounded-lg border border-gray-200 shadow-xs border-l-4 border-l-emerald-500">
          <div className="crm-stat-card flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">Completed</p>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>
          <p className="text-2xl font-bold text-emerald-600 mt-2"><AnimatedCounter value={getCompletedCalls()} /></p>
          <p className="text-[11px] text-emerald-600/70 mt-1">Resolved calls</p>
        </div>
      </div>

      {/* Filters Section */}
      <div className="crm-panel mb-6 bg-white p-5 rounded-lg shadow-xs border border-gray-200">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            Filter Records
          </h2>
          <span className="text-xs text-gray-500">
            Total records: <strong className="text-gray-900 font-semibold">{total}</strong>
          </span>
        </div>
        
        {/* Date Filter */}
        <div className="mb-4 pb-4 border-b border-gray-100">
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
        </div>

        {/* Search and Dropdowns */}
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
              <button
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

        {/* Filter Segmented Control Tabs */}
        <div className="pt-3 border-t border-gray-100">
          <div className="flex overflow-x-auto scrollbar-hide gap-1.5 py-1 bg-gray-100/70 p-1 rounded-lg border border-gray-200/60">
            {getFilterOptions().map(f => {
              const active = filter === f;
              return (
                <button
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
        </div>
      </div>

      {/* Desktop Table View */}
      <ListRefreshStatus refreshing={callsLoading && calls.length > 0} failed={listFailed} onRetry={() => fetchCallPage(pageQuery)} />
      {callsLoading && calls.length === 0 && (
        <div className="text-center py-12 text-sm text-gray-500">Loading calls...</div>
      )}
      <ResponsiveView desktop breakpoint={1024}><div className="hidden lg:block">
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
      <ResponsiveView breakpoint={1024}><div className="lg:hidden">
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
