import { verifySecret } from '../utils/verifySecret';
import PageSkeleton from '../components/LoadingSkeleton';
import { ActionButton } from '../components/AsyncAction';
import { QueryToolbar, FilterDetails } from '../components/RecordWorkspace';
import CustomerInsights from '../components/CustomerInsights';
import CustomerCards from '../components/CustomerCards';
import CustomerWorkspaceRecords from '../components/CustomerWorkspaceRecords';
import InsightsPanel from '../components/InsightsPanel';
import { PageHeader } from '../components/WorkspaceUI';
import ResponsiveView from '../components/ResponsiveView';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import React, { useState, useEffect, useRef } from 'react';
import ListRefreshStatus from '../components/ListRefreshStatus';
import apiClient from '../api/apiClient';
import useAuthStore from '../store/authStore';
import CustomerDetailsModal from '../components/CustomerDetailsModal';
import EditCustomerModal from '../components/EditCustomerModal';
import CustomerSourceBadge from '../components/CustomerSourceBadge';
import { patchDirectoryRow, customerMatchesPage, CUSTOMER_SOURCES } from '../utils/customerDirectory';
import { createLatestRequest, isAbortError } from '../utils/latestRequest';
import { dateRangeInstants } from '../utils/serviceFilters';
import ExportModal from '../components/ExportModal';
import { animatePageHeader } from '../utils/animations';
import { morphView } from '../utils/effects';
import { useScrollReveal } from '../hooks/useMotion';

