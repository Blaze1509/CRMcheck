import Dialog from '../components/Dialog';
import ResponsiveView from '../components/ResponsiveView';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import React, { useState, useEffect, useRef } from 'react';
import useOrderStore from '../store/orderStore';
import useAuthStore from '../store/authStore';
import AddOrderModal from '../components/AddOrderModal';
import { RemarkSummary, parseOrderRemark } from '../components/OrderRemarkDisplay';
import OrderHoldModal from '../components/OrderHoldModal';
import OrderBillModal from '../components/OrderBillModal';
import OrderCompleteModal from '../components/OrderCompleteModal';
import OrderRevertModal from '../components/OrderRevertModal';
import OrderEditModal from '../components/OrderEditModal';
import OrderDetailModal from '../components/OrderDetailModal';
import SalesShareModal from '../components/SalesShareModal';
import ExportModal from '../components/ExportModal';
import AnimatedCounter from '../components/AnimatedCounter';
import { exportOrdersToExcel } from '../utils/excelExport';
import { animatePageHeader, animateStaggerCascade, animateTableRows } from '../utils/animations';
import toast from 'react-hot-toast';

const ORDER_ACTION_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];
const ALL_ORDER_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];
const PERSONAL_ORDER_ROLES = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'];

const STATUS_BUTTONS = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'ON_HOLD', label: 'On Hold' },
  { value: 'BILLED', label: 'Billed' },
  { value: 'COMPLETED', label: 'Transported' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const STATUS_BADGE = {
  PENDING:   'bg-gray-100 text-gray-700',
  ON_HOLD:   'bg-yellow-100 text-yellow-700',
  BILLED:    'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-red-100 text-red-700',
};

const STATUS_LABEL = {
  PENDING:   'Pending',
  ON_HOLD:   'On Hold',
  BILLED:    'Billed',
  COMPLETED: 'Transported',
  CANCELLED: 'Cancelled',
};

const formatDate = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const OrdersPage = () => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [showRevertModal, setShowRevertModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createdByFilter, setCreatedByFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });

  const { orders, loading, fetchOrders, cancelOrder } = useOrderStore();
  const { user, users, fetchUsers } = useAuthStore();
  useRealtimeRefresh(() => fetchOrders(dateRange));

  const headerRef = useRef(null);
  const statsRef = useRef(null);
  const tbodyRef = useRef(null);

  useEffect(() => {
    animatePageHeader(headerRef.current);
    animateStaggerCascade(statsRef.current, '> div');
  }, []);

  const canAction = ORDER_ACTION_ROLES.includes(user?.role);
  const canSeeAll = ALL_ORDER_ROLES.includes(user?.role);
  const canCancel = user?.role !== 'COMPANY_BASED_ACCESS';
  const isReadOnly = user?.role === 'COMPANY_BASED_ACCESS';

  const handleExport = async (exportType, password) => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/verify-secret`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${useAuthStore.getState().token}`
        },
        body: JSON.stringify({ secretPassword: password })
      });
      const data = await response.json();
      if (response.ok && data.success && data.hasAccess) {
        const dataToExport = exportType === 'filtered' ? filteredOrders : orders;
        if (dataToExport.length === 0) {
          toast.error('No data to export');
          return;
        }
        await exportOrdersToExcel(dataToExport);
        toast.success(`Successfully exported ${dataToExport.length} orders to Excel`);
        setShowExportModal(false);
      } else {
        toast.error(data.error || 'Invalid secret password');
      }
    } catch (error) {
      toast.error('Failed to export data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (canSeeAll) fetchUsers();
  }, []);

  useEffect(() => {
    // Always fetch all orders; client-side filtering handles status
    const filters = {};
    if (dateRange.startDate) filters.startDate = dateRange.startDate;
    if (dateRange.endDate) filters.endDate = dateRange.endDate;
    fetchOrders(filters);
  }, [dateRange.startDate, dateRange.endDate]);

  const openModal = (type, order) => {
    setSelectedOrder(order);
    if (type === 'hold') setShowHoldModal(true);
    else if (type === 'bill') setShowBillModal(true);
    else if (type === 'complete') setShowCompleteModal(true);
    else if (type === 'revert') setShowRevertModal(true);
    else if (type === 'edit') setShowEditModal(true);
  };

  const closeAll = () => {
    setShowHoldModal(false);
    setShowBillModal(false);
    setShowCompleteModal(false);
    setShowRevertModal(false);
    setShowEditModal(false);
    setSelectedOrder(null);
    setShowDetailModal(false);
  };

  const openDetail = (order) => {
    setSelectedOrder(order);
    setShowDetailModal(true);
  };

  const closeDetail = () => {
    setShowDetailModal(false);
  };

  const handleCancel = async (order) => {
    setIsCancelling(true);
    await cancelOrder(order.id);
    setIsCancelling(false);
    setConfirmCancel(null);
  };

  const filteredOrders = orders.filter(o => {
    if (PERSONAL_ORDER_ROLES.includes(user?.role) && o.createdBy !== user?.username) return false;
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (createdByFilter !== 'ALL' && o.createdBy !== createdByFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inHolds = o.holds?.some(h => h.remark?.toLowerCase().includes(q) || h.heldBy?.toLowerCase().includes(q));
      const match =
        o.salesEntry?.firmName?.toLowerCase().includes(q) ||
        o.salesEntry?.city?.toLowerCase().includes(q) ||
        o.salesEntry?.area?.toLowerCase().includes(q) ||
        o.salesEntry?.gstNo?.toLowerCase().includes(q) ||
        o.salesEntry?.contactPerson1Name?.toLowerCase().includes(q) ||
        o.salesEntry?.contactPerson1Number?.includes(q) ||
        (() => {
          const parsed = parseOrderRemark(o.orderRemark);
          if (parsed) return parsed.items.some(i => i.code.toLowerCase().includes(q) || i.configuration.toLowerCase().includes(q));
          return o.orderRemark?.toLowerCase().includes(q);
        })() ||
        o.calledBy?.toLowerCase().includes(q) ||
        o.createdBy?.toLowerCase().includes(q) ||
        o.status?.toLowerCase().includes(q) ||
        o.billingRemark?.toLowerCase().includes(q) ||
        o.billedBy?.toLowerCase().includes(q) ||
        o.completionRemark?.toLowerCase().includes(q) ||
        o.completedBy?.toLowerCase().includes(q) ||
        inHolds;
      if (!match) return false;
    }
    return true;
  });

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return '↕';
    if (sortConfig.direction === 'asc') return '↑';
    if (sortConfig.direction === 'desc') return '↓';
    return '↕';
  };

  const uniqueCreators = [...new Set(orders.map(o => o.createdBy))].sort();

  const stats = {
    total: filteredOrders.length,
    pending: filteredOrders.filter(o => o.status === 'PENDING').length,
    onHold: filteredOrders.filter(o => o.status === 'ON_HOLD').length,
    billed: filteredOrders.filter(o => o.status === 'BILLED').length,
    completed: filteredOrders.filter(o => o.status === 'COMPLETED').length,
    cancelled: filteredOrders.filter(o => o.status === 'CANCELLED').length,
  };

  const clearFilters = () => {
    setStatusFilter('ALL');
    setCreatedByFilter('ALL');
    setDateRange({ startDate: '', endDate: '' });
    setSearchQuery('');
  };

  const hasFilters = statusFilter !== 'ALL' || createdByFilter !== 'ALL' || dateRange.startDate || dateRange.endDate || searchQuery.trim();

  let sortedOrders = [...filteredOrders];
  if (sortConfig.key && sortConfig.direction) {
    sortedOrders.sort((a, b) => {
      let aVal, bVal;
      switch (sortConfig.key) {
        case 'firm': aVal = a.salesEntry?.firmName || ''; bVal = b.salesEntry?.firmName || ''; break;
        case 'remark': aVal = a.orderRemark || ''; bVal = b.orderRemark || ''; break;
        case 'calledBy': aVal = a.calledBy || ''; bVal = b.calledBy || ''; break;
        case 'status': aVal = a.status || ''; bVal = b.status || ''; break;
        case 'createdBy': aVal = a.createdBy || ''; bVal = b.createdBy || ''; break;
        case 'date': aVal = new Date(a.createdAt); bVal = new Date(b.createdAt); break;
        default: return 0;
      }
      if (aVal instanceof Date) return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      return sortConfig.direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
  }

  useEffect(() => {
    if (!loading && sortedOrders.length > 0 && tbodyRef.current) {
      animateTableRows(tbodyRef.current);
    }
  }, [loading, sortedOrders.length, statusFilter]);

  return (
    <div className="crm-page ">
      {/* Header */}
      <div ref={headerRef} className="crm-page-header crm-panel flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4 bg-white p-5 sm:p-6 rounded-lg border border-stroke shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand bg-brand-light px-2.5 py-1 rounded-md mb-2">
            Operations &bull; Order Fulfillment
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-charcoal">
            Orders &amp; Dispatch
          </h1>
          <p className="text-sm text-charcoal-muted mt-1">
            Track customer purchase orders, manage billing, and update dispatch logistics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {user?.role === 'HOST' && (
            <button
              onClick={() => setShowExportModal(true)}
              disabled={isExporting}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm border transition-all ${
                isExporting
                  ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                  : 'bg-white border-stroke text-charcoal hover:border-brand hover:text-brand hover:bg-brand-light/20 shadow-xs'
              }`}
            >
              <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {isExporting ? 'Exporting...' : 'Export Excel'}
            </button>
          )}
          {!isReadOnly && (
            <button
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm bg-charcoal hover:bg-charcoal-dark text-white shadow-xs transition-all"
            >
              <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              Share Intake
            </button>
          )}
          {!isReadOnly && (
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm text-white bg-brand hover:bg-brand-hover shadow-xs hover:shadow-sm transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              Add Order
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div ref={statsRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
        <div className="crm-stat-card crm-panel bg-white border border-stroke rounded-lg p-3.5 text-center shadow-xs">
          <p className="text-2xl font-extrabold text-charcoal"><AnimatedCounter value={stats.total} /></p>
          <p className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mt-1">Total</p>
        </div>
        <div className="crm-stat-card crm-panel bg-white border border-stroke rounded-lg p-3.5 text-center shadow-xs">
          <p className="text-2xl font-extrabold text-brand"><AnimatedCounter value={stats.pending} /></p>
          <p className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mt-1">Pending</p>
        </div>
        <div className="crm-stat-card crm-panel bg-white border border-stroke rounded-lg p-3.5 text-center shadow-xs">
          <p className="text-2xl font-extrabold text-amber-600"><AnimatedCounter value={stats.onHold} /></p>
          <p className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mt-1">On Hold</p>
        </div>
        <div className="crm-stat-card crm-panel bg-white border border-stroke rounded-lg p-3.5 text-center shadow-xs">
          <p className="text-2xl font-extrabold text-charcoal"><AnimatedCounter value={stats.billed} /></p>
          <p className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mt-1">Billed</p>
        </div>
        <div className="crm-stat-card crm-panel bg-white border border-stroke rounded-lg p-3.5 text-center shadow-xs">
          <p className="text-2xl font-extrabold text-emerald-600"><AnimatedCounter value={stats.completed} /></p>
          <p className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mt-1">Transported</p>
        </div>
        <div className="crm-stat-card crm-panel bg-white border border-stroke rounded-lg p-3.5 text-center shadow-xs">
          <p className="text-2xl font-extrabold text-red-600"><AnimatedCounter value={stats.cancelled} /></p>
          <p className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mt-1">Cancelled</p>
        </div>
      </div>

      {/* Filters */}
      <div className="crm-panel bg-white rounded-lg shadow-xs border border-stroke p-4 sm:p-5 mb-6 space-y-3.5">
        {/* Search + Created By + Date Range */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-1">
            <input aria-label="Search orders..."
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search orders..."
              className="w-full px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm bg-canvas focus:bg-white focus:ring-2 focus:ring-brand/20 focus:border-brand text-charcoal transition-all"
            />
          </div>

          {canSeeAll && (
            <div>
              <select aria-label="All Users"
                value={createdByFilter}
                onChange={e => setCreatedByFilter(e.target.value)}
                className="w-full px-3.5 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal"
              >
                <option value="ALL">All Users</option>
                {uniqueCreators.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}

          <div className={`flex items-center gap-2 ${canSeeAll ? 'sm:col-span-2 lg:col-span-2' : 'sm:col-span-1 lg:col-span-3'}`}>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={e => setDateRange(p => ({ ...p, startDate: e.target.value }))}
              className="flex-1 px-3 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal"
            />
            <span className="text-charcoal-muted text-xs font-medium">to</span>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={e => setDateRange(p => ({ ...p, endDate: e.target.value }))}
              className="flex-1 px-3 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-2 focus:ring-brand/20 focus:border-brand bg-white text-charcoal"
            />
          </div>
        </div>

        {/* Status buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-canvas-alt">
          <span className="text-xs font-bold uppercase tracking-wider text-charcoal-muted mr-1">Status:</span>
          {STATUS_BUTTONS.map(({ value, label }) => {
            const active = statusFilter === value;
            return (
              <button
                key={value}
                onClick={() => setStatusFilter(value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  active
                    ? 'bg-brand text-white shadow-xs'
                    : 'bg-canvas text-charcoal-muted border border-stroke hover:border-brand hover:text-brand'
                }`}
              >
                {label}
              </button>
            );
          })}
          {hasFilters && (
            <button onClick={clearFilters} className="ml-auto text-xs text-brand hover:underline font-bold">
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Desktop Table */}
      <ResponsiveView desktop breakpoint={1280}><div className="hidden xl:block">
        {loading ? (
          <div className="crm-panel text-center py-16 bg-white rounded-lg border border-stroke">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand mx-auto mb-3"></div>
            <p className="text-charcoal-muted font-medium text-sm">Loading orders...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="crm-panel text-center py-16 bg-white rounded-lg border border-stroke">
            <p className="text-charcoal-muted font-semibold text-sm">No orders found</p>
          </div>
        ) : (
          <div className="crm-panel bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
            <div className="overflow-x-auto">
              <table className="crm-table min-w-full divide-y divide-stroke">
                <thead className="bg-canvas-alt">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 text-left text-xs font-semibold w-10 text-gray-600 border-b border-stroke hover:bg-gray-100">#</th>
                    <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "firm" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('firm')} className="px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">
                      <div className="flex items-center gap-1">Firm {getSortIcon('firm')}</div>
                    </th>
                    {user?.role === 'HOST' && (
                      <th scope="col" className="px-3.5 py-2.5 text-left text-xs font-semibold whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">Brand</th>
                    )}
                    <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "remark" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('remark')} className="px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">
                      <div className="flex items-center gap-1">Order Remark {getSortIcon('remark')}</div>
                    </th>
                    <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "calledBy" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('calledBy')} className="px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">
                      <div className="flex items-center gap-1">Called By {getSortIcon('calledBy')}</div>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-left text-xs font-semibold whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">Dispatch From</th>
                    <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "status" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('status')} className="px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">
                      <div className="flex items-center gap-1">Status {getSortIcon('status')}</div>
                    </th>
                    <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "createdBy" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('createdBy')} className="px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">
                      <div className="flex items-center gap-1">Created By {getSortIcon('createdBy')}</div>
                    </th>
                    <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "date" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('date')} className="px-3.5 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">
                      <div className="flex items-center gap-1">Created At {getSortIcon('date')}</div>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 text-left text-xs font-semibold whitespace-nowrap text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
                  </tr>
                </thead>
                <tbody ref={tbodyRef} className="bg-white divide-y divide-canvas-alt">
                  {sortedOrders.map((order, index) => {
                    return (
                    <React.Fragment key={order.id}>
                      <tr
                      className={`cursor-pointer hover:bg-canvas transition-colors align-top ${order.status === 'CANCELLED' ? 'opacity-70 bg-gray-50/50' : ''}`}
                      onClick={() => openDetail(order)}
                    >
                        <td className="px-3.5 py-2.5 text-xs font-medium text-gray-500">{index + 1}</td>
                        <td className="px-3.5 py-2.5">
                          <p className={`font-semibold text-xs sm:text-sm text-charcoal ${order.status === 'CANCELLED' ? 'line-through' : ''}`}>{order.salesEntry?.firmName}</p>
                          <p className="text-xs text-charcoal-muted mt-0.5">{order.salesEntry?.city}{order.salesEntry?.area ? ` · ${order.salesEntry.area}` : ''}</p>
                        </td>
                        {user?.role === 'HOST' && (
                          <td className="px-3.5 py-2.5 text-xs font-semibold text-brand whitespace-nowrap">
                            {order.brandName || '—'}
                          </td>
                        )}
                        <td className="px-3.5 py-2.5 text-xs sm:text-sm text-charcoal max-w-[200px]">
                          <RemarkSummary remark={order.orderRemark} />
                        </td>
                        <td className="px-3.5 py-2.5 text-xs sm:text-sm text-charcoal-muted whitespace-nowrap">{order.calledBy || '—'}</td>
                        <td className="px-3.5 py-2.5">
                          {order.dispatchFrom ? (
                            <div className="flex flex-wrap gap-1">
                              {order.dispatchFrom.split(',').map(loc => (
                                <span key={loc} className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                                  {loc.trim()}
                                </span>
                              ))}
                            </div>
                          ) : <span className="text-gray-400 text-xs">—</span>}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                            order.status === 'PENDING' ? 'bg-gray-100 text-gray-700 border-gray-200' :
                            order.status === 'ON_HOLD' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            order.status === 'BILLED' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            order.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            'bg-red-50 text-red-700 border-red-200'
                          }`}>
                            {STATUS_LABEL[order.status] || order.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-xs sm:text-sm text-charcoal-muted whitespace-nowrap">{order.createdBy}</td>
                        <td className="px-3.5 py-2.5 text-xs text-charcoal-muted whitespace-nowrap">
                          <div>{formatDate(order.createdAt)}</div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <ActionButtons
                            order={order}
                            canAction={canAction}
                            canCancel={canCancel}
                            onHold={() => openModal('hold', order)}
                            onBill={() => openModal('bill', order)}
                            onComplete={() => openModal('complete', order)}
                            onCancel={() => setConfirmCancel(order)}
                            onRevert={() => openModal('revert', order)}
                            onEdit={() => openModal('edit', order)}
                            isHost={user?.role === 'HOST'}
                            isReadOnly={isReadOnly}
                          />
                        </td>
                      </tr>
                    </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div></ResponsiveView>

      {/* Mobile Cards */}
      <ResponsiveView breakpoint={1280}><div className="xl:hidden space-y-3">
        {loading ? (
          <div className="crm-panel text-center py-12 bg-white rounded-lg border border-stroke">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand mx-auto mb-3"></div>
            <p className="text-charcoal-muted text-sm">Loading orders...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="crm-panel text-center py-12 bg-white rounded-lg border border-stroke">
            <p className="text-charcoal-muted text-sm font-medium">No orders found</p>
          </div>
        ) : (
          filteredOrders.map(order => (
            <div
              key={order.id}
              onClick={() => openDetail(order)}
              className={`cursor-pointer bg-white rounded-lg border p-4 ${order.status === 'CANCELLED' ? 'opacity-70 border-red-200 bg-red-50/20' : 'border-stroke'} hover:border-brand/40 shadow-xs transition`}
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <p className={`font-bold text-sm text-charcoal ${order.status === 'CANCELLED' ? 'line-through' : ''}`}>{order.salesEntry?.firmName}</p>
                  <p className="text-xs text-charcoal-muted">{order.salesEntry?.city}{order.salesEntry?.area ? ` · ${order.salesEntry.area}` : ''}</p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                  order.status === 'PENDING' ? 'bg-gray-100 text-gray-700 border-gray-200' :
                  order.status === 'ON_HOLD' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                  order.status === 'BILLED' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                  order.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                  'bg-red-50 text-red-700 border-red-200'
                }`}>
                  {STATUS_LABEL[order.status] || order.status.replace('_', ' ')}
                </span>
              </div>

              <div className="mb-1.5"><span className="font-semibold text-charcoal-muted text-xs">Remark: </span><RemarkSummary remark={order.orderRemark} /></div>
              {order.brandName && user?.role === 'HOST' && <p className="text-xs text-brand font-semibold mb-1">Brand: {order.brandName}</p>}
              {order.calledBy && <p className="text-xs text-charcoal-muted mb-1">Called by: {order.calledBy}</p>}
              {order.dispatchFrom && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {order.dispatchFrom.split(',').map(loc => (
                    <span key={loc} className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      {loc.trim()}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-xs text-charcoal-muted mb-3">By {order.createdBy} · {formatDate(order.createdAt)}</p>

              <ActionButtons
                order={order}
                canAction={canAction}
                canCancel={canCancel}
                onHold={() => openModal('hold', order)}
                onBill={() => openModal('bill', order)}
                onComplete={() => openModal('complete', order)}
                onCancel={() => setConfirmCancel(order)}
                onRevert={() => openModal('revert', order)}
                onEdit={() => openModal('edit', order)}
                isHost={user?.role === 'HOST'}
                isReadOnly={isReadOnly}
              />
            </div>
          ))
        )}
      </div></ResponsiveView>

      {confirmCancel && (
        <Dialog className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="crm-panel bg-white rounded-lg p-6 max-w-sm w-full shadow-lg border border-stroke">
            <h3 className="text-base font-bold text-charcoal mb-1.5">Cancel Order?</h3>
            <p className="text-xs sm:text-sm text-charcoal-muted mb-1">Firm: <strong className="text-charcoal">{confirmCancel.salesEntry?.firmName}</strong></p>
            <p className="text-xs text-charcoal-muted mb-5">The order will be marked as cancelled and remain visible in records.</p>
            <div className="flex gap-2.5">
              <button onClick={() => setConfirmCancel(null)} disabled={isCancelling} className="flex-1 py-2 bg-gray-100 text-charcoal rounded-lg hover:bg-gray-200 text-xs sm:text-sm font-semibold transition-colors">Go Back</button>
              <button onClick={() => handleCancel(confirmCancel)} disabled={isCancelling} className="flex-1 py-2 bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-50 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors">
                {isCancelling ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {showAddModal && <AddOrderModal onClose={() => setShowAddModal(false)} />}
      {showShareModal && <SalesShareModal isOpen={showShareModal} onClose={() => setShowShareModal(false)} />}
      {showExportModal && (
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleExport}
          totalCount={orders.length}
          filteredCount={filteredOrders.length}
          title="Export Orders to Excel"
        />
      )}
      {showDetailModal && selectedOrder && <OrderDetailModal order={selectedOrder} onClose={closeDetail} />}
      {showHoldModal && selectedOrder && <OrderHoldModal order={selectedOrder} onClose={closeAll} />}
      {showBillModal && selectedOrder && <OrderBillModal order={selectedOrder} onClose={closeAll} />}
      {showCompleteModal && selectedOrder && <OrderCompleteModal order={selectedOrder} onClose={closeAll} />}
      {showRevertModal && selectedOrder && <OrderRevertModal order={selectedOrder} onClose={closeAll} />}
      {showEditModal && selectedOrder && <OrderEditModal order={selectedOrder} onClose={closeAll} />}
    </div>
  );
};

const ActionButtons = ({ order, canAction, canCancel, onHold, onBill, onComplete, onCancel, onRevert, onEdit, isHost, isReadOnly }) => {
  if (isReadOnly) return null;
  const { status } = order;
  const isCancelled = status === 'CANCELLED';
  const isCompleted = status === 'COMPLETED';
  const isBilled = status === 'BILLED';

  return (
    <div className="crm-row-actions flex flex-wrap gap-1.5 min-w-[90px]">
      {isHost && (
        <button onClick={(e) => { e.stopPropagation(); onEdit(); }} className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-charcoal rounded-md text-xs font-semibold text-left whitespace-nowrap transition-colors">
          Edit
        </button>
      )}
      {canAction && !isCancelled && !isCompleted && !isBilled && (
        <button onClick={(e) => { e.stopPropagation(); onHold(); }} className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-md text-xs font-semibold text-left whitespace-nowrap transition-colors">
          Hold
        </button>
      )}
      {canAction && ['PENDING', 'ON_HOLD'].includes(status) && (
        <button onClick={(e) => { e.stopPropagation(); onBill(); }} className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-md text-xs font-semibold text-left whitespace-nowrap transition-colors">
          Bill
        </button>
      )}
      {canAction && isBilled && (
        <button onClick={(e) => { e.stopPropagation(); onComplete(); }} className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-md text-xs font-semibold text-left whitespace-nowrap transition-colors">
          Transport
        </button>
      )}
      {canCancel && !isCancelled && !isCompleted && (
        <button onClick={(e) => { e.stopPropagation(); onCancel(); }} className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-md text-xs font-semibold text-left whitespace-nowrap transition-colors">
          Cancel
        </button>
      )}
      {isHost && isCancelled && (
        <button onClick={(e) => { e.stopPropagation(); onRevert(); }} className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-md text-xs font-semibold text-left whitespace-nowrap transition-colors">
          Revert
        </button>
      )}
    </div>
  );
};

export default OrdersPage;
