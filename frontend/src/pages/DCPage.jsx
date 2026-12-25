import PageSkeleton, { ContentSkeleton } from '../components/LoadingSkeleton';
import { ActionButton } from '../components/AsyncAction';
import { QueryToolbar } from '../components/RecordWorkspace';
import InsightsPanel from '../components/InsightsPanel';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '../components/WorkspaceUI';
import Dialog, { DialogHeader } from '../components/Dialog';
import DCInsights from '../components/DCInsights';
import { dcAgeDays } from '../utils/dcAge';
import React, { useState, useEffect, useRef } from 'react';
import ListRefreshStatus from '../components/ListRefreshStatus';
import useDCStore from '../store/dcStore';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import { animatePageHeader, animateStaggerCascade } from '../utils/animations';
import { useScrollReveal } from '../hooks/useMotion';

const shortDate = value => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '—');

const DCPage = () => {
  const { state: linkState } = useLocation();
  const [filter, setFilter] = useState(linkState?.filter || 'ALL'); // the dashboard's "Challans pending" tile opens the pending tab
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDC, setSelectedDC] = useState(null);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  
  const headerRef = useRef(null);
  const pageRef = useRef(null);
  const statsRef = useRef(null);
  const listRef = useRef(null);
  const queueRef = useRef(null);

  const { dcCalls, total, counts, loaded, loading, loadingMore, failed: listFailed, fetchDCPage, refreshDCCalls, completeDC } = useDCStore();
  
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


  // Rows arrive filtered by the server (one or more loaded pages).
  const filteredCalls = dcCalls;
  const loadMoreButton = dcCalls.length < total && (
    <div className="flex flex-col items-center gap-1 py-4">
      <ActionButton type="button" onClick={() => fetchDCPage(pageQuery, { append: true })} disabled={loadingMore}
        className="px-4 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg border border-stroke bg-white text-charcoal hover:bg-canvas-alt disabled:opacity-60">
        {loadingMore ? 'Loading…' : 'Load more'}
      </ActionButton>
      <p className="text-[11px] text-charcoal-muted">Showing {dcCalls.length} of {total}</p>
    </div>
  );

  useEffect(() => {
    if (listRef.current && filteredCalls.length > 0) {
      animateStaggerCascade(listRef.current, '> li');
    }
  }, [filteredCalls.length, filter]);

  // Counters over every DC call come from the server with each page.

  const handleCompleteDC = async (callId) => {
    if (isCompleting) return;
    setIsCompleting(true);
    
    try {
      await completeDC(callId);
      setShowCompleteConfirm(null);
    } catch (error) {
      console.error('Error completing DC:', error);
    } finally {
      setIsCompleting(false);
    }
  };

  const getDCStatusBadge = (status) => {
    return status === 'PENDING' 
      ? 'bg-brand-light text-brand border border-brand/30'
      : 'bg-canvas-alt text-charcoal border border-stroke';
  };

  const loadingPage = !loaded && !listFailed;
  useScrollReveal(pageRef, '.crm-record-workspace, .cf-section-head, .cf-grid-2', !loadingPage);
  useEffect(() => {
    if (!loadingPage) animatePageHeader(headerRef.current);
  }, [loadingPage]);

  if (loadingPage) return <PageSkeleton pathname="/dc" />;

  return (
    <div ref={pageRef} className="crm-page ">
      {/* Header */}
      <PageHeader ref={headerRef} className="cf-page-header">
        <div>
          <span className="cf-eyebrow">Documentation &amp; dispatch</span>
          <h1>Delivery <em>challans</em></h1>
          <p>Close the paperwork for completed calls and keep the backlog short.</p>
        </div>
      </PageHeader>

      {/* Insights: backlog age, who holds papers, status split, closures this week */}
      <InsightsPanel><div ref={statsRef}>
        <DCInsights counts={counts} onOpenChallan={setSelectedDC}
          onReviewPending={() => {
            setFilter('PENDING');
            setSearchQuery('');
            queueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }} />
      </div></InsightsPanel>

      {/* Challan register */}
      <section className="crm-record-workspace cf-queue dc-register" ref={queueRef}>
<QueryToolbar title="Challan register" total={total} loaded={dcCalls.length} tabs={
          <div className="cf-status-tabs" role="group" aria-label="Filter by challan status">
            {[['ALL', 'All challans'], ['PENDING', 'Pending papers'], ['COMPLETED', 'Completed']].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}<b>{counts[id] ?? 0}</b></button>
            ))}
          </div>
        }>
          <div className="dc-search">
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input aria-label="Search by customer, phone or email" type="text" placeholder="Search by customer, phone or email…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            {searchQuery && <button type="button" aria-label="Clear search" onClick={() => setSearchQuery('')}>✕</button>}
          </div>
