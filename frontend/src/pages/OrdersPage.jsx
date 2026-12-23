import PageSkeleton, { ContentSkeleton } from '../components/LoadingSkeleton';
import { ActionButton } from '../components/AsyncAction';
import InsightsPanel from '../components/InsightsPanel';
import { PageHeader } from '../components/WorkspaceUI';
import Dialog from '../components/Dialog';
import ResponsiveView from '../components/ResponsiveView';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import ListRefreshStatus from '../components/ListRefreshStatus';
import useOrderStore from '../store/orderStore';
import useAuthStore from '../store/authStore';
import AddOrderModal from '../components/AddOrderModal';
import { parseOrderRemark } from '../components/OrderRemarkDisplay';
import OrderHoldModal from '../components/OrderHoldModal';
import OrderBillModal from '../components/OrderBillModal';
import OrderCompleteModal from '../components/OrderCompleteModal';
import OrderRevertModal from '../components/OrderRevertModal';
import OrderEditModal from '../components/OrderEditModal';
import OrderDetailModal from '../components/OrderDetailModal';
import SalesShareModal from '../components/SalesShareModal';
import ExportModal from '../components/ExportModal';
import { exportOrdersToExcel } from '../utils/excelExport';
import { orderMatchesPage } from '../utils/orderFilters';
import { animatePageHeader, animateTableRows } from '../utils/animations';
import { SalesIcon, sinceLabel } from '../utils/salesUi';
import toast from 'react-hot-toast';

const ORDER_ACTION_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];
const ALL_ORDER_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];

const STATUS_BUTTONS = [
  { value: 'ALL', label: 'All', stat: 'total' },
  { value: 'PENDING', label: 'Pending', stat: 'pending' },
  { value: 'ON_HOLD', label: 'On hold', stat: 'onHold' },
  { value: 'BILLED', label: 'Billed', stat: 'billed' },
  { value: 'COMPLETED', label: 'Transported', stat: 'completed' },
  { value: 'CANCELLED', label: 'Cancelled', stat: 'cancelled' },
];

const STATUS_LABEL = {
  PENDING: 'Pending',
  ON_HOLD: 'On hold',
  BILLED: 'Billed',
  COMPLETED: 'Transported',
  CANCELLED: 'Cancelled',
};

// Workflow stages for the banner strip: one cobalt ramp validated on the navy surface (lightest = needs action).
const PIPELINE = [
  { key: 'pending', status: 'PENDING', label: 'Pending', fill: '#C9D4F7', ink: 'rgb(15 23 42)' },
  { key: 'onHold', status: 'ON_HOLD', label: 'On hold', fill: '#9AAEF0', ink: 'rgb(15 23 42)' },
  { key: 'billed', status: 'BILLED', label: 'Billed', fill: '#6684EA', ink: 'rgb(15 23 42)' },
  { key: 'completed', status: 'COMPLETED', label: 'Transported', fill: '#3B66F0', ink: 'white' },
];

