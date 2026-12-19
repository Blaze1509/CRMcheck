import { QueryToolbar, FilterDetails } from '../components/RecordWorkspace';
import { PageHeader } from '../components/WorkspaceUI';
import Dialog, { DialogHeader } from '../components/Dialog';
import ResponsiveView from '../components/ResponsiveView';
import React, { useState, useEffect, useRef } from 'react';
import ListRefreshStatus from '../components/ListRefreshStatus';
import WorkshopPipeline from '../components/WorkshopPipeline';
import WorkshopInsights from '../components/WorkshopInsights';
import useCarryInServiceStore from '../store/carryInServiceStore';
import useServiceCategoryStore from '../store/serviceCategoryStore';
import useAuthStore from '../store/authStore';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import useClickOutside from '../hooks/useClickOutside';
import ExportModal from '../components/ExportModal';
import BulkDeleteModal from '../components/BulkDeleteModal';
import ShareServiceModal from '../components/ShareServiceModal';
import { exportCarryInServicesToExcel, exportDeletedServicesToExcel } from '../utils/excelExport';
import { animatePageHeader, animateTableRows } from '../utils/animations';
import { morphView } from '../utils/effects';
import { useScrollReveal } from '../hooks/useMotion';
import toast from 'react-hot-toast';
import { createLatestRequest } from '../utils/latestRequest';
import { serviceMatchesPage, dateRangeInstants } from '../utils/serviceFilters';

