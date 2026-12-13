import Dialog from '../components/Dialog';
import ResponsiveView from '../components/ResponsiveView';
import React, { useState, useEffect, useRef } from 'react';
import ListRefreshStatus from '../components/ListRefreshStatus';
import useDCStore from '../store/dcStore';
import useAuthStore from '../store/authStore';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import AnimatedCounter from '../components/AnimatedCounter';
import { animatePageHeader, animateStaggerCascade, animateTableRows } from '../utils/animations';
import toast from 'react-hot-toast';

const DCPage = () => {
  const [filter, setFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDC, setSelectedDC] = useState(null);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  
  const headerRef = useRef(null);
  const statsRef = useRef(null);
  const tbodyRef = useRef(null);

  const { dcCalls, total, counts, loading, loadingMore, failed: listFailed, fetchDCPage, refreshDCCalls, completeDC } = useDCStore();
  const { user } = useAuthStore();
  
  // A05: live events refresh this list only while the page is mounted.
  useEffect(() => useDCStore.getState().attachView(), []);
  useRealtimeRefresh(() => refreshDCCalls());

  // A01: one bounded page per tab/search change (search debounced).
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  const pageQuery = { tab: filter, q: debouncedSearch };
  useEffect(() => {
    fetchDCPage(pageQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pageQuery is derived from exactly these inputs
  }, [filter, debouncedSearch]);

  useEffect(() => {
    animatePageHeader(headerRef.current);
    animateStaggerCascade(statsRef.current, '> div');
  }, []);

  // Rows arrive filtered by the server (one or more loaded pages).
  const filteredCalls = dcCalls;
  const loadMoreButton = dcCalls.length < total && (
    <div className="flex flex-col items-center gap-1 py-4">
      <button type="button" onClick={() => fetchDCPage(pageQuery, { append: true })} disabled={loadingMore}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg border border-[#E0E2E5] bg-white text-[#2C2C2C] hover:bg-[#F0F2F5] disabled:opacity-60">
        {loadingMore ? 'Loading…' : 'Load more'}
      </button>
      <p className="text-[11px] text-[#666666]">Showing {dcCalls.length} of {total}</p>
    </div>
  );

  useEffect(() => {
    if (tbodyRef.current && filteredCalls.length > 0) {
      animateTableRows(tbodyRef.current);
    }
  }, [filteredCalls.length, filter]);

  // Counters over every DC call come from the server with each page.

  const handleCompleteDC = async (callId) => {
    if (isCompleting) return;
    setIsCompleting(true);
    
    try {
      await completeDC(callId);
      setShowCompleteConfirm(null);
      toast.success('DC marked as completed');
    } catch (error) {
      console.error('Error completing DC:', error);
      toast.error('Failed to update DC status');
    } finally {
      setIsCompleting(false);
    }
  };

  const getDCStatusBadge = (status) => {
    return status === 'PENDING' 
      ? 'bg-brand-light text-brand border border-brand/30'
      : 'bg-canvas-alt text-charcoal border border-stroke';
  };

  return (
    <div className="crm-page ">
      {/* Header */}
      <div ref={headerRef} className="crm-page-header flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <span className="inline-block text-brand text-xs font-bold uppercase tracking-widest bg-brand-light px-2.5 py-0.5 rounded-md mb-2 border border-brand/20">
            DOCUMENTATION & DISPATCH
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal tracking-tight">DC Management</h1>
          <p className="text-charcoal-muted text-sm mt-1">Track physical delivery challan paperwork and documentation completion</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div ref={statsRef} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div className="crm-stat-card crm-panel bg-white p-5 rounded-lg shadow-xs border border-stroke flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-charcoal-muted uppercase tracking-wider mb-1">Total Challans</h3>
            <p className="text-2xl sm:text-3xl font-extrabold text-charcoal"><AnimatedCounter value={counts.ALL} /></p>
          </div>
          <div className="crm-stat-card w-11 h-11 rounded-lg bg-canvas-alt text-charcoal flex items-center justify-center">
            <svg className="w-5 h-5 text-charcoal" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
        </div>
        <div className="crm-stat-card crm-panel bg-white p-5 rounded-lg shadow-xs border border-stroke flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-brand uppercase tracking-wider mb-1">Pending DC</h3>
            <p className="text-2xl sm:text-3xl font-extrabold text-brand"><AnimatedCounter value={counts.PENDING} /></p>
          </div>
          <div className="crm-stat-card w-11 h-11 rounded-lg bg-brand-light text-brand flex items-center justify-center">
            <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <div className="crm-stat-card crm-panel bg-white p-5 rounded-lg shadow-xs border border-stroke flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold text-charcoal uppercase tracking-wider mb-1">Completed DC</h3>
            <p className="text-2xl sm:text-3xl font-extrabold text-charcoal"><AnimatedCounter value={counts.COMPLETED} /></p>
          </div>
          <div className="crm-stat-card w-11 h-11 rounded-lg bg-canvas-alt text-charcoal flex items-center justify-center">
            <svg className="w-5 h-5 text-charcoal" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="crm-panel mb-6 bg-white p-4 sm:p-5 rounded-lg shadow-xs border border-stroke">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="relative flex-1 min-w-[240px]">
            <span className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-charcoal-muted">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input aria-label="Search by customer, phone, email..."
              type="text"
              placeholder="Search by customer, phone, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2 bg-canvas border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 focus:bg-white transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-charcoal-muted hover:text-charcoal text-sm font-bold"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-stroke pt-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'ALL', label: 'All Records' },
              { id: 'PENDING', label: 'Pending Papers' },
              { id: 'COMPLETED', label: 'Completed' }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  filter === f.id
                    ? 'bg-brand text-white shadow-xs'
                    : 'bg-canvas-alt text-charcoal hover:bg-stroke'
                }`}
              >
                {f.label} ({counts[f.id]})
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Desktop Table View */}
      <ListRefreshStatus refreshing={loading && dcCalls.length > 0} failed={listFailed} onRetry={() => fetchDCPage(pageQuery)} />
      <ResponsiveView desktop breakpoint={1024}><div className="crm-panel hidden lg:block bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        {filteredCalls.length === 0 ? (
          <div className="px-6 py-12 text-center text-charcoal-muted">
            <p className="text-sm font-semibold text-charcoal">No DC records found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="crm-table min-w-full divide-y divide-stroke">
              <thead className="bg-canvas-alt">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold w-16 text-gray-600 border-b border-stroke hover:bg-gray-100">Sr.No</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Customer</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Phone</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Address</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Completed By</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">DC Status</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">DC Remark</th>
                  <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
                </tr>
              </thead>
              <tbody ref={tbodyRef} className="bg-white divide-y divide-stroke">
                {filteredCalls.map((call, index) => (
                  <tr 
                    key={call.id} 
                    onClick={() => setSelectedDC(call)} 
                    className="cursor-pointer hover:bg-canvas transition-colors"
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs font-semibold text-charcoal-muted">{index + 1}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-sm font-semibold text-charcoal">{call.customerName}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal">{call.phone}</td>
                    <td className="px-4 py-2.5 text-xs text-charcoal-muted max-w-xs truncate">{call.address}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">{call.completedBy}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md ${getDCStatusBadge(call.dcStatus)}`}>
                        {call.dcStatus === 'PENDING' ? 'Pending' : 'Completed'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-charcoal-muted max-w-xs truncate">{call.dcRemark || '-'}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      {call.dcStatus === 'PENDING' && (
                        <button
                          onClick={() => setShowCompleteConfirm(call.id)}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-md text-xs font-semibold transition-colors"
                        >
                          Complete DC
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {loadMoreButton}
          </div>
        )}
      </div></ResponsiveView>

      {/* Mobile Card View */}
      <ResponsiveView breakpoint={1024}><div className="lg:hidden">
        {filteredCalls.length === 0 ? (
          <div className="crm-panel text-center py-10 bg-white rounded-lg border border-stroke">
            <p className="text-sm font-semibold text-charcoal">No DC records found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCalls.map((call, index) => (
              <div key={call.id} className="crm-panel bg-white rounded-lg shadow-xs p-4 border border-stroke">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold text-brand bg-brand-light px-2 py-0.5 rounded-md">#{index + 1}</span>
                      <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-md ${getDCStatusBadge(call.dcStatus)}`}>
                        {call.dcStatus === 'PENDING' ? 'Pending' : 'Completed'}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-charcoal">{call.customerName}</h3>
                    <p className="text-charcoal-muted text-xs">{call.phone}</p>
                  </div>
                  <button
                    onClick={() => setSelectedDC(call)}
                    className="text-brand hover:text-brand-dark text-xs font-semibold"
                  >
                    Details →
                  </button>
                </div>

                <div className="text-xs text-charcoal-muted space-y-1 mb-3">
                  <div><span className="font-semibold text-charcoal">Address:</span> {call.address}</div>
                  <div><span className="font-semibold text-charcoal">Completed By:</span> {call.completedBy}</div>
                  {call.dcRemark && <div><span className="font-semibold text-charcoal">Remark:</span> {call.dcRemark}</div>}
                </div>

                {call.dcStatus === 'PENDING' && (
                  <button
                    onClick={() => setShowCompleteConfirm(call.id)}
                    className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 py-2 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Complete DC
                  </button>
                )}
              </div>
            ))}
            {loadMoreButton}
          </div>
        )}
      </div></ResponsiveView>

      {/* Complete Confirmation Modal */}
      {showCompleteConfirm && (
        <Dialog className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
          <div className="crm-panel bg-white rounded-lg p-6 w-full max-w-md shadow-xl border border-stroke">
            <h2 className="text-base font-bold text-charcoal mb-2">Complete Delivery Challan</h2>
            <p className="text-xs text-charcoal-muted mb-5">
              Are you sure you want to mark this physical paper documentation as completed?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCompleteConfirm(null)}
                disabled={isCompleting}
                className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleCompleteDC(showCompleteConfirm)}
                disabled={isCompleting}
                className={`flex-1 py-2 rounded-lg font-semibold text-xs shadow-xs transition-colors ${
                  isCompleting
                    ? 'bg-brand-hover text-white cursor-not-allowed'
                    : 'bg-brand text-white hover:bg-brand-dark'
                }`}
              >
                {isCompleting ? 'Updating...' : 'Yes, Complete'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Details Modal */}
      {selectedDC && (
        <Dialog onClose={() => setSelectedDC(null)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={() => setSelectedDC(null)}>
          <div className="crm-panel bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl border border-stroke" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center pb-3 mb-5 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">DC Document Details</h2>
              <button aria-label="Close dialog" onClick={() => setSelectedDC(null)} className="text-charcoal-muted hover:text-charcoal p-1 rounded-md">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-canvas p-3.5 rounded-lg border border-stroke">
                <label className="block font-medium text-charcoal-muted mb-1">Customer Name</label>
                <div className="font-bold text-charcoal text-sm">{selectedDC.customerName}</div>
              </div>
              
              <div className="bg-canvas p-3.5 rounded-lg border border-stroke">
                <label className="block font-medium text-charcoal-muted mb-1">Phone</label>
                <div className="font-semibold text-charcoal text-sm">{selectedDC.phone}</div>
              </div>
              
              {selectedDC.email && (
                <div className="bg-canvas p-3.5 rounded-lg border border-stroke sm:col-span-2">
                  <label className="block font-medium text-charcoal-muted mb-1">Email</label>
                  <div className="text-charcoal">{selectedDC.email}</div>
                </div>
              )}
              
              <div className="bg-canvas p-3.5 rounded-lg border border-stroke sm:col-span-2">
                <label className="block font-medium text-charcoal-muted mb-1">Address</label>
                <div className="text-charcoal">{selectedDC.address}</div>
              </div>
              
              <div className="bg-canvas p-3.5 rounded-lg border border-stroke">
                <label className="block font-medium text-charcoal-muted mb-1">DC Status</label>
                <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md ${getDCStatusBadge(selectedDC.dcStatus)}`}>
                  {selectedDC.dcStatus === 'PENDING' ? 'Pending' : 'Completed'}
                </span>
              </div>
              
              <div className="bg-canvas p-3.5 rounded-lg border border-stroke">
                <label className="block font-medium text-charcoal-muted mb-1">Category</label>
                <div className="font-semibold text-charcoal">{selectedDC.category}</div>
              </div>

              <div className="bg-canvas p-3.5 rounded-lg border border-stroke sm:col-span-2">
                <label className="block font-medium text-charcoal-muted mb-1">Problem Description</label>
                <div className="text-charcoal">{selectedDC.problem}</div>
              </div>

              {selectedDC.dcRemark && (
                <div className="bg-brand-light p-3.5 rounded-lg border border-brand/20 sm:col-span-2">
                  <label className="block font-medium text-brand mb-1">DC Remark</label>
                  <div className="text-charcoal font-medium">{selectedDC.dcRemark}</div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-stroke flex justify-end">
              <button
                onClick={() => setSelectedDC(null)}
                className="bg-charcoal hover:bg-charcoal-dark text-white px-5 py-2 rounded-lg text-xs font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default DCPage;