const inr = value => `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`;
const num = value => (Number(value) || 0).toLocaleString('en-IN');
const fullDate = d => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const DAY = 86400000;
const daysSince = d => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / DAY));
const relative = d => {
  if (!d) return '—';
  const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} h ago`;
  return sinceLabel(d);
};

/** Value, units and item codes for one order; plain-text remarks have no itemised value. */
function orderFigures(order) {
  const parsed = parseOrderRemark(order.orderRemark);
  if (!parsed) return { itemised: false, text: order.orderRemark || '' };
  const units = parsed.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const items = parsed.items.map(item => `${item.code || 'Item'} × ${num(item.qty)}`).join(', ');
  return { itemised: true, value: Number(parsed.grandTotal) || 0, count: parsed.items.length, units, items };
}

/** The one action that moves an order forward for this user, plus the rest for the ⋯ menu (same rules as before). */
function orderActions(order, { canAction, canCancel, isHost, isReadOnly }) {
  if (isReadOnly) return { primary: null, more: [] };
  const { status } = order;
  const cancelled = status === 'CANCELLED';
  const completed = status === 'COMPLETED';
  const billed = status === 'BILLED';
  const all = [];
  if (canAction && ['PENDING', 'ON_HOLD'].includes(status)) all.push({ type: 'bill', label: 'Bill', icon: 'receipt' });
  if (canAction && billed) all.push({ type: 'complete', label: 'Transport', icon: 'truck' });
  if (isHost && cancelled) all.push({ type: 'revert', label: 'Revert', icon: 'undo' });
  if (canAction && !cancelled && !completed && !billed) all.push({ type: 'hold', label: 'Hold', icon: 'pause' });
  if (isHost) all.push({ type: 'edit', label: 'Edit', icon: 'edit' });
  if (canCancel && !cancelled && !completed) all.push({ type: 'cancel', label: 'Cancel order', icon: 'close', danger: true });
  const primary = all.find(a => ['bill', 'complete', 'revert'].includes(a.type)) || null;
  return { primary, more: all.filter(a => a !== primary) };
}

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
  const [registerView, setRegisterView] = useState('board');
  const [createdByFilter, setCreatedByFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
  const [summary, setSummary] = useState(null);

  const { orders, total, scopeTotal, stats, creators, loaded, loading, loadingMore, failed: listFailed, fetchOrderPage, refreshOrders, fetchAllOrders, cancelOrder, fetchDispatchSummary } = useOrderStore();
  const { user, fetchUsers } = useAuthStore();
  // A05: live events refresh this list only while the page is mounted.
  useEffect(() => useOrderStore.getState().attachView(), []);
  useRealtimeRefresh(() => refreshOrders());
  // Typing settles before the server search runs; every other filter applies immediately.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const pageQuery = {
    status: statusFilter, createdBy: createdByFilter, q: debouncedSearch,
    ...(sortConfig.key && sortConfig.direction ? { sort: sortConfig.key, dir: sortConfig.direction } : {}),
    startDate: dateRange.startDate, endDate: dateRange.endDate,
  };

  const headerRef = useRef(null);
  const tbodyRef = useRef(null);


  const canAction = ORDER_ACTION_ROLES.includes(user?.role);
  const canSeeAll = ALL_ORDER_ROLES.includes(user?.role);
  const canCancel = user?.role !== 'COMPANY_BASED_ACCESS';
  const isReadOnly = user?.role === 'COMPANY_BASED_ACCESS';
  const isHost = user?.role === 'HOST';
  const roleFlags = { canAction, canCancel, isHost, isReadOnly };

  // The banner reflects the live queue (not the filters); it refetches whenever the status counts move.
  useEffect(() => {
    // Wait for the first page so the default (empty) counts do not trigger an extra fetch.
    if (!loaded) return undefined;
    let alive = true;
    fetchDispatchSummary().then(result => { if (alive) setSummary(result); });
    return () => { alive = false; };
  }, [loaded, fetchDispatchSummary, stats.billed, stats.pending, stats.completed, stats.cancelled]);

  const dispatch = useMemo(() => {
    if (!summary) return null;
    let units = 0, value = 0, itemised = 0;
    for (const order of summary.billed) {
      const f = orderFigures(order);
      if (!f.itemised) continue;
      itemised += 1;
      units += f.units;
      value += f.value;
    }
    return {
      count: summary.billedTotal, sampled: summary.billed.length, itemised, units, value,
      oldestDays: summary.oldestPending ? daysSince(summary.oldestPending.createdAt) : null,
    };
  }, [summary]);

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
        const allOrders = await fetchAllOrders(dateRange);
        const dataToExport = exportType === 'filtered'
          ? allOrders.filter(o => orderMatchesPage(o, { user, statusFilter, createdByFilter, searchQuery }))
          : allOrders;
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
    } catch {
      toast.error('Failed to export data. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (canSeeAll) fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load the user list once on mount, as before
  }, []);

  useEffect(() => {
    fetchOrderPage(pageQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pageQuery is derived from exactly these inputs
  }, [statusFilter, createdByFilter, debouncedSearch, sortConfig.key, sortConfig.direction, dateRange.startDate, dateRange.endDate]);

  const openModal = (type, order) => {
    if (type === 'cancel') { setConfirmCancel(order); return; }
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

  const handleCancel = async (order) => {
    setIsCancelling(true);
    try {
      await cancelOrder(order.id);
      setConfirmCancel(null);
    } catch {
      // The store displays the request error. Keep the confirmation open for retry.
    } finally {
      setIsCancelling(false);
    }
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key, direction });
  };

  const sortState = (key) => (sortConfig.key === key && sortConfig.direction ? sortConfig.direction : null);
  const ariaSort = (...keys) => {
    const state = keys.map(sortState).find(Boolean);
    return state === 'asc' ? 'ascending' : state === 'desc' ? 'descending' : 'none';
  };
  const sortProps = (id) => ({ id, state: sortState(id), onSort: handleSort });

  const clearFilters = () => {
    setStatusFilter('ALL');
    setCreatedByFilter('ALL');
    setDateRange({ startDate: '', endDate: '' });
    setSearchQuery('');
    setSortConfig({ key: null, direction: null });
  };

  const hasFilters = Boolean(statusFilter !== 'ALL' || createdByFilter !== 'ALL' || dateRange.startDate || dateRange.endDate || searchQuery.trim() || sortConfig.direction);

  const hasMore = orders.length < total;
  const loadMoreButton = hasMore && (
    <div className="od-more-rows">
      <ActionButton type="button" className="cf-btn cf-btn--ghost" onClick={() => fetchOrderPage(pageQuery, { append: true })} disabled={loadingMore}>
        {loadingMore ? 'Loading…' : 'Load more'}
      </ActionButton>
      <span>Showing {num(orders.length)} of {num(total)}</span>
    </div>
  );

  useEffect(() => {
    if (!loading && orders.length > 0 && tbodyRef.current) {
      animateTableRows(tbodyRef.current);
    }
  }, [loading, orders.length, statusFilter]);

  const pipelineTotal = PIPELINE.reduce((sum, stage) => sum + (stats[stage.key] || 0), 0);

  const emptyState = (
    <div className="od-empty">
      <SalesIcon name="receipt" size={22} />
      <p>{hasFilters ? 'No orders match these filters' : 'No orders yet'}</p>
      {hasFilters && <button type="button" onClick={clearFilters}>Reset filters</button>}
    </div>
  );

  const loadingPage = !loaded && !listFailed;
  useEffect(() => {
    if (!loadingPage) animatePageHeader(headerRef.current);
  }, [loadingPage]);

  if (loadingPage) return <PageSkeleton pathname="/orders" />;

  return (
    <div className="crm-page od-page">
      <PageHeader ref={headerRef} className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Operations &bull; Order fulfillment</span>
          <h1>Orders &amp; <em>dispatch</em></h1>
          <p>Order register · {num(stats.total)} orders</p>
        </div>
        <div className="cf-header-actions">
          {isHost && (
            <ActionButton busy={isExporting} type="button" onClick={() => setShowExportModal(true)} disabled={isExporting} className="cf-btn cf-btn--ghost">
              <SalesIcon name="download" />{isExporting ? 'Exporting…' : 'Export Excel'}
            </ActionButton>
          )}
          {!isReadOnly && (
            <button type="button" onClick={() => setShowShareModal(true)} className="cf-btn cf-btn--dark"><SalesIcon name="share" />Share intake</button>
          )}
          {!isReadOnly && (
            <button type="button" onClick={() => setShowAddModal(true)} className="cf-btn cf-btn--primary"><SalesIcon name="plus" />Add order</button>
          )}
        </div>
      </PageHeader>

      {/* Dispatch banner: the live billed queue and how the whole order book is spread across the workflow. */}
      <InsightsPanel>
      <section className="od-banner" aria-label="Dispatch queue">
        <div className="od-banner-main">
          <span className="od-banner-mark"><SalesIcon name="truck" size={22} /></span>
          <div className="od-banner-copy">
            <span className="od-banner-kicker">Dispatch queue</span>
            {dispatch ? (
              <h2>
                {dispatch.count > 0 ? <><b>{num(dispatch.count)}</b> awaiting transport</> : 'Nothing awaiting transport'}
                {dispatch.itemised > 0 && <span> · {num(dispatch.units)} units · {inr(dispatch.value)} billed</span>}
              </h2>
            ) : <h2 className="od-banner-skel" aria-hidden="true">&nbsp;</h2>}
            {dispatch && dispatch.count > 0 && (dispatch.sampled < dispatch.count || dispatch.itemised < dispatch.sampled) && (
              <p>
                {dispatch.itemised === 0
                  ? 'These orders have text-only remarks, so no value is shown'
                  : <>
                    {dispatch.sampled < dispatch.count ? `Value covers the oldest ${num(dispatch.sampled)} billed orders` : 'Value covers itemised orders'}
                    {dispatch.itemised < dispatch.sampled ? ` · ${num(dispatch.sampled - dispatch.itemised)} with a text-only remark` : ''}
                  </>}
              </p>
            )}
          </div>
          {dispatch?.count > 0 && (
            <button type="button" className="sa-btn-glass od-banner-cta" onClick={() => setStatusFilter('BILLED')}>
              Review dispatch<SalesIcon name="arrow" />
            </button>
          )}
          <dl className="od-banner-side">
            <div><dt>Waiting to bill</dt><dd>{num((stats.pending || 0) + (stats.onHold || 0))}</dd></div>
            <div><dt>Oldest pending</dt><dd>{dispatch?.oldestDays == null ? '—' : dispatch.oldestDays === 0 ? 'Today' : `${dispatch.oldestDays} d`}</dd></div>
          </dl>
        </div>
        {pipelineTotal > 0 && (
          <div className="od-pipeline">
            <div className="od-pipeline-heading"><div><span className="od-pipeline-eyebrow">ORDER OVERVIEW</span><h3>Order pipeline</h3></div><span>Select a stage to filter orders</span></div>
            <div className="od-stage-grid" role="group" aria-label="Filter orders by pipeline stage">
              {PIPELINE.map((stage, index) => {
                const value = stats[stage.key] || 0;
                const share = Math.round((value / pipelineTotal) * 100);
                return <button key={stage.key} type="button" className={`od-stage od-stage--${stage.key}`} aria-pressed={statusFilter === stage.status} onClick={() => setStatusFilter(stage.status)}>
                  <span className="od-stage-top"><span className="od-stage-index">{String(index + 1).padStart(2, '0')} / STAGE</span><span className="od-stage-arrow" aria-hidden="true">↗</span></span>
                  <span className="od-stage-body"><span className="od-stage-info"><span className="od-stage-label">{stage.label}</span><strong>{num(value)}</strong><span className="od-stage-caption">{value === 1 ? 'order' : 'orders'}</span></span>
                    <span className="od-stage-orbit" style={{ '--share': `${share}%` }} aria-hidden="true"><span>{share}<small>%</small></span></span>
                  </span>
                  <span className="od-stage-bottom"><span>Share of pipeline</span><span>{share}%</span></span>
                </button>;
              })}
            </div>
            {stats.cancelled > 0 && <p className="od-stage-cancelled">Cancelled orders: <b>{num(stats.cancelled)}</b> · excluded from pipeline</p>}
          </div>
        )}
      </section>
      </InsightsPanel>

      <section className="od-register" aria-label="Order register">
        <div className="od-register-head">
          <div className="od-register-title"><div><span className="od-register-eyebrow">YOUR ORDER WORKSPACE</span><h2>Order register <span>{num(total)}</span></h2><p>Find an order and pick up where you left off.</p></div><div className="od-view-switch" role="group" aria-label="Order view"><button type="button" aria-pressed={registerView === 'board'} onClick={() => setRegisterView('board')}><span aria-hidden="true">▦</span> Board</button><button type="button" aria-pressed={registerView === 'table'} onClick={() => setRegisterView('table')}><span aria-hidden="true">☰</span> Table</button></div></div>
          <div className="cf-status-tabs od-tabs" role="group" aria-label="Filter by order status">
            {STATUS_BUTTONS.map(({ value, label, stat }) => (
              <button key={value} type="button" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)}>
                {label}<b>{num(stats[stat])}</b>
              </button>
            ))}
          </div>
        </div>

        <div className="od-filters">
          <label className="od-search">
            <SalesIcon name="search" />
            <input aria-label="Search orders" type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search firm, item, GST or remark" />
            {searchQuery && <button type="button" aria-label="Clear search" onClick={() => setSearchQuery('')}><SalesIcon name="close" size={14} /></button>}
          </label>
          {canSeeAll && (
            <select aria-label="Created by" value={createdByFilter} onChange={e => setCreatedByFilter(e.target.value)} className="od-select">
              <option value="ALL">All users</option>
              {creators.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <div className={`od-dates ${dateRange.startDate || dateRange.endDate ? 'is-set' : ''}`}>
            <SalesIcon name="clock" />
            <input aria-label="Placed from" type="date" value={dateRange.startDate} onChange={e => setDateRange(p => ({ ...p, startDate: e.target.value }))} />
            <span>to</span>
            <input aria-label="Placed until" type="date" value={dateRange.endDate} onChange={e => setDateRange(p => ({ ...p, endDate: e.target.value }))} />
          </div>
          <button type="button" className="od-reset" onClick={clearFilters} disabled={!hasFilters}>Reset</button>
        </div>

        <ListRefreshStatus refreshing={loading && orders.length > 0} failed={listFailed} onRetry={() => fetchOrderPage(pageQuery)} />

        {registerView === 'board' ? (
          loading && orders.length === 0 ? <ContentSkeleton label="orders" /> : orders.length === 0 ? emptyState : <div className="od-board">
            {orders.map(order => {
              const f = orderFigures(order);
              const actions = orderActions(order, roleFlags);
              const place = [order.salesEntry?.area, order.salesEntry?.city].filter(Boolean).join(' · ');
              const hubs = order.dispatchFrom ? order.dispatchFrom.split(',').map(h => h.trim()).filter(Boolean) : [];
              return <article key={order.id} className={`od-board-card od-board-card--${(order.status || '').toLowerCase()}`}>
                <div className="od-board-card-top"><span className="od-board-id">ORDER / #{order.id}</span><StatusPill status={order.status} /></div>
                <button type="button" className="od-board-firm" onClick={() => openDetail(order)}><span className="od-board-avatar" aria-hidden="true">{(order.salesEntry?.firmName || '?').trim().slice(0, 1).toUpperCase()}</span><span><strong>{order.salesEntry?.firmName || '—'}</strong><small>{place || 'Location not provided'}{isHost && order.brandName ? ` · ${order.brandName}` : ''}</small></span><span className="od-board-open" aria-hidden="true">↗</span></button>
                <div className="od-board-order"><span className="od-board-label">ORDER DETAILS</span>{f.itemised ? <><strong>{inr(f.value)}</strong><span className="od-board-units">{num(f.count)} item{f.count === 1 ? '' : 's'} · {num(f.units)} units</span><p title={f.items}>{f.items}</p></> : <p className="od-board-remark" title={f.text}>{f.text || 'No order details'}</p>}</div>
                <dl className="od-board-meta"><div><dt>Caller</dt><dd>{order.calledBy || '—'}</dd></div><div><dt>Dispatch hub</dt><dd>{hubs.length ? hubs.join(', ') : '—'}</dd></div></dl>
                <footer className="od-board-footer"><div><span>PLACED {relative(order.createdAt)}</span><small>{order.createdBy || '—'} · {fullDate(order.createdAt)}</small></div><div className="od-board-actions"><button type="button" className="od-board-action" onClick={() => openDetail(order)}><SalesIcon name="eye" size={14} />View details</button>{[actions.primary, ...actions.more].filter(Boolean).map(action => <button key={action.type} type="button" className={`od-board-action ${action === actions.primary ? 'is-primary' : ''} ${action.danger ? 'is-danger' : ''}`} onClick={() => openModal(action.type, order)}><SalesIcon name={action.icon} size={14} />{action.label}</button>)}</div></footer>
              </article>;
            })}
            {loadMoreButton}
          </div>
        ) : <>
        <ResponsiveView desktop breakpoint={1280}>
          {loading && orders.length === 0 ? (
            <ContentSkeleton label="orders" />
          ) : orders.length === 0 ? emptyState : (
            <div className="od-table-wrap">
              <table className="od-table">
                <thead>
                  <tr>
                    <th scope="col" aria-sort={ariaSort('firm')}><SortButton {...sortProps('firm')}>Order / firm</SortButton></th>
                    <th scope="col" aria-sort={ariaSort('remark')}><SortButton {...sortProps('remark')}>Value / remark</SortButton></th>
                    <th scope="col" aria-sort={ariaSort('calledBy')}><SortButton {...sortProps('calledBy')}>Caller / hub</SortButton></th>
                    <th scope="col" aria-sort={ariaSort('date', 'createdBy')}>
                      <span className="od-sort-pair"><SortButton {...sortProps('createdBy')}>Creator</SortButton><span aria-hidden="true">/</span><SortButton {...sortProps('date')}>Placed</SortButton></span>
                    </th>
                    <th scope="col" aria-sort={ariaSort('status')}><SortButton {...sortProps('status')}>Status</SortButton></th>
                    <th scope="col" className="od-col-actions"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody ref={tbodyRef}>
                  {orders.map(order => {
                    const f = orderFigures(order);
                    const actions = orderActions(order, roleFlags);
                    const place = [order.salesEntry?.area, order.salesEntry?.city].filter(Boolean).join(' · ');
                    const hubs = order.dispatchFrom ? order.dispatchFrom.split(',').map(h => h.trim()).filter(Boolean) : [];
                    return (
                      <tr key={order.id} className={order.status === 'CANCELLED' ? 'is-cancelled' : ''} onClick={() => openDetail(order)}>
                        <td>
                          <div className="od-firm-cell"><span className="od-firm-avatar" aria-hidden="true">{(order.salesEntry?.firmName || '?').trim().slice(0, 1).toUpperCase()}</span><div><div className="od-firm">
                            <span className="od-id">#{order.id}</span>
                            <button type="button" className="od-firm-name" onClick={e => { e.stopPropagation(); openDetail(order); }}>{order.salesEntry?.firmName || '—'}</button>
                          </div>
                          <p className="od-sub">{place || '—'}{isHost && order.brandName ? <> · <span className="od-brand">{order.brandName}</span></> : null}</p></div></div>
                        </td>
                        <td>
                          {f.itemised ? (
                            <>
                              <p className="od-value">{inr(f.value)}<span>{num(f.count)} item{f.count === 1 ? '' : 's'} · {num(f.units)} units</span></p>
                              <p className="od-sub od-clip" title={f.items}>{f.items}</p>
                            </>
                          ) : (
                            <p className="od-remark od-clip" title={f.text}>{f.text || '—'}</p>
                          )}
                        </td>
                        <td>
                          <p className="od-strong">{order.calledBy || '—'}</p>
                          {hubs.length > 0 ? <p className="od-hubs">{hubs.map(h => <span key={h}>{h}</span>)}</p> : <p className="od-sub">No hub</p>}
                        </td>
                        <td>
                          <p className="od-strong">{order.createdBy || '—'} <span className="od-rel">· {relative(order.createdAt)}</span></p>
                          <p className="od-sub od-mono">{fullDate(order.createdAt)}</p>
                        </td>
                        <td><StatusPill status={order.status} /></td>
                        <td className="od-col-actions" onClick={e => e.stopPropagation()}>
                          <RowActions order={order} actions={actions} onAction={type => openModal(type, order)} onView={() => openDetail(order)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {loadMoreButton}
            </div>
          )}
        </ResponsiveView>

        <ResponsiveView breakpoint={1280}>
          {loading && orders.length === 0 ? (
            <ContentSkeleton label="orders" />
          ) : orders.length === 0 ? emptyState : (
            <div className="od-cards">
              {orders.map(order => {
                const f = orderFigures(order);
                const actions = orderActions(order, roleFlags);
                const place = [order.salesEntry?.area, order.salesEntry?.city].filter(Boolean).join(' · ');
                const hubs = order.dispatchFrom ? order.dispatchFrom.split(',').map(h => h.trim()).filter(Boolean) : [];
                return (
                  <article key={order.id} className={`od-card ${order.status === 'CANCELLED' ? 'is-cancelled' : ''}`} onClick={() => openDetail(order)}>
                    <header>
                      <div>
                        <span className="od-id">#{order.id}</span>
                        <h3 className="od-firm-name">{order.salesEntry?.firmName || '—'}</h3>
                        <p className="od-sub">{place || '—'}{isHost && order.brandName ? ` · ${order.brandName}` : ''}</p>
                      </div>
                      <StatusPill status={order.status} />
                    </header>
                    {f.itemised ? (
                      <p className="od-value">{inr(f.value)}<span>{num(f.count)} item{f.count === 1 ? '' : 's'} · {num(f.units)} units</span></p>
                    ) : (
                      <p className="od-remark od-clip">{f.text || '—'}</p>
                    )}
                    <dl className="od-card-meta">
                      <div><dt>Caller</dt><dd>{order.calledBy || '—'}</dd></div>
                      <div><dt>Hub</dt><dd>{hubs.length ? hubs.join(', ') : '—'}</dd></div>
                      <div><dt>Placed</dt><dd>{order.createdBy} · {relative(order.createdAt)}</dd></div>
                    </dl>
                    <footer onClick={e => e.stopPropagation()}>
                      <RowActions order={order} actions={actions} onAction={type => openModal(type, order)} onView={() => openDetail(order)} />
                    </footer>
                  </article>
                );
              })}
              {loadMoreButton}
            </div>
          )}
        </ResponsiveView>
        </>}
      </section>

      {confirmCancel && (
        <Dialog className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="crm-panel bg-white rounded-lg p-6 max-w-sm w-full shadow-lg border border-stroke">
            <h3 className="text-base font-bold text-charcoal mb-1.5">Cancel order?</h3>
            <p className="text-xs sm:text-sm text-charcoal-muted mb-1">Firm: <strong className="text-charcoal">{confirmCancel.salesEntry?.firmName}</strong></p>
            <p className="text-xs text-charcoal-muted mb-5">The order will be marked as cancelled and remain visible in records.</p>
            <div className="flex gap-2.5">
              <button onClick={() => setConfirmCancel(null)} disabled={isCancelling} className="flex-1 py-2 bg-gray-100 text-charcoal rounded-lg hover:bg-gray-200 text-xs sm:text-sm font-semibold transition-colors">Go back</button>
              <ActionButton onClick={() => handleCancel(confirmCancel)} disabled={isCancelling} className="flex-1 py-2 bg-brand text-white rounded-lg hover:bg-brand-hover disabled:opacity-50 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors">
                {isCancelling ? 'Cancelling…' : 'Yes, cancel'}
              </ActionButton>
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
          totalCount={scopeTotal}
          filteredCount={total}
          title="Export Orders to Excel"
        />
      )}
      {showDetailModal && selectedOrder && <OrderDetailModal order={selectedOrder} onClose={() => setShowDetailModal(false)} />}
      {showHoldModal && selectedOrder && <OrderHoldModal order={selectedOrder} onClose={closeAll} />}
      {showBillModal && selectedOrder && <OrderBillModal order={selectedOrder} onClose={closeAll} />}
      {showCompleteModal && selectedOrder && <OrderCompleteModal order={selectedOrder} onClose={closeAll} />}
      {showRevertModal && selectedOrder && <OrderRevertModal order={selectedOrder} onClose={closeAll} />}
      {showEditModal && selectedOrder && <OrderEditModal order={selectedOrder} onClose={closeAll} />}
    </div>
  );
};

function SortButton({ id, state, onSort, children }) {
  return (
    <button type="button" className={`od-sort ${state ? 'is-sorted' : ''}`} onClick={() => onSort(id)}
      aria-label={`Sort by ${children}${state ? ` (${state === 'asc' ? 'ascending' : 'descending'})` : ''}`}>
      {children}<span aria-hidden="true">{state === 'asc' ? '↑' : state === 'desc' ? '↓' : '↕'}</span>
    </button>
  );
}

const StatusPill = ({ status }) => (
  <span className={`od-pill od-pill--${String(status || '').toLowerCase()}`}>{STATUS_LABEL[status] || String(status || '').replace('_', ' ')}</span>
);

/** One primary button plus a ⋯ menu. The menu renders in a portal so the table's scroll box never clips it. */
function RowActions({ order, actions, onAction, onView }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const { primary, more } = actions;

  const toggle = () => {
    if (open) { setOpen(false); return; }
    const rect = buttonRef.current.getBoundingClientRect();
    const height = 44 + (more.length + 1) * 38;
    const up = rect.bottom + height + 8 > window.innerHeight;
    setPlace({ right: Math.max(8, window.innerWidth - rect.right), top: up ? undefined : rect.bottom + 6, bottom: up ? window.innerHeight - rect.top + 6 : undefined });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && (menuRef.current?.contains(event.target) || buttonRef.current?.contains(event.target))) return;
      setOpen(false);
      if (event.type === 'keydown') buttonRef.current?.focus();
    };
    const dismiss = () => setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    requestAnimationFrame(() => menuRef.current?.querySelector('button')?.focus());
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [open]);

  const run = (type) => { setOpen(false); if (type === 'view') onView(); else onAction(type); };

  return (
    <div className="od-actions">
      {primary ? (
        <button type="button" className={`od-primary od-primary--${primary.type}`} onClick={() => onAction(primary.type)}>
          <SalesIcon name={primary.icon} size={14} />{primary.label}
        </button>
      ) : (
        <button type="button" className="od-primary od-primary--view" onClick={onView}>View</button>
      )}
      {more.length > 0 && (
        <button type="button" ref={buttonRef} className={`od-more ${open ? 'is-open' : ''}`} aria-haspopup="menu" aria-expanded={open}
          aria-label={`More actions for order ${order.id}`} onClick={toggle}>
          <SalesIcon name="more" size={18} />
        </button>
      )}
      {open && place && createPortal(
        <div ref={menuRef} className="od-menu" role="menu" style={{ right: place.right, top: place.top, bottom: place.bottom }}>
          {primary && <button type="button" role="menuitem" onClick={() => run('view')}><SalesIcon name="eye" size={15} />View details</button>}
          {more.map(item => (
            <button key={item.type} type="button" role="menuitem" className={item.danger ? 'is-danger' : ''} onClick={() => run(item.type)}>
              <SalesIcon name={item.icon} size={15} />{item.label}
            </button>
          ))}
        </div>,
        document.body
      )}
    </div>
  );
}

export default OrdersPage;