</QueryToolbar>

      <ListRefreshStatus refreshing={loading && dcCalls.length > 0} failed={listFailed} onRetry={() => fetchDCPage(pageQuery)} />
      {loading && filteredCalls.length === 0 ? (
        <ContentSkeleton label="challans" />
      ) : filteredCalls.length === 0 ? (
        <div className="dc-empty-state">
          <strong>{searchQuery ? 'No challans match your search' : filter === 'PENDING' ? 'No pending paperwork' : filter === 'COMPLETED' ? 'No completed challans yet' : 'No challans yet'}</strong>
          <span>{searchQuery ? 'Try a different name, phone or email.' : 'Challans appear here when a completed call needs one.'}</span>
        </div>
      ) : (
        <>
          <div className="dc-list-head" aria-hidden="true"><span>Customer</span><span>Service</span><span>Completed by</span><span>Paperwork</span><span /></div>
          <ul className="dc-list" ref={listRef}>
            {filteredCalls.map(call => {
              const pending = call.dcStatus === 'PENDING';
              const age = dcAgeDays(call);
              const ageTone = age >= 15 ? 'is-stale' : age >= 8 ? 'is-old' : age >= 3 ? 'is-week' : 'is-fresh';
              return (
                <li key={call.id} className={`dc-row ${pending ? 'is-pending' : 'is-done'}`}>
                  <button type="button" className="dc-row-customer" onClick={() => setSelectedDC(call)}>
                    <strong>{call.customerName}</strong>
                    <span>{call.phone}</span>
                    {call.address && <small>{call.address}</small>}
                  </button>
                  <div className="dc-row-service">
                    <span className="dc-chip">{call.category || 'Service'}</span>
                    {call.problem && <p>{call.problem}</p>}
                  </div>
                  <div className="dc-row-engineer">
                    <span className="dc-avatar">{(call.completedBy || '?').slice(0, 1).toUpperCase()}</span>
                    <div><strong>{call.completedBy || 'Not recorded'}</strong><small>{shortDate(call.completedAt)}</small></div>
                  </div>
                  <div className="dc-row-paper">
                    {pending
                      ? <span className={`dc-age-chip ${ageTone}`}>Pending · {age === 0 ? 'today' : `${age} ${age === 1 ? 'day' : 'days'}`}</span>
                      : <span className="dc-age-chip is-done">Closed {shortDate(call.dcCompletedAt)}{call.dcCompletedBy ? ` · ${call.dcCompletedBy}` : ''}</span>}
                    {call.dcRemark && <small title={call.dcRemark}>{call.dcRemark}</small>}
                  </div>
                  <div className="dc-row-actions">
                    {pending && <button type="button" className="dc-complete" onClick={() => setShowCompleteConfirm(call.id)}>Complete challan</button>}
                    <button type="button" className="dc-view" onClick={() => setSelectedDC(call)} aria-label={`View challan for ${call.customerName}`}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {loadMoreButton}
        </>
      )}
</section>

      {/* Complete Confirmation Modal */}
      {showCompleteConfirm && (
        <Dialog onClose={() => setShowCompleteConfirm(null)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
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
              <ActionButton
                onClick={() => handleCompleteDC(showCompleteConfirm)}
                disabled={isCompleting}
                className={`flex-1 py-2 rounded-lg font-semibold text-xs shadow-xs transition-colors ${
                  isCompleting
                    ? 'bg-brand-hover text-white cursor-not-allowed'
                    : 'bg-brand text-white hover:bg-brand-dark'
                }`}
              >
                {isCompleting ? 'Updating...' : 'Yes, Complete'}
              </ActionButton>
            </div>
          </div>
        </Dialog>
      )}

      {/* Details Modal */}
      {selectedDC && (
        <Dialog onClose={() => setSelectedDC(null)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150" onClick={() => setSelectedDC(null)}>
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl border border-stroke" onClick={(e) => e.stopPropagation()}>
            <DialogHeader className="flex justify-between items-center pb-3 mb-5 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Delivery Challan Details</h2>
              <button aria-label="Close dialog" onClick={() => setSelectedDC(null)} className="text-charcoal-muted hover:text-charcoal p-1 rounded-md">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </DialogHeader>
            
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
                <label className="block font-medium text-charcoal-muted mb-1">Challan Status</label>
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
                  <label className="block font-medium text-brand mb-1">Challan Remark</label>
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