const CarryInService = () => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showShareServiceModal, setShowShareServiceModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedServices, setSelectedServices] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [queueView, setQueueView] = useState('list');
  const queueRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL_CATEGORIES');
  const [statusFilter, setStatusFilter] = useState('ALL_STATUS');
  const [userFilterType, setUserFilterType] = useState('ALL_USERS');
  const [selectedUser, setSelectedUser] = useState('ALL');
  const [dateFilter, setDateFilter] = useState({ type: '', start: '', end: '' });
  const [appliedDateFilter, setAppliedDateFilter] = useState({ type: '', start: '', end: '' });
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
    category: '',
    serviceDescription: ''
  });
  const [customerFound, setCustomerFound] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(null);
  const [completeAction, setCompleteAction] = useState('complete');
  const [showDeliverConfirm, setShowDeliverConfirm] = useState(null);
  const [showEditModal, setShowEditModal] = useState(null);
  const [completeRemark, setCompleteRemark] = useState('');
  const [checkRemark, setCheckRemark] = useState('');
  const [deliverRemark, setDeliverRemark] = useState('');
  const [editFormData, setEditFormData] = useState({});
  const [selectedService, setSelectedService] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isDelivering, setIsDelivering] = useState(false);
  const [isWarranty, setIsWarranty] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [warrantyRemark, setWarrantyRemark] = useState('');
  const [repairingRemark, setRepairingRemark] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const { services, total, counts: serverCounts, users: serverUsers, deliveredIds, loading, loadingMore, failed: listFailed, fetchServicePage, refreshServices, fetchAllServices, addService, updateService, completeService, deliverService, checkService, warrantyService, repairingService, findCustomerByPhone, bulkDeleteServices } = useCarryInServiceStore();
  const { serviceCategories, fetchServiceCategories } = useServiceCategoryStore();
  const { user, token } = useAuthStore();

  const headerRef = useRef(null);
  const pageRef = useRef(null);
  useScrollReveal(pageRef, '.crm-record-workspace, .cf-section-head, .cf-grid-2');
  const statsRef = useRef(null);
  const tbodyRef = useRef(null);

  useEffect(() => {
    animatePageHeader(headerRef.current);
  }, []);

  // A05: live events refresh this list only while the page is mounted.
  useEffect(() => useCarryInServiceStore.getState().attachView(), []);
  useRealtimeRefresh(() => Promise.all([refreshServices(), fetchServiceCategories()]));

  const modalRef = useClickOutside(() => {
    if (showAddForm) {
      setShowAddForm(false);
    }
  });
  const completeConfirmRef = useClickOutside(() => {
    if (!isCompleting && !isChecking && !isWarranty && !isRepairing) {
      setShowCompleteConfirm(null);
      setCompleteRemark('');
      setCheckRemark('');
      setWarrantyRemark('');
      setRepairingRemark('');
      setCompleteAction('complete');
    }
  });
  const deliverConfirmRef = useClickOutside(() => {
    if (!isDelivering) {
      setShowDeliverConfirm(null);
      setDeliverRemark('');
    }
  });
  const editModalRef = useClickOutside(() => {
    if (!isUpdating) {
      setShowEditModal(null);
      setEditFormData({});
    }
  });
  const detailModalRef = useClickOutside(() => setSelectedService(null));

  // A01: one bounded page per filter/sort change (search debounced); categories load separately.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const range = dateRangeInstants(appliedDateFilter);
  const pageQuery = {
    q: debouncedSearch, status: statusFilter !== 'ALL_STATUS' ? statusFilter : '', category: categoryFilter !== 'ALL_CATEGORIES' ? categoryFilter : '',
    ...(userFilterType !== 'ALL_USERS' && selectedUser !== 'ALL' ? { userType: userFilterType, user: selectedUser } : {}),
    ...(range ? { dateField: appliedDateFilter.type, from: range.from.toISOString(), to: range.to.toISOString() } : {}),
    ...(sortConfig.key && sortConfig.direction ? { sort: sortConfig.key, dir: sortConfig.direction } : {}),
  };
  useEffect(() => {
    fetchServicePage(pageQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pageQuery is derived from exactly these inputs
  }, [debouncedSearch, statusFilter, categoryFilter, userFilterType, selectedUser, appliedDateFilter.type, appliedDateFilter.start, appliedDateFilter.end, sortConfig.key, sortConfig.direction]);

  useEffect(() => {
    if (serviceCategories.length === 0) fetchServiceCategories();
  }, [serviceCategories.length, fetchServiceCategories]);

  const applyDateFilter = () => {
    setAppliedDateFilter(dateFilter);
  };

  const clearDateFilter = () => {
    setDateFilter({ type: '', start: '', end: '' });
    setAppliedDateFilter({ type: '', start: '', end: '' });
  };

  const [phoneLookup] = useState(createLatestRequest);
  useEffect(() => () => phoneLookup.cancel(), [phoneLookup]);

  const handlePhoneChange = async (phone) => {
    setFormData(prev => ({ ...prev, phone }));

    if (phone.length >= 10) {
      const lookup = phoneLookup.begin();
      const existingCustomer = await findCustomerByPhone(phone, { signal: lookup.signal });
      // Only the lookup for the phone currently typed may fill the customer fields.
      if (!lookup.isLatest()) return;
      if (existingCustomer) {
        setFormData(prev => ({
          ...prev,
          customerName: existingCustomer.name || prev.customerName,
          email: existingCustomer.email || '',
          address: existingCustomer.address || ''
        }));
        setCustomerFound(true);
      } else {
        setCustomerFound(false);
      }
    } else {
      phoneLookup.cancel();
      setCustomerFound(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      await addService(formData);
      setFormData({ customerName: '', phone: '', email: '', address: '', category: '', serviceDescription: '' });
      setShowAddForm(false);
      setCustomerFound(false);
    } catch (error) {
      console.error('Error adding service:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteService = async (serviceId) => {
    if (isCompleting) return;
    setIsCompleting(true);
    try {
      await completeService(serviceId, completeRemark);
      setShowCompleteConfirm(null);
      setCompleteRemark('');
      setCompleteAction('complete');
      setIsCompleting(false);
    } catch (error) {
      console.error('Error completing service:', error);
      setIsCompleting(false);
    }
  };

  const handleCheckService = async (serviceId) => {
    if (isChecking || !checkRemark.trim()) return;
    setIsChecking(true);
    try {
      await checkService(serviceId, checkRemark);
      setShowCompleteConfirm(null);
      setCheckRemark('');
      setCompleteAction('complete');
      setIsChecking(false);
    } catch (error) {
      console.error('Error checking service:', error);
      setIsChecking(false);
    }
  };

  const handleWarrantyService = async (serviceId) => {
    if (isWarranty || !warrantyRemark.trim()) return;
    setIsWarranty(true);
    try {
      await warrantyService(serviceId, warrantyRemark);
      setShowCompleteConfirm(null);
      setWarrantyRemark('');
      setCompleteAction('complete');
      setIsWarranty(false);
    } catch (error) {
      console.error('Error marking warranty:', error);
      setIsWarranty(false);
    }
  };

  const handleRepairingService = async (serviceId) => {
    if (isRepairing || !repairingRemark.trim()) return;
    setIsRepairing(true);
    try {
      await repairingService(serviceId, repairingRemark);
      setShowCompleteConfirm(null);
      setRepairingRemark('');
      setCompleteAction('complete');
      setIsRepairing(false);
    } catch (error) {
      console.error('Error marking repairing:', error);
      setIsRepairing(false);
    }
  };

  const handleDeliverService = async (serviceId) => {
    if (isDelivering) return;
    setIsDelivering(true);

    try {
      await deliverService(serviceId, deliverRemark);
      setShowDeliverConfirm(null);
      setDeliverRemark('');
      setIsDelivering(false);
    } catch (error) {
      console.error('Error delivering service:', error);
      setIsDelivering(false);
    }
  };

  const openEditModal = (service) => {
    setEditFormData({
      customerName: service.customerName || '',
      phone: service.phone || '',
      email: service.email || '',
      address: service.address || '',
      category: service.category || '',
      serviceDescription: service.serviceDescription || ''
    });
    setShowEditModal(service.id);
  };

  const handleEditSave = async (serviceId) => {
    if (isUpdating) return;
    setIsUpdating(true);

    try {
      await updateService(serviceId, editFormData);
      setShowEditModal(null);
      setEditFormData({});
    } catch (error) {
      console.error('Error updating service:', error);
    } finally {
      setIsUpdating(false);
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

  const getSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) return '↕';
    if (sortConfig.direction === 'asc') return '↑';
    if (sortConfig.direction === 'desc') return '↓';
    return '↕';
  };

  // Rows arrive filtered and sorted by the server (one or more loaded pages).
  const filteredServices = services;
  const loadMoreButton = services.length < total && (
    <div className="flex flex-col items-center gap-1 py-4">
      <button type="button" onClick={() => fetchServicePage(pageQuery, { append: true })} disabled={loadingMore}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg border border-stroke bg-white text-charcoal hover:bg-canvas-alt disabled:opacity-60">
        {loadingMore ? 'Loading…' : 'Load more'}
      </button>
      <p className="text-[11px] text-charcoal-muted">Showing {services.length} of {total}</p>
    </div>
  );

  useEffect(() => {
    if (tbodyRef.current && filteredServices.length > 0) {
      animateTableRows(tbodyRef.current);
    }
  }, [filteredServices.length, filter, statusFilter, categoryFilter, queueView]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'COMPLETED_NOT_COLLECTED': return 'bg-blue-100 text-blue-800';
      case 'COMPLETED_AND_COLLECTED': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'PENDING': return 'Pending';
      case 'COMPLETED_NOT_COLLECTED': return 'Completed (Not Collected)';
      case 'COMPLETED_AND_COLLECTED': return 'Completed & Collected';
      default: return status;
    }
  };

  const getRowColor = (service) => {
    if (service.warrantyRemark) return 'bg-blue-200 hover:bg-blue-200';
    if (service.repairingRemark) return 'bg-green-200 hover:bg-green-200';
    return '';
  };

  // Counters over all services and the user dropdown come from the server with each page.
  const counts = serverCounts;
  const uniqueUsers = serverUsers;

  // "Select all" covers every delivered service in the filtered set, including rows not loaded yet (as before).
  const deliveredServices = deliveredIds.map(id => ({ id }));
  const isAllSelected = deliveredServices.length > 0 && selectedServices.length === deliveredServices.length;

  const handleSelectAll = () => {
    if (isAllSelected) {
      setSelectedServices([]);
    } else {
      setSelectedServices(deliveredServices.map(s => s.id));
    }
  };

  const handleSelectService = (serviceId) => {
    setSelectedServices(prev =>
      prev.includes(serviceId) ? prev.filter(id => id !== serviceId) : [...prev, serviceId]
    );
  };

  const handleBulkDelete = async (secretPassword) => {
    try {
      const response = await bulkDeleteServices(selectedServices, secretPassword);
      if (response.servicesData) {
        await exportDeletedServicesToExcel(response.servicesData);
      }
      setSelectedServices([]);
      setShowBulkDeleteModal(false);
    } catch (error) {
      // Error handled in store
    }
  };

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
        const allServices = await fetchAllServices();
        const dataToExport = exportType === 'filtered'
          ? allServices.filter(service => serviceMatchesPage(service, { searchQuery, statusFilter, categoryFilter, userFilterType, selectedUser, appliedDateFilter }))
          : allServices;

        if (dataToExport.length === 0) {
          toast.error('No data to export');
          return;
        }

        await exportCarryInServicesToExcel(dataToExport);
        toast.success(`Successfully exported ${dataToExport.length} services to Excel`);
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
    <div ref={pageRef} className="crm-page space-y-6">
      {/* Top Header & Action Controls */}
      <PageHeader ref={headerRef} className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Workshop &bull; Hardware service desk</span>
          <h1>Carry-in <em>service</em></h1>
          <p>Manage repairs, track progress and prepare devices for customer collection.</p>
        </div>
        <div className="cf-header-actions">
          {user?.role === 'HOST' && (
            <button type="button" onClick={() => setShowExportModal(true)} disabled={isExporting} className="cf-btn cf-btn--ghost">
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" /></svg>
              {isExporting ? 'Exporting…' : 'Export Excel'}
            </button>
          )}
          <button type="button" onClick={() => setShowShareServiceModal(true)} className="cf-btn cf-btn--dark">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13" /></svg>
            Share intake
          </button>
          <button type="button" onClick={() => setShowAddForm(true)} className="cf-btn cf-btn--primary">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
            New ticket
          </button>
        </div>
      </PageHeader>

      {/* Workshop insights: activity, repair status, pickup waiting time and follow-up */}
      <div ref={statsRef}>
        <WorkshopInsights counts={counts} activeStatus={statusFilter} onFilterStatus={setStatusFilter}
          onReviewPickups={() => { setStatusFilter('COMPLETED_NOT_COLLECTED'); queueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />
      </div>

      {/* Filter & Search Toolbar Card */}
      <section className="crm-record-workspace cf-queue" ref={queueRef}>
<QueryToolbar actions={<> <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="cf-view-toggle" role="group" aria-label="Queue view">
            <button type="button" aria-pressed={queueView === 'list'} onClick={() => queueView !== 'list' && morphView(queueRef.current, () => setQueueView('list'))}>☷ List</button>
            <button type="button" aria-pressed={queueView === 'pipeline'} onClick={() => queueView !== 'pipeline' && morphView(queueRef.current, () => setQueueView('pipeline'))}>▥ Pipeline</button>
          </div>
          {user?.role === 'HOST' && selectedServices.length > 0 && (
            <button
              onClick={() => setShowBulkDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 shadow-xs transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete ({selectedServices.length})
            </button>
          )}
        </div> </>} title="Workshop queue" total={total} loaded={services.length} tabs={
          <div className="cf-status-tabs" role="group" aria-label="Filter by status">
            {[['ALL_STATUS', 'All tickets', counts.ALL], ['PENDING', 'In repair', counts.PENDING], ['COMPLETED_NOT_COLLECTED', 'Ready for pickup', counts.COMPLETED_NOT_COLLECTED], ['COMPLETED_AND_COLLECTED', 'Delivered', counts.COMPLETED_AND_COLLECTED]].map(([value, label, count]) => (
              <button key={value} type="button" aria-pressed={statusFilter === value} onClick={() => setStatusFilter(value)}>{label}<b>{count ?? 0}</b></button>
            ))}
          </div>
        }>
<div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input aria-label="Search customer, phone, category, description..."
              type="text"
              placeholder="Search customer, phone, category, description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand bg-white text-gray-800 placeholder-gray-400"
            />
            {searchQuery && (
              <button aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 text-base"
              >
                &times;
              </button>
            )}
          </div>

          <select aria-label="All Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand bg-white text-gray-800 min-w-[130px]"
          >
            <option value="ALL_STATUS">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="COMPLETED_NOT_COLLECTED">Ready for Pickup</option>
            <option value="COMPLETED_AND_COLLECTED">Delivered</option>
          </select>

          <select aria-label="All Categories"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand bg-white text-gray-800 min-w-[140px]"
          >
            <option value="ALL_CATEGORIES">All Categories</option>
            {serviceCategories.map(cat => (
              <option key={cat.id} value={cat.name}>{cat.name}</option>
            ))}
          </select>

          <select aria-label="All Users"
            value={userFilterType}
            onChange={(e) => {
              setUserFilterType(e.target.value);
              setSelectedUser('ALL');
            }}
            className="px-3 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand bg-white text-gray-800 min-w-[130px]"
          >
            <option value="ALL_USERS">All Users</option>
            <option value="CREATED_BY">Created By</option>
            <option value="COMPLETED_BY">Completed By</option>
            <option value="DELIVERED_BY">Delivered By</option>
          </select>

          {userFilterType !== 'ALL_USERS' && (
            <select aria-label="All"
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="px-3 py-2 border border-stroke rounded-lg text-xs sm:text-sm focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand bg-white text-gray-800 min-w-[130px]"
            >
              <option value="ALL">All</option>
              {uniqueUsers.map((user, index) => (
                <option key={index} value={user}>{user}</option>
              ))}
            </select>
          )}

          {(searchQuery || categoryFilter !== 'ALL_CATEGORIES' || statusFilter !== 'ALL_STATUS' || appliedDateFilter.type || userFilterType !== 'ALL_USERS') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('ALL_CATEGORIES');
                setStatusFilter('ALL_STATUS');
                setUserFilterType('ALL_USERS');
                setSelectedUser('ALL');
                clearDateFilter();
              }}
              className="px-3.5 py-2 bg-canvas hover:bg-gray-200 text-charcoal border border-stroke rounded-lg text-xs sm:text-sm font-semibold transition-colors"
            >
              Reset
            </button>
          )}
        </div>
<FilterDetails active={Boolean(appliedDateFilter.type)} label="Date range"><div className="flex flex-wrap items-center gap-2.5">
            <select aria-label="Select Date Field"
              value={dateFilter.type}
              onChange={(e) => setDateFilter(prev => ({ ...prev, type: e.target.value }))}
              className="px-3 py-1.5 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-1 focus:ring-brand focus:border-brand bg-white text-gray-800"
            >
              <option value="">Select Date Field</option>
              <option value="createdAt">Created Date</option>
              <option value="completedAt">Completed Date</option>
              <option value="deliveredAt">Delivered Date</option>
            </select>

            <input aria-label="Start date"
              type="date"
              value={dateFilter.start}
              onChange={(e) => setDateFilter(prev => ({ ...prev, start: e.target.value }))}
              className="px-3 py-1.5 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-1 focus:ring-brand focus:border-brand bg-white text-gray-800 disabled:bg-gray-50"
              disabled={!dateFilter.type}
            />

            <span className="text-xs text-gray-400">to</span>

            <input aria-label="End date"
              type="date"
              value={dateFilter.end}
              onChange={(e) => setDateFilter(prev => ({ ...prev, end: e.target.value }))}
              className="px-3 py-1.5 border border-stroke rounded-lg text-xs sm:text-sm focus:ring-1 focus:ring-brand focus:border-brand bg-white text-gray-800 disabled:bg-gray-50"
              disabled={!dateFilter.type}
            />

            <button
              onClick={applyDateFilter}
              disabled={!dateFilter.type || !dateFilter.start || !dateFilter.end}
              className="px-4 py-1.5 bg-brand hover:bg-brand-hover text-white rounded-lg text-xs sm:text-sm font-semibold transition-all shadow-xs disabled:cursor-not-allowed"
            >
              Apply
            </button>

            {appliedDateFilter.type && (
              <button
                onClick={clearDateFilter}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-charcoal rounded-lg text-xs sm:text-sm font-semibold transition-colors"
              >
                Clear
              </button>
            )}
          </div></FilterDetails>
</QueryToolbar>

      {/* Services - Responsive Layout */}
      <div className="crm-panel bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-stroke bg-canvas">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-charcoal flex items-center gap-2">
              <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Service Records
            </h2>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-blue-200"></span> Warranty</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-sm bg-green-200"></span> Repairing</span>
            </div>
          </div>
        </div>

        <ListRefreshStatus refreshing={loading && filteredServices.length > 0} failed={listFailed} onRetry={() => fetchServicePage(pageQuery)} />
        {loading && filteredServices.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-500">Loading services...</div>
        ) : filteredServices.length === 0 ? (
          <div className="px-6 py-12 text-center text-gray-500">
            <div className="w-12 h-12 rounded-lg bg-brand-light text-brand flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <p className="text-base font-bold text-charcoal">No service tickets found</p>
            <p className="text-xs text-gray-400 mt-1">Try adjusting your search query or filters</p>
          </div>
        ) : queueView === 'pipeline' ? (
          <>
            <WorkshopPipeline services={filteredServices} canEdit={['HOST', 'ADMIN'].includes(user?.role)} canSelect={user?.role === 'HOST'}
              selectedIds={selectedServices} onSelect={handleSelectService} onView={setSelectedService} onEdit={openEditModal}
              onComplete={(id) => { setCompleteAction('complete'); setShowCompleteConfirm(id); }} onDeliver={(id) => setShowDeliverConfirm(id)} />
            {loadMoreButton}
          </>
        ) : (
          <>
            {/* Mobile/Tablet Card View */}
            <ResponsiveView breakpoint={1024}><div className="lg:hidden">
              {user?.role === 'HOST' && deliveredServices.length > 0 && (
                <div className="crm-panel mb-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                      className="w-5 h-5 text-red-600 rounded focus:ring-red-500"
                    />
                    <span className="font-medium text-gray-700">Select All Delivered ({deliveredServices.length})</span>
                  </label>
                  {selectedServices.length > 0 && (
                    <span className="text-sm text-gray-600">
                      {selectedServices.length} selected
                    </span>
                  )}
                </div>
              )}
              <div className="divide-y divide-gray-200">
                {filteredServices.map((service, index) => (
                  <div key={service.id} className={`p-4 transition-colors ${getRowColor(service) || 'hover:bg-gray-50'}`}>
                    {user?.role === 'HOST' && service.status === 'COMPLETED_AND_COLLECTED' && (
                      <div className="flex justify-end mb-2">
                        <input aria-label="Select record"
                          type="checkbox"
                          checked={selectedServices.includes(service.id)}
                          onChange={() => handleSelectService(service.id)}
                          className="w-5 h-5 text-red-600 rounded focus:ring-red-500 cursor-pointer"
                        />
                      </div>
                    )}
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-gray-500">#{index + 1}</span>
                          <span className={`px-2 py-0.5 text-xs font-semibold rounded-md border ${getStatusColor(service.status)}`}>
                            {getStatusLabel(service.status)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 rounded-md bg-brand-light text-brand flex items-center justify-center text-xs">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{service.customerName}</div>
                            <div className="flex items-center gap-1 text-xs text-gray-600 font-mono">
                              {service.phone}
                            </div>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => setSelectedService(service)}
                        className="text-xs font-bold text-brand hover:underline"
                      >
                        View Details
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      <div>
                        <div className="text-xs font-medium text-gray-500 mb-1">Category</div>
                        <div className="text-sm text-gray-900">{service.category}</div>
                      </div>
                      {service.email && (
                        <div>
                          <div className="text-xs font-medium text-gray-500 mb-1">Email</div>
                          <div className="text-sm text-gray-600 break-all">{service.email}</div>
                        </div>
                      )}
                    </div>

                    {service.serviceDescription && (
                      <div className="mb-3">
                        <div className="text-xs font-medium text-gray-500 mb-1">Description</div>
                        <div className="text-sm text-gray-600 line-clamp-2">{service.serviceDescription}</div>
                      </div>
                    )}

                    <div className="mb-3">
                      <div className="text-xs font-medium text-gray-500 mb-1">Timeline</div>
                      <div className="text-xs text-gray-600 space-y-1">
                        <div>Created: {service.createdBy || 'N/A'} on {new Date(service.createdAt).toLocaleString()}</div>
                        {service.completedBy && <div>Completed: {service.completedBy} {service.completedAt && `on ${new Date(service.completedAt).toLocaleString()}`}</div>}
                        {service.deliveredBy && <div>Delivered: {service.deliveredBy} {service.deliveredAt && `on ${new Date(service.deliveredAt).toLocaleString()}`}</div>}
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      {(['HOST', 'ADMIN'].includes(user?.role)) && service.status === 'PENDING' && (
                        <button
                          onClick={() => openEditModal(service)}
                          className="bg-gray-100 hover:bg-gray-200 text-charcoal border border-gray-200 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex-1 sm:flex-none"
                        >
                          Edit
                        </button>
                      )}
                      {service.status === 'PENDING' && (
                        <>
                          {service.checkRemark && (
                            <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-800 self-center">
                              Checks: {service.checkRemark.split('\n').length}
                            </span>
                          )}
                          <button
                            onClick={() => { setCompleteAction('complete'); setShowCompleteConfirm(service.id); }}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex-1 sm:flex-none"
                          >
                            Complete
                          </button>
                        </>
                      )}
                      {service.status === 'COMPLETED_NOT_COLLECTED' && (
                        <button
                          onClick={() => setShowDeliverConfirm(service.id)}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex-1 sm:flex-none"
                        >
                          Deliver
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div></ResponsiveView>

            {/* Desktop Table View */}
            <ResponsiveView desktop breakpoint={1024}><div className="hidden lg:block overflow-x-auto">
              {user?.role === 'HOST' && deliveredServices.length > 0 && (
                <div className="crm-panel mb-4 bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                      className="w-5 h-5 text-red-600 rounded focus:ring-red-500"
                    />
                    <span className="font-medium text-gray-700">Select All Delivered ({deliveredServices.length})</span>
                  </label>
                  {selectedServices.length > 0 && (
                    <span className="text-sm text-gray-600">
                      {selectedServices.length} selected
                    </span>
                  )}
                </div>
              )}
              <table className="crm-table crm-table--grouped min-w-full divide-y divide-stroke">
                <thead><tr><th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold w-16 text-gray-600 border-b border-stroke hover:bg-gray-100">
                      #
                    </th>{user?.role === 'HOST' && (
                      <th scope="col" className="px-1 py-2.5 text-center text-xs font-semibold w-12 text-gray-600 border-b border-stroke hover:bg-gray-100">
                        ✓
                      </th>
                    )}<th scope="col" aria-sort={["customer","phone"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Customer & contact</span><div><button type="button" className="crm-column-sort" aria-label="Sort by customer" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('customer')}>Customer {getSortIcon('customer')}</button><button type="button" className="crm-column-sort" aria-label="Sort by phone" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('phone')}>Phone {getSortIcon('phone')}</button></div></div></th><th scope="col" aria-sort={["category","description"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Repair details</span><div><button type="button" className="crm-column-sort" aria-label="Sort by category" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('category')}>Category {getSortIcon('category')}</button><button type="button" className="crm-column-sort" aria-label="Sort by description" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('description')}>Description {getSortIcon('description')}</button></div></div></th><th scope="col" aria-sort={["status"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Status</span><div><button type="button" className="crm-column-sort" aria-label="Sort by status" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('status')}>Status {getSortIcon('status')}</button></div></div></th><th scope="col" aria-sort={["users","date"].includes(sortConfig.key) && sortConfig.direction ? (sortConfig.direction === 'asc' ? 'ascending' : 'descending') : 'none'}><div className="crm-column-heading"><span>Ownership & schedule</span><div><button type="button" className="crm-column-sort" aria-label="Sort by users" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('users')}>Users {getSortIcon('users')}</button><button type="button" className="crm-column-sort" aria-label="Sort by date & time" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} onClick={() => handleSort('date')}>Date & Time {getSortIcon('date')}</button></div></div></th><th scope="col" className="px-3 py-2.5 text-left text-xs font-semibold w-32 text-gray-600 border-b border-stroke hover:bg-gray-100">
                      Actions
                    </th></tr></thead>
                <tbody ref={tbodyRef} className="bg-white divide-y divide-gray-200">
                  {filteredServices.map((service, index) => (
                    <tr key={service.id} onClick={() => setSelectedService(service)} className={`cursor-pointer transition-colors ${getRowColor(service) || 'hover:bg-gray-50'}`}><td className="px-2 py-2.5 whitespace-nowrap text-sm text-gray-500 w-16">
                        {index + 1}
                      </td>{user?.role === 'HOST' && (
                        <td className="px-1 py-2.5 border-gray-200 text-center w-12" onClick={(e) => e.stopPropagation()}>
                          {service.status === 'COMPLETED_AND_COLLECTED' ? (
                            <input aria-label="Select record"
                              type="checkbox"
                              checked={selectedServices.includes(service.id)}
                              onChange={() => handleSelectService(service.id)}
                              className="w-4 h-4 text-red-600 rounded focus:ring-red-500 cursor-pointer"
                            />
                          ) : (
                            <div className="w-4 h-4"></div>
                          )}
                        </td>
                      )}<td className="crm-grouped-cell"><div className="crm-cell-section" >
                        <div className="flex items-center gap-2">

                          <div className="min-w-0">
                            <div className="text-sm font-medium text-gray-900 truncate">{service.customerName}</div>
                            {service.email && <div className="text-xs text-gray-500 truncate">{service.email}</div>}
                          </div>
                        </div>
                      </div><div className="crm-cell-section" >
                        <div className="flex items-center gap-1">

                          <span className="truncate">{service.phone}</span>
                        </div>
                      </div></td><td className="crm-grouped-cell"><div className="crm-cell-section" >
                        <div className="truncate" title={service.category}>{service.category}</div>
                      </div><div className="crm-cell-section" >
                        <div className="text-xs text-gray-900 bg-yellow-50 p-1 rounded leading-tight" style={{maxHeight: '60px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical'}} title={service.serviceDescription}>
                          {service.serviceDescription || '-'}
                        </div>
                      </div></td><td className="crm-grouped-cell"><div className="crm-cell-section" >
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded-md border ${getStatusColor(service.status)}`}>
                          {service.status === 'PENDING' ? 'Pending' :
                           service.status === 'COMPLETED_NOT_COLLECTED' ? 'Completed' :
                           'Delivered'}
                        </span>
                      </div></td><td className="crm-grouped-cell"><div className="crm-cell-section" >
                        <div className="space-y-1">
                          <div className="truncate" title={`Created: ${service.createdBy || 'N/A'}`}>C: {service.createdBy || 'N/A'}</div>
                          {service.checkedBy && <div className="truncate text-purple-600" title={`Checked: ${service.checkedBy}`}>✓: {service.checkedBy}</div>}
                          {service.completedBy && <div className="truncate" title={`Completed: ${service.completedBy}`}>✓: {service.completedBy}</div>}
                          {service.deliveredBy && <div className="truncate" title={`Delivered: ${service.deliveredBy}`}>D: {service.deliveredBy}</div>}
                        </div>
                      </div><div className="crm-cell-section" >
                        <div className="bg-canvas p-1.5 rounded-md border border-stroke space-y-0.5">
                          <div className="text-xs font-semibold text-gray-900">{new Date(service.createdAt).toLocaleDateString()}</div>
                          <div className="text-[11px] text-gray-600 font-mono">{new Date(service.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', hour12: true})}</div>
                        </div>
                      </div></td><td className="px-2 py-2.5 whitespace-nowrap text-sm font-medium w-32" onClick={(e) => e.stopPropagation()}>
                        <div className="flex gap-1 flex-wrap items-center">
                          {(['HOST', 'ADMIN'].includes(user?.role)) && service.status === 'PENDING' && (
                            <button
                              onClick={() => openEditModal(service)}
                              className="bg-gray-100 hover:bg-gray-200 text-charcoal border border-gray-200 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors"
                            >
                              Edit
                            </button>
                          )}
                          {service.status === 'PENDING' && (
                            <>
                              {service.checkRemark && (
                                <span className="px-1.5 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-800">
                                  {service.checkRemark.split('\n').length}✓
                                </span>
                              )}
                              <button
                                onClick={() => { setCompleteAction('complete'); setShowCompleteConfirm(service.id); }}
                                className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors"
                              >
                                Complete
                              </button>
                            </>
                          )}
                          {service.status === 'COMPLETED_NOT_COLLECTED' && (
                            <button
                              onClick={() => setShowDeliverConfirm(service.id)}
                              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors"
                            >
                              Deliver
                            </button>
                          )}
                        </div>
                      </td></tr>
                  ))}
                </tbody>
              </table>
            </div></ResponsiveView>
            {loadMoreButton}
          </>
        )}
      </div>
</section>

      {/* Add Service Modal */}
      {showAddForm && (
        <Dialog onClose={() => setShowAddForm(false)} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div ref={modalRef} className="crm-dialog-surface bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader className="flex justify-between items-center mb-4">
              <h2 className="text-lg sm:text-xl font-bold">Add New Service</h2>
              <button aria-label="Close dialog" onClick={() => setShowAddForm(false)} className="text-gray-500 hover:text-gray-700 text-xl">✕</button>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="crm-dialog-form crm-structured-form space-y-4"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-carryinservice-55106" className="block text-xs sm:text-sm font-medium mb-1">Phone Number *</label>
                <input id="field-carryinservice-55106"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                  required
                />
                {customerFound && <p className="text-green-600 text-xs sm:text-sm">✓ Customer found! Fields auto-filled</p>}
              </div>

              <div>
                <label htmlFor="field-carryinservice-55692" className="block text-xs sm:text-sm font-medium mb-1">Customer Name *</label>
                <input id="field-carryinservice-55692"
                  type="text"
                  value={formData.customerName}
                  onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-56181" className="block text-xs sm:text-sm font-medium mb-1">Email</label>
                <input id="field-carryinservice-56181"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-56633" className="block text-xs sm:text-sm font-medium mb-1">Address *</label>
                <textarea id="field-carryinservice-56633"
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                  rows="2"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-57117" className="block text-xs sm:text-sm font-medium mb-1">Category *</label>
                <select  id="field-carryinservice-57117"
                  value={formData.category}
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                  required
                >
                  <option value="">Select Category</option>
                  {serviceCategories.map(cat => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="field-carryinservice-57822" className="block text-xs sm:text-sm font-medium mb-1">Service Description</label>
                <textarea  id="field-carryinservice-57822"
                  value={formData.serviceDescription}
                  onChange={(e) => setFormData(prev => ({ ...prev, serviceDescription: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 text-sm"
                  rows="3"
                  placeholder="Additional details about the service..."
                />
              </div>

              </div><div className="crm-dialog-form-footer"><div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-stroke">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-bold uppercase tracking-wider transition-all shadow-xs disabled:shadow-none ${
                    isSubmitting
                      ? 'bg-gray-400 text-white cursor-not-allowed'
                      : 'bg-brand text-white hover:bg-brand-dark'
                  }`}
                >
                  {isSubmitting ? 'Adding...' : 'Add Service'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  disabled={isSubmitting}
                  className="flex-1 bg-white border border-stroke text-charcoal py-2.5 px-4 rounded-lg hover:bg-canvas text-xs font-bold transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Edit Service Modal */}
      {showEditModal && (
        <Dialog className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div ref={editModalRef} className="crm-dialog-surface bg-white rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader className="flex justify-between items-center mb-4">
              <h2 className="text-lg sm:text-xl font-bold">Edit Service</h2>
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowEditModal(null);
                  setEditFormData({});
                }}
                className="text-gray-500 hover:text-gray-700 text-xl"
              >
                ✕
              </button>
            </DialogHeader>

            <form onSubmit={(e) => {
              e.preventDefault();
              handleEditSave(showEditModal);
            }} className="crm-dialog-form crm-structured-form space-y-4"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-carryinservice-60443" className="block text-xs sm:text-sm font-medium mb-1">Customer Name *</label>
                <input id="field-carryinservice-60443"
                  type="text"
                  value={editFormData.customerName || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, customerName: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-60957" className="block text-xs sm:text-sm font-medium mb-1">Phone Number *</label>
                <input id="field-carryinservice-60957"
                  type="tel"
                  value={editFormData.phone || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, phone: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 text-sm"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-61447" className="block text-xs sm:text-sm font-medium mb-1">Email</label>
                <input id="field-carryinservice-61447"
                  type="email"
                  value={editFormData.email || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 text-sm"
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-61915" className="block text-xs sm:text-sm font-medium mb-1">Address *</label>
                <textarea id="field-carryinservice-61915"
                  value={editFormData.address || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 text-sm"
                  rows="2"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-carryinservice-62415" className="block text-xs sm:text-sm font-medium mb-1">Category *</label>
                <select  id="field-carryinservice-62415"
                  value={editFormData.category || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 text-sm"
                  required
                >
                  <option value="">Select Category</option>
                  {serviceCategories.map(cat => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="field-carryinservice-63136" className="block text-xs sm:text-sm font-medium mb-1">Service Description</label>
                <textarea  id="field-carryinservice-63136"
                  value={editFormData.serviceDescription || ''}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, serviceDescription: e.target.value }))}
                  className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500 text-sm"
                  rows="3"
                  placeholder="Additional details about the service..."
                />
              </div>

              </div><div className="crm-dialog-form-footer"><div className="flex flex-col sm:flex-row gap-2.5 pt-4 border-t border-stroke">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(null);
                    setEditFormData({});
                  }}
                  disabled={isUpdating}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Complete / Check Service Modal */}
      {showCompleteConfirm && (
        <Dialog className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div ref={completeConfirmRef} className="bg-white rounded-lg p-4 sm:p-6 w-full max-w-md">
            <h2 className="text-lg sm:text-xl font-bold mb-4">Service Action</h2>

            <div className="flex flex-wrap gap-4 mb-4">
              <label className="flex items-center cursor-pointer">
                <input type="radio" name="completeAction" value="complete"
                  checked={completeAction === 'complete'}
                  onChange={(e) => setCompleteAction(e.target.value)} className="mr-2" />
                Complete
              </label>
              <label className="flex items-center cursor-pointer">
                <input type="radio" name="completeAction" value="check"
                  checked={completeAction === 'check'}
                  onChange={(e) => setCompleteAction(e.target.value)} className="mr-2" />
                Check
              </label>
              <label className="flex items-center cursor-pointer">
                <input type="radio" name="completeAction" value="warranty"
                  checked={completeAction === 'warranty'}
                  onChange={(e) => setCompleteAction(e.target.value)} className="mr-2" />
                <span className="text-amber-700 font-medium">Warranty</span>
              </label>
              <label className="flex items-center cursor-pointer">
                <input type="radio" name="completeAction" value="repairing"
                  checked={completeAction === 'repairing'}
                  onChange={(e) => setCompleteAction(e.target.value)} className="mr-2" />
                <span className="text-rose-700 font-medium">Repairing</span>
              </label>
            </div>

            <div className="mb-4">
              <label htmlFor="field-carryinservice-66973" className="block text-sm font-medium mb-1">
                {completeAction === 'complete' ? 'Complete Remark (optional)'
                  : completeAction === 'check' ? 'Check Remark *'
                  : completeAction === 'warranty' ? 'Warranty Remark *'
                  : 'Repairing Remark *'}
              </label>
              <textarea id="field-carryinservice-66973"
                value={
                  completeAction === 'complete' ? completeRemark
                  : completeAction === 'check' ? checkRemark
                  : completeAction === 'warranty' ? warrantyRemark
                  : repairingRemark
                }
                onChange={(e) => {
                  if (completeAction === 'complete') setCompleteRemark(e.target.value);
                  else if (completeAction === 'check') setCheckRemark(e.target.value);
                  else if (completeAction === 'warranty') setWarrantyRemark(e.target.value);
                  else setRepairingRemark(e.target.value);
                }}
                className={`w-full p-2 border rounded focus:ring-2 text-sm ${
                  completeAction === 'warranty' ? 'focus:ring-amber-500 border-amber-200'
                  : completeAction === 'repairing' ? 'focus:ring-rose-500 border-rose-200'
                  : 'focus:ring-blue-500'
                }`}
                rows="3"
                placeholder={
                  completeAction === 'complete' ? 'Add any notes about the completion...'
                  : completeAction === 'check' ? 'Describe what was checked...'
                  : completeAction === 'warranty' ? 'Describe the warranty details...'
                  : 'Describe what needs repairing...'
                }
                required={completeAction !== 'complete'}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-stroke">
              <button
                onClick={() => {
                  setShowCompleteConfirm(null);
                  setCompleteRemark('');
                  setCheckRemark('');
                  setWarrantyRemark('');
                  setRepairingRemark('');
                  setCompleteAction('complete');
                }}
                disabled={isCompleting || isChecking || isWarranty || isRepairing}
                className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (completeAction === 'complete') handleCompleteService(showCompleteConfirm);
                  else if (completeAction === 'check') handleCheckService(showCompleteConfirm);
                  else if (completeAction === 'warranty') handleWarrantyService(showCompleteConfirm);
                  else handleRepairingService(showCompleteConfirm);
                }}
                disabled={
                  completeAction === 'complete' ? isCompleting
                  : completeAction === 'check' ? (isChecking || !checkRemark.trim())
                  : completeAction === 'warranty' ? (isWarranty || !warrantyRemark.trim())
                  : (isRepairing || !repairingRemark.trim())
                }
                className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
              >
                {completeAction === 'complete' ? (isCompleting ? 'Processing...' : 'Yes, Complete')
                  : completeAction === 'check' ? (isChecking ? 'Processing...' : 'Mark as Checked')
                  : completeAction === 'warranty' ? (isWarranty ? 'Processing...' : 'Mark as Warranty')
                  : (isRepairing ? 'Processing...' : 'Mark as Repairing')}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Deliver Service Confirmation Modal */}
      {showDeliverConfirm && (
        <Dialog className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div ref={deliverConfirmRef} className="bg-white rounded-lg p-4 sm:p-6 w-full max-w-md">
            <h2 className="text-lg sm:text-xl font-bold mb-4">Deliver Service</h2>
            <p className="text-gray-600 mb-4">
              Are you sure you want to mark this service as delivered to the customer?
            </p>
            <div className="mb-4">
              <label htmlFor="field-carryinservice-71365" className="block text-sm font-medium mb-1">Deliver Remark (optional)</label>
              <textarea  id="field-carryinservice-71365"
                value={deliverRemark}
                onChange={(e) => setDeliverRemark(e.target.value)}
                className="w-full p-2 border rounded focus:ring-2 focus:ring-green-500 text-sm"
                rows="3"
                placeholder="Add any notes about the delivery..."
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-stroke">
              <button
                onClick={() => setShowDeliverConfirm(null)}
                className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeliverService(showDeliverConfirm)}
                disabled={isDelivering}
                className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
              >
                {isDelivering ? 'Processing...' : 'Yes, Deliver'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Service Detail Modal */}
      {selectedService && (
        <Dialog onClose={() => setSelectedService(null)} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div ref={detailModalRef} className="crm-dialog-surface bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader className="flex justify-between items-center mb-4">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">Service Details</h2>
              <button aria-label="Close dialog"
                onClick={() => setSelectedService(null)}
                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
              >
                ×
              </button>
            </DialogHeader>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name</label>
                  <div className="p-3 bg-gray-50 rounded-lg border text-sm sm:text-base">{selectedService.customerName}</div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                  <div className="p-3 bg-blue-50 rounded-lg border text-sm sm:text-base">{selectedService.phone}</div>
                </div>

                {selectedService.email && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <div className="p-3 bg-green-50 rounded-lg border break-all text-sm sm:text-base">{selectedService.email}</div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <div className="p-3 bg-indigo-50 rounded-lg border text-sm sm:text-base">{selectedService.category}</div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <div className="mt-1">
                    <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-md border ${getStatusColor(selectedService.status)}`}>
                      {getStatusLabel(selectedService.status)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {selectedService.address && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                    <div className="p-3 bg-gray-50 rounded-lg border text-sm sm:text-base">{selectedService.address}</div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Created By</label>
                  <div className="p-3 bg-gray-100 rounded-lg border text-sm sm:text-base">{selectedService.createdBy}</div>
                </div>

                {selectedService.completedBy && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Completed By</label>
                    <div className="p-3 bg-blue-100 rounded-lg border text-sm sm:text-base">{selectedService.completedBy}</div>
                  </div>
                )}

                {selectedService.deliveredBy && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Delivered By</label>
                    <div className="p-3 bg-green-100 rounded-lg border text-sm sm:text-base">{selectedService.deliveredBy}</div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Created At</label>
                  <div className="p-3 bg-gray-100 rounded-lg border text-sm sm:text-base">
                    {new Date(selectedService.createdAt).toLocaleString()}
                  </div>
                </div>

                {selectedService.completedAt && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Completed At</label>
                    <div className="p-3 bg-blue-100 rounded-lg border text-sm sm:text-base">
                      {new Date(selectedService.completedAt).toLocaleString()}
                    </div>
                  </div>
                )}

                {selectedService.deliveredAt && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Delivered At</label>
                    <div className="p-3 bg-green-100 rounded-lg border text-sm sm:text-base">
                      {new Date(selectedService.deliveredAt).toLocaleString()}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {selectedService.serviceDescription && (
              <div className="mt-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">Service Description</label>
                <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200 text-sm sm:text-base">{selectedService.serviceDescription}</div>
              </div>
            )}

            {(selectedService.completeRemark || selectedService.deliverRemark || selectedService.checkRemark || selectedService.warrantyRemark || selectedService.repairingRemark) && (
              <div className="mt-6 space-y-4">
                {selectedService.checkRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Check History</label>
                    <div className="p-3 bg-purple-50 rounded-lg border border-purple-200 max-h-32 overflow-y-auto">
                      {selectedService.checkRemark.split('\n').map((entry, index) => (
                        <div key={index} className="text-sm text-purple-800 mb-1 last:mb-0">{entry}</div>
                      ))}
                    </div>
                  </div>
                )}
                {selectedService.warrantyRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Warranty Remark</label>
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-sm">
                      <p>{selectedService.warrantyRemark}</p>
                      {selectedService.warrantyBy && (
                        <p className="text-xs text-amber-600 mt-1">By {selectedService.warrantyBy}{selectedService.warrantyAt ? ` on ${new Date(selectedService.warrantyAt).toLocaleString()}` : ''}</p>
                      )}
                    </div>
                  </div>
                )}
                {selectedService.repairingRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Repairing Remark</label>
                    <div className="p-3 bg-rose-50 rounded-lg border border-rose-200 text-sm">
                      <p>{selectedService.repairingRemark}</p>
                      {selectedService.repairingBy && (
                        <p className="text-xs text-rose-600 mt-1">By {selectedService.repairingBy}{selectedService.repairingAt ? ` on ${new Date(selectedService.repairingAt).toLocaleString()}` : ''}</p>
                      )}
                    </div>
                  </div>
                )}
                {selectedService.completeRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Complete Remark</label>
                    <div className="p-3 bg-blue-50 rounded-lg border text-sm sm:text-base">{selectedService.completeRemark}</div>
                  </div>
                )}
                {selectedService.deliverRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Deliver Remark</label>
                    <div className="p-3 bg-green-50 rounded-lg border text-sm sm:text-base">{selectedService.deliverRemark}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Dialog>
      )}

      {showShareServiceModal && (
        <ShareServiceModal
          isOpen={showShareServiceModal}
          onClose={() => setShowShareServiceModal(false)}
        />
      )}
      {showExportModal && (
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleExport}
          totalCount={counts.ALL}
          filteredCount={total}
          title="Export Carry-In Services to Excel"
        />
      )}
      {showBulkDeleteModal && (
        <BulkDeleteModal
          isOpen={showBulkDeleteModal}
          onClose={() => setShowBulkDeleteModal(false)}
          onConfirm={handleBulkDelete}
          selectedCount={selectedServices.length}
        />
      )}
    </div>
  );
};

export default CarryInService;