const CustomerDirectory = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
  const [activityFilter, setActivityFilter] = useState('ALL_ACTIVITY');
  const [statusFilter, setStatusFilter] = useState('ALL_STATUS');
  const [sourceFilter, setSourceFilter] = useState('ALL_SOURCES');
  const [dateRangeFilter, setDateRangeFilter] = useState({ type: '', start: '', end: '' });
  const [appliedDateRange, setAppliedDateRange] = useState({ type: '', start: '', end: '' });
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const filterDateType = 'lastActivityDate';
  const { user } = useAuthStore();

  const headerRef = useRef(null);
  const pageRef = useRef(null);
  const statsRef = useRef(null);
  const directoryRef = useRef(null);
  const [customerLayout, setCustomerLayout] = useState(() => localStorage.getItem('cf.customers.layout') === 'workspace' ? 'workspace' : 'current');
  const isWorkspace = customerLayout === 'workspace';
  const changeCustomerLayout = (layout) => {
    setCustomerLayout(layout);
    localStorage.setItem('cf.customers.layout', layout);
  };
  const [directoryView, setDirectoryView] = useState(() => (localStorage.getItem('cf.customers.view') === 'cards' ? 'cards' : 'list'));
  const changeDirectoryView = (view) => { setDirectoryView(view); localStorage.setItem('cf.customers.view', view); };
  const tbodyRef = useRef(null);


  // A01: bounded pages; search, status, date range, sort and the summary cards are computed by the server.
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ customers: 0, outsideCalls: 0, carryInServices: 0, totalInteractions: 0 });
  const [summaryReady, setSummaryReady] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [listFailed, setListFailed] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pageRequest] = useState(createLatestRequest);
  useEffect(() => () => pageRequest.cancel(), [pageRequest]);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchCustomers = async ({ append = false, limit = 50 } = {}) => {
    const request = pageRequest.begin();
    const activeDays = getActivityDays(activityFilter) || 30;
    const range = appliedDateRange.type && appliedDateRange.start && appliedDateRange.end ? dateRangeInstants(appliedDateRange) : null;
    const params = new URLSearchParams({
      limit: String(limit), offset: String(append ? customers.length : 0),
      activeSince: new Date(Date.now() - activeDays * 24 * 60 * 60 * 1000).toISOString(),
      ...(debouncedSearch ? { q: debouncedSearch } : {}),
      ...(statusFilter !== 'ALL_STATUS' ? { status: statusFilter } : {}),
      ...(sourceFilter !== 'ALL_SOURCES' ? { source: sourceFilter } : {}),
      ...(range ? { dateField: appliedDateRange.type, from: range.from.toISOString(), to: range.to.toISOString() } : {}),
      ...(sortConfig.key && sortConfig.direction ? { sort: sortConfig.key, dir: sortConfig.direction } : {}),
      // "Load more" needs only rows + total; the summary cards stay from the first page.
      ...(append ? { rowsOnly: '1' } : {}),
    });
    if (append) setLoadingMore(true); else setRefreshing(true);
    try {
      const response = await apiClient.get(`/customers/directory?${params}`, { signal: request.signal });
      if (!request.isLatest()) return;
      const { items, total: count, summary: cards, rowsOnly } = response.data;
      setCustomers(current => append ? [...current, ...items.filter(c => !current.some(existing => existing.id === c.id))] : items);
      setTotal(count);
      if (!rowsOnly) { setSummary(cards); setSummaryReady(true); }
      setListFailed(false);
    } catch (error) {
      if (!request.isLatest() || isAbortError(error)) return;
      console.error('Failed to fetch customers:', error);
      setListFailed(true);
    } finally {
      if (request.isLatest()) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  };

  useEffect(() => {
    fetchCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch exactly when a server-side input changes
  }, [debouncedSearch, statusFilter, sourceFilter, activityFilter, appliedDateRange.type, appliedDateRange.start, appliedDateRange.end, sortConfig.key, sortConfig.direction]);

  // Reload the rows currently shown (at least one page, at most 100) after a reconnect.
  useRealtimeRefresh(() => fetchCustomers({ limit: Math.min(100, Math.max(50, customers.length)) }));

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key, direction });
  };

  const handleCustomerClick = (customer) => {
    setSelectedCustomer(customer);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedCustomer(null);
  };

  const handleEditCustomer = (customer) => {
    setSelectedCustomer(customer);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setSelectedCustomer(null);
  };

  // PUT /customers/:id returns the full updated row, so only that row changes; cancelling requests nothing.
  const handleCustomerSaved = (updated) => {
    setCustomers(current => current.map(customer => customer.id === updated.id ? patchDirectoryRow(customer, updated) : customer));
  };

  const handleExport = async (exportType, password, activityDays) => {
    try {
      const secret = await verifySecret(password);
      if (!secret.ok) {
        alert(secret.error);
        return;
      }

      let dataToExport;
      let filename;

      if (exportType === 'filtered') {
        // Complete directory filtered with the page rule (the page itself holds only the loaded pages).
        const all = (await apiClient.get('/customers/directory')).data;
        const activeDays = getActivityDays(activityFilter) || 30;
        dataToExport = all.filter(customer => customerMatchesPage(customer, { searchQuery, statusFilter, sourceFilter, appliedDateRange, activeDays }));
        filename = `Customer_Directory_Filtered_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}`;
      } else {
        const response = await apiClient.get('/customers');
        dataToExport = response.data;
        filename = `Customer_Directory_All_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}`;
      }

      const getCustomerStatusForExport = (customer, days) => {
        if (!customer.lastActivityDate) return 'Inactive';
        const activityDate = new Date(customer.lastActivityDate);
        const daysSinceActivity = (new Date() - activityDate) / (1000 * 60 * 60 * 24);
        return daysSinceActivity <= days ? 'Active' : 'Inactive';
      };

      const excelData = dataToExport.map((customer, index) => ({
        'Sr. No': index + 1,
        'Name': customer.name,
        'Phone': customer.phone,
        'Email': customer.email || 'Not provided',
        'Address': customer.address || 'Not provided',
        'Created At': customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : 'N/A',
        'Outside Calls': customer.outsideCalls || 0,
        'Carry In Services': customer.carryInServices || 0,
        'Total Interactions': customer.totalInteractions || 0,
        'Last Call Date': customer.lastCallDate ? new Date(customer.lastCallDate).toLocaleDateString() : 'Never',
        'Last Service Date': customer.lastServiceDate ? new Date(customer.lastServiceDate).toLocaleDateString() : 'Never',
        'Last Activity Date': customer.lastActivityDate ? new Date(customer.lastActivityDate).toLocaleDateString() : 'Never',
        'Status': getCustomerStatusForExport(customer, activityDays)
      }));

      const { exportToExcel } = await import('../utils/excelExport');
      await exportToExcel(excelData, filename);

      setIsExportModalOpen(false);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed. Please try again.');
    }
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return '↕';
    if (sortConfig.direction === 'asc') return '↑';
    if (sortConfig.direction === 'desc') return '↓';
    return '↕';
  };

  const getCustomerStatus = (customer) => {
    const dateField = customer[filterDateType];
    if (!dateField) return 'Inactive';
    const activityDate = new Date(dateField);
    const daysSinceActivity = (new Date() - activityDate) / (1000 * 60 * 60 * 24);
    const activeDays = getActivityDays(activityFilter) || 30;
    return daysSinceActivity <= activeDays ? 'Active' : 'Inactive';
  };

  const getActivityDays = (filterType) => {
    switch (filterType) {
      case '1_DAY': return 1;
      case '3_DAYS': return 3;
      case '7_DAYS': return 7;
      case '15_DAYS': return 15;
      case '1_MONTH': return 30;
      case '3_MONTHS': return 90;
      case '6_MONTHS': return 180;
      case '12_MONTHS': return 365;
      default: return null;
    }
  };

  // Rows arrive filtered and sorted by the server (one or more loaded pages).
  const filteredCustomers = customers;
  const canEdit = user?.role === 'HOST' || user?.role === 'ADMIN';
  const filterByStatus = (status) => {
    setActivityFilter(status === 'ALL_STATUS' ? 'ALL_ACTIVITY' : '1_MONTH');
    setStatusFilter(status);
  };
  const resetFilters = () => {
    setSearchQuery('');
    filterByStatus('ALL_STATUS');
    setSourceFilter('ALL_SOURCES');
    setDateRangeFilter({ type: '', start: '', end: '' });
    setAppliedDateRange({ type: '', start: '', end: '' });
  };
  const loadMoreButton = customers.length < total && (
    <div className="flex flex-col items-center gap-1 py-4">
      <ActionButton type="button" onClick={() => fetchCustomers({ append: true })} disabled={loadingMore}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg border border-stroke bg-white text-charcoal hover:bg-canvas-alt disabled:opacity-60">
        {loadingMore ? 'Loading…' : 'Load more'}
      </ActionButton>
      <p className="text-[11px] text-charcoal-muted">Showing {customers.length} of {total}</p>
    </div>
  );

  const loadingPage = loading;
  useScrollReveal(pageRef, '.crm-record-workspace, .cf-section-head, .cf-grid-2', !loadingPage);
  useEffect(() => {
    if (!loadingPage) animatePageHeader(headerRef.current);
  }, [loadingPage]);

  if (loadingPage) return <PageSkeleton pathname="/customers" />;

  return (
    <div ref={pageRef} className={isWorkspace ? 'crm-page cu-workspace' : 'crm-page'}>
      {/* Header */}
      <PageHeader ref={headerRef} className="cf-page-header">
        <div>
          {!isWorkspace && <span className="cf-eyebrow">Central directory &bull; Customer accounts</span>}
          <h1>Customer <em>directory</em></h1>
          <p>{isWorkspace ? 'Browse customer accounts, contacts and service history.' : 'Who your customers are, how often they come back and who needs a follow-up.'}</p>
        </div>
        <div className="cf-view-toggle cu-layout-toggle" role="group" aria-label="Customer layout">
          <button type="button" aria-pressed={!isWorkspace} onClick={() => changeCustomerLayout('current')}>Current view</button>
          <button type="button" aria-pressed={isWorkspace} onClick={() => changeCustomerLayout('workspace')}>Workspace view</button>
        </div>
      </PageHeader>

      {/* Stats Cards */}
      <InsightsPanel><div ref={statsRef}>
        <CustomerInsights refreshKey={summaryReady ? `${summary.customers}-${summary.totalInteractions}` : ''} onOpenCustomer={handleCustomerClick} workspaceSummary={isWorkspace ? summary : null}
          onSegment={(segment) => {
            setActivityFilter(segment === 'dormant' ? '3_MONTHS' : '1_MONTH');
            setStatusFilter(segment === 'active' ? 'ACTIVE' : 'INACTIVE');
            directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }} />
      </div></InsightsPanel>

      {/* Filters Section */}
      <section className="crm-record-workspace cu-directory" ref={directoryRef}>
<QueryToolbar tabs={isWorkspace && <div className="cu-workspace-segments" role="group" aria-label="Customer activity status">
          <button type="button" aria-pressed={statusFilter === 'ALL_STATUS'} onClick={() => filterByStatus('ALL_STATUS')}>All customers</button>
          <button type="button" aria-pressed={statusFilter === 'ACTIVE'} onClick={() => filterByStatus('ACTIVE')}>Active</button>
          <button type="button" aria-pressed={statusFilter === 'INACTIVE'} onClick={() => filterByStatus('INACTIVE')}>Inactive</button>
        </div>} actions={<> {!isWorkspace && <div className="cf-view-toggle" role="group" aria-label="Directory view">
          <button type="button" aria-pressed={directoryView === 'list'} onClick={() => directoryView !== 'list' && morphView(directoryRef.current, () => changeDirectoryView('list'))}>☷ List</button>
          <button type="button" aria-pressed={directoryView === 'cards'} onClick={() => directoryView !== 'cards' && morphView(directoryRef.current, () => changeDirectoryView('cards'))}>▦ Cards</button>
        </div>} <button
          onClick={() => setIsExportModalOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm border border-stroke bg-white text-charcoal hover:border-brand hover:text-brand hover:bg-brand-light/20 shadow-xs transition-all"
        >
          <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span>Export Excel</span>
        </button> </>} title="Customer records" total={total} loaded={customers.length}>
<div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <span className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input aria-label="Search by name, phone, email, or address..."
              type="text"
              placeholder="Search by name, phone, email, or address..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-canvas focus:bg-white text-charcoal transition-all"
            />
            {searchQuery && (
              <button aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 font-bold"
              >
                &times;
              </button>
            )}
          </div>

          <select aria-label="All Time Activity"
            value={activityFilter}
            onChange={(e) => {
              const value = e.target.value;
              setActivityFilter(value);
              if (isWorkspace && value !== 'ALL_ACTIVITY' && statusFilter === 'ALL_STATUS') setStatusFilter('ACTIVE');
            }}
            className="px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal hover:border-charcoal transition-colors"
          >
            <option value="ALL_ACTIVITY">All Time Activity</option>
            <option value="1_DAY">Last 1 Day</option>
            <option value="3_DAYS">Last 3 Days</option>
            <option value="7_DAYS">Last 7 Days</option>
            <option value="15_DAYS">Last 15 Days</option>
            <option value="1_MONTH">Last 1 Month</option>
            <option value="3_MONTHS">Last 3 Months</option>
            <option value="6_MONTHS">Last 6 Months</option>
            <option value="12_MONTHS">Last 12 Months</option>
          </select>

          {!isWorkspace && <select aria-label="All Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal hover:border-charcoal transition-colors"
          >
            <option value="ALL_STATUS">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>}

          <select aria-label="Customer source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal hover:border-charcoal transition-colors"
          >
            <option value="ALL_SOURCES">All Sources</option>
            {Object.entries(CUSTOMER_SOURCES).map(([value, { label }]) => <option key={value} value={value}>{label} only</option>)}
          </select>
          {isWorkspace && <button type="button" className="cu-workspace-reset" onClick={resetFilters}>Reset filters</button>}
        </div>
<FilterDetails active={Boolean(appliedDateRange.type)} label="Date range"><div className="mb-4 pb-4 border-b border-canvas-alt">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[140px]">
              <label htmlFor="field-customerdirectory-16477" className="block text-xs font-medium text-charcoal mb-1.5">Date Type</label>
              <select  id="field-customerdirectory-16477"
                value={dateRangeFilter.type || filterDateType}
                onChange={(e) => setDateRangeFilter(prev => ({ ...prev, type: e.target.value }))}
                className="w-full px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal"
              >
                <option value="lastActivityDate">Last Activity</option>
                <option value="createdAt">Created Date</option>
              </select>
            </div>
            <div className="flex-1 min-w-[120px]">
              <label htmlFor="field-customerdirectory-17183" className="block text-xs font-medium text-charcoal mb-1.5">From</label>
              <input id="field-customerdirectory-17183"
                type="date"
                value={dateRangeFilter.start}
                onChange={(e) => setDateRangeFilter(prev => ({ ...prev, start: e.target.value }))}
                className="w-full px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal"
              />
            </div>
            <div className="flex-1 min-w-[120px]">
              <label htmlFor="field-customerdirectory-17737" className="block text-xs font-medium text-charcoal mb-1.5">To</label>
              <input id="field-customerdirectory-17737"
                type="date"
                value={dateRangeFilter.end}
                onChange={(e) => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))}
                className="w-full px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal"
              />
            </div>
            <button
              onClick={() => {
                const filterWithType = { ...dateRangeFilter, type: dateRangeFilter.type || filterDateType };
                setAppliedDateRange(filterWithType);
              }}
              disabled={!dateRangeFilter.start || !dateRangeFilter.end}
              className="px-4 py-2 bg-brand hover:bg-brand-hover text-white rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-xs disabled:cursor-not-allowed"
            >
              Apply Filter
            </button>
            {appliedDateRange.type && (
              <button
                onClick={() => {
                  setDateRangeFilter({ type: '', start: '', end: '' });
                  setAppliedDateRange({ type: '', start: '', end: '' });
                }}
                className="px-3.5 py-2 bg-canvas-alt hover:bg-stroke text-charcoal rounded-lg text-xs sm:text-sm font-semibold transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        </div></FilterDetails>
</QueryToolbar>

      {/* Desktop Table View */}
      <ListRefreshStatus refreshing={refreshing && customers.length > 0} failed={listFailed} onRetry={() => fetchCustomers()} />
      {isWorkspace ? (<>
        <CustomerWorkspaceRecords customers={filteredCustomers} getStatus={getCustomerStatus} canEdit={canEdit}
          onOpen={handleCustomerClick} onEdit={handleEditCustomer} onReset={resetFilters} />
        {loadMoreButton}
      </>) : directoryView === 'cards' ? (<>
        <CustomerCards customers={filteredCustomers} getStatus={getCustomerStatus} canEdit={canEdit} onOpen={handleCustomerClick} onEdit={handleEditCustomer} />
        {loadMoreButton}
      </>) : (<>
      <ResponsiveView desktop breakpoint={1280}><div className="crm-panel hidden xl:block bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        <div className="overflow-x-auto">
          <table className="crm-table crm-table--grouped min-w-full divide-y divide-stroke">
            <thead><tr><th scope="col" className="px-3.5 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">
                  #
                </th><th scope="col" aria-sort={["name","phone"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Customer & contact</span><div><button type="button" className="crm-column-sort" aria-label="Sort by customer" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('name')}>Customer {getSortIcon('name')}</button><button type="button" className="crm-column-sort" aria-label="Sort by contact" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('phone')}>Contact {getSortIcon('phone')}</button></div></div></th><th scope="col"><div className="crm-column-heading"><span>Address</span></div></th><th scope="col" aria-sort={["outsideCalls","carryInServices","totalInteractions"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Service activity</span><div><button type="button" className="crm-column-sort" aria-label="Sort by calls" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('outsideCalls')}>Calls {getSortIcon('outsideCalls')}</button><button type="button" className="crm-column-sort" aria-label="Sort by services" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('carryInServices')}>Services {getSortIcon('carryInServices')}</button><button type="button" className="crm-column-sort" aria-label="Sort by total" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('totalInteractions')}>Total {getSortIcon('totalInteractions')}</button></div></div></th><th scope="col" aria-sort={["status","lastActivityDate"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Status & last activity</span><div><button type="button" className="crm-column-sort" aria-label="Sort by status" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('status')}>Status {getSortIcon('status')}</button><button type="button" className="crm-column-sort" aria-label="Sort by last activity" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('lastActivityDate')}>Last Activity {getSortIcon('lastActivityDate')}</button></div></div></th>{(user?.role === 'HOST' || user?.role === 'ADMIN') && (
                  <th scope="col" className="px-3.5 py-2.5 text-center text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">
                    Actions
                  </th>
                )}</tr></thead>
            <tbody ref={tbodyRef} className="bg-white divide-y divide-canvas-alt">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={user?.role === 'HOST' || user?.role === 'ADMIN' ? "10" : "9"} className="px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-charcoal mb-1">No customers found</p>
                    <p className="text-xs text-charcoal-muted">Try adjusting your search or filters</p>
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer, index) => (
                  <tr key={customer.id} className="hover:bg-canvas transition-colors"><td className="px-3.5 py-2.5 text-xs font-medium text-gray-500">
                      {index + 1}
                    </td><td className="crm-grouped-cell"><div className="crm-cell-section" onClick={() => handleCustomerClick(customer)}>
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-9 w-9">
                          <div className="h-9 w-9 rounded-lg bg-brand-light text-brand flex items-center justify-center font-bold text-xs border border-brand/20">
                            {customer.name.charAt(0).toUpperCase()}
                          </div>
                        </div>
                        <div className="ml-3">
                          <div className="text-xs sm:text-sm font-bold text-charcoal flex flex-wrap items-center gap-1.5">{customer.name}<CustomerSourceBadge customer={customer} short /></div>
                          {customer.email && (
                            <div className="text-xs text-charcoal-muted flex items-center gap-1">
                              {customer.email}
                            </div>
                          )}
                        </div>
                      </div>
                    </div><div className="crm-cell-section" onClick={() => handleCustomerClick(customer)}>
                      <div className="text-xs sm:text-sm font-semibold text-charcoal">
                        {customer.phone}
                      </div>
                    </div></td><td className="crm-grouped-cell"><div className="crm-cell-section" onClick={() => handleCustomerClick(customer)}>
                      <div className="text-xs text-charcoal-muted max-w-xs">
                        {customer.address ? (
                          <span className="line-clamp-2">{customer.address}</span>
                        ) : (
                          <span className="text-gray-400 italic">No address</span>
                        )}
                      </div>
                    </div></td><td className="crm-grouped-cell"><div className="crm-cell-section" >
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {customer.outsideCalls || 0}
                      </span>
                    </div><div className="crm-cell-section" >
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        {customer.carryInServices || 0}
                      </span>
                    </div><div className="crm-cell-section" >
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {customer.totalInteractions || 0}
                      </span>
                    </div></td><td className="crm-grouped-cell"><div className="crm-cell-section" >
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        getCustomerStatus(customer) === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}>
                        {getCustomerStatus(customer)}
                      </span>
                    </div><div className="crm-cell-section" >
                      {customer.lastActivityDate ? (
                        <div>
                          <div className="font-semibold text-charcoal">{new Date(customer.lastActivityDate).toLocaleDateString()}</div>
                          <div className="text-[11px] text-charcoal-muted">{new Date(customer.lastActivityDate).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">Never</span>
                      )}
                    </div></td>{(user?.role === 'HOST' || user?.role === 'ADMIN') && (
                      <td className="px-3.5 py-2.5 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditCustomer(customer);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-charcoal border border-gray-200 text-xs font-semibold rounded-md transition-colors"
                        >
                          <svg className="w-3.5 h-3.5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Edit
                        </button>
                      </td>
                    )}</tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {loadMoreButton}
      </div></ResponsiveView>

      {/* Mobile/Tablet Card View */}
      <ResponsiveView breakpoint={1280}><div className="xl:hidden space-y-3">
        {filteredCustomers.length === 0 ? (
          <div className="crm-panel bg-white rounded-lg shadow-xs p-8 text-center border border-stroke">
            <p className="text-sm font-semibold text-charcoal mb-1">No customers found</p>
            <p className="text-xs text-charcoal-muted">Try adjusting your search or filters</p>
          </div>
        ) : (
          filteredCustomers.map((customer, index) => (
            <div key={customer.id} className="crm-panel bg-white rounded-lg shadow-xs border border-stroke hover:border-brand/40 transition-all cursor-pointer" onClick={() => handleCustomerClick(customer)}>
              {/* Header */}
              <div className="p-4 border-b border-canvas-alt">
                <div className="flex items-start justify-between mb-2.5">
                  <div className="flex items-center gap-3">
                    <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-brand-light text-brand flex items-center justify-center font-bold text-sm border border-brand/20">
                      {customer.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="bg-gray-100 text-charcoal text-[11px] font-bold px-1.5 py-0.5 rounded-md border border-gray-200">#{index + 1}</span>
                        <h3 className="text-sm font-bold text-charcoal">{customer.name}</h3>
                      </div>
                      <CustomerSourceBadge customer={customer} className="mb-1" />
                      <div className="flex items-center gap-1 text-xs text-charcoal-muted">
                        <span className="font-semibold text-charcoal">{customer.phone}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    getCustomerStatus(customer) === 'Active'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-red-50 text-red-700 border-red-200'
                  }`}>
                    {getCustomerStatus(customer)}
                  </span>
                </div>
                {(user?.role === 'HOST' || user?.role === 'ADMIN') && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditCustomer(customer);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-charcoal hover:bg-charcoal-dark text-white text-xs font-semibold rounded-md shadow-xs transition-colors mb-2"
                  >
                    <svg className="w-3.5 h-3.5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </button>
                )}

                {/* Contact Info */}
                <div className="space-y-1">
                  {customer.email && (
                    <div className="text-xs text-charcoal-muted">
                      <span>{customer.email}</span>
                    </div>
                  )}
                  {customer.address && (
                    <div className="text-xs text-charcoal-muted">
                      <span>{customer.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Stats */}
              <div className="p-4">
                <div className="grid grid-cols-3 gap-2.5 mb-3">
                  <div className="text-center bg-canvas p-2.5 rounded-lg border border-stroke">
                    <div className="text-[11px] text-charcoal-muted font-semibold uppercase tracking-wide">Calls</div>
                    <div className="text-base font-extrabold text-charcoal">{customer.outsideCalls || 0}</div>
                  </div>
                  <div className="text-center bg-canvas p-2.5 rounded-lg border border-stroke">
                    <div className="text-[11px] text-charcoal-muted font-semibold uppercase tracking-wide">Services</div>
                    <div className="text-base font-extrabold text-charcoal">{customer.carryInServices || 0}</div>
                  </div>
                  <div className="text-center bg-canvas p-2.5 rounded-lg border border-stroke">
                    <div className="text-[11px] text-charcoal-muted font-semibold uppercase tracking-wide">Total</div>
                    <div className="text-base font-extrabold text-brand">{customer.totalInteractions || 0}</div>
                  </div>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-canvas-alt text-xs">
                  <div>
                    <div className="text-[10px] font-bold text-charcoal-muted uppercase tracking-wide">Created</div>
                    <div className="font-semibold text-charcoal">
                      {customer.createdAt
                        ? new Date(customer.createdAt).toLocaleDateString()
                        : 'N/A'
                      }
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-charcoal-muted uppercase tracking-wide">Last Activity</div>
                    <div className="font-semibold text-charcoal">
                      {customer.lastActivityDate
                        ? new Date(customer.lastActivityDate).toLocaleDateString()
                        : 'Never'
                      }
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
        {loadMoreButton}
      </div></ResponsiveView>
      </>)}
</section>

      {/* Customer Details Modal */}
      <CustomerDetailsModal
        customer={selectedCustomer}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        drawer={isWorkspace}
      />

      {/* Edit Customer Modal */}
      <EditCustomerModal
        customer={selectedCustomer}
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        onSaved={handleCustomerSaved}
      />

      {/* Export Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Customer Directory"
        filteredCount={total}
        totalCount={summary.customers}
      />
    </div>
  );
};

export default CustomerDirectory;
