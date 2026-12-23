import CustomerSourceBadge from './CustomerSourceBadge';
import { ActionButton } from './AsyncAction';
import { ContentSkeleton } from './LoadingSkeleton';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import apiClient from '../api/apiClient';

const CustomerDetailsModal = ({ customer, isOpen, onClose, drawer = false }) => {
  const [customerCalls, setCustomerCalls] = useState([]);
  const [customerServices, setCustomerServices] = useState([]);
  const [loading, setLoading] = useState(false);

  const [nextCursors, setNextCursors] = useState({ calls: null, services: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const requestVersion = useRef(0);
  const controller = useRef(null);
  const cancelHistory = useCallback(() => {
    requestVersion.current++;
    controller.current?.abort();
  }, []);

  useEffect(() => {
    const version = ++requestVersion.current;
    setCustomerCalls([]);
    setCustomerServices([]);
    setNextCursors({ calls: null, services: null });
    setHistoryError('');
    setLoadingMore(false);
    if (!isOpen || !customer?.id) return;
    const abort = new AbortController();
    controller.current = abort;
    setLoading(true);
    apiClient.get(`/customers/${customer.id}/history`, { params: { limit: 50 }, signal: abort.signal })
      .then(({ data }) => {
        if (requestVersion.current !== version) return;
        setCustomerCalls(data.calls);
        setCustomerServices(data.services);
        setNextCursors({ calls: data.nextCallCursor, services: data.nextServiceCursor });
      })
      .catch(error => {
        if (!abort.signal.aborted && requestVersion.current === version) {
          console.error('Failed to fetch customer history:', error);
          setHistoryError('Could not load customer history. Close and reopen to retry.');
        }
      })
      .finally(() => { if (requestVersion.current === version) setLoading(false); });
    return cancelHistory;
  }, [isOpen, customer?.id, cancelHistory]);

  const loadMoreHistory = async () => {
    if (loadingMore || (!nextCursors.calls && !nextCursors.services)) return;
    const version = requestVersion.current;
    const abort = new AbortController();
    controller.current = abort;
    setLoadingMore(true);
    setHistoryError('');
    try {
      const { data } = await apiClient.get(`/customers/${customer.id}/history`, { signal: abort.signal, params: {
        limit: 50,
        includeCalls: Boolean(nextCursors.calls),
        includeServices: Boolean(nextCursors.services),
        ...(nextCursors.calls ? { callCursor: nextCursors.calls } : {}),
        ...(nextCursors.services ? { serviceCursor: nextCursors.services } : {}),
      } });
      if (requestVersion.current !== version) return;
      const merge = (previous, incoming) => [...new Map([...previous, ...incoming].map(row => [row.id, row])).values()];
      setCustomerCalls(previous => merge(previous, data.calls));
      setCustomerServices(previous => merge(previous, data.services));
      setNextCursors({ calls: data.nextCallCursor, services: data.nextServiceCursor });
    } catch (error) {
      if (!abort.signal.aborted && requestVersion.current === version) {
        console.error('Failed to load more customer history:', error);
        setHistoryError('Could not load more history. Please retry.');
      }
    } finally { if (requestVersion.current === version) setLoadingMore(false); }
  };

  if (!isOpen || !customer) return null;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'COMPLETED':
      case 'COMPLETED_AND_COLLECTED':
        return 'bg-charcoal text-white';
      case 'PENDING':
        return 'bg-brand-light text-brand border border-brand/30';
      case 'ASSIGNED':
      case 'COMPLETED_NOT_COLLECTED':
        return 'bg-canvas-alt text-charcoal border border-stroke';
      default:
        return 'bg-canvas text-charcoal-muted border border-stroke';
    }
  };

  return (
    <Dialog onClose={onClose} className={`fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150${drawer ? ' cu-profile-drawer' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="crm-dialog-surface crm-panel bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden border border-stroke flex flex-col">
        {/* Header */}
        <DialogHeader className="bg-charcoal text-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-lg bg-brand flex items-center justify-center text-lg font-bold shadow-xs">
                {customer.name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-brand-hover">CUSTOMER PROFILE</span>
                <h2 className="text-lg sm:text-xl font-bold text-white">{customer.name}</h2>
                <p className="text-xs text-stroke mt-0.5">{customer.phone}</p>
                <CustomerSourceBadge customer={customer} className="mt-1.5" />
              </div>
            </div>
            <button aria-label="Close dialog"
              onClick={onClose}
              className="text-gray-500 hover:text-charcoal hover:bg-canvas text-lg font-bold p-1 leading-none rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </DialogHeader>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {loading ? (
            <ContentSkeleton label="customer details" variant="fields" />
          ) : (
            <>
              {/* Information */}
              <div className="bg-canvas rounded-lg p-4 border border-stroke">
                <h3 className="text-xs font-bold text-charcoal uppercase tracking-wider mb-2.5">
                  Account Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <span className="text-charcoal-muted">Email:</span>
                    <p className="font-semibold text-charcoal mt-0.5">{customer.email || 'Not provided'}</p>
                  </div>
                  <div>
                    <span className="text-charcoal-muted">Phone:</span>
                    <p className="font-semibold text-charcoal mt-0.5">{customer.phone}</p>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-charcoal-muted">Address:</span>
                    <p className="font-semibold text-charcoal mt-0.5">{customer.address || 'Not provided'}</p>
                  </div>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="crm-panel bg-white p-3.5 rounded-lg border border-stroke text-center shadow-xs">
                  <div className="text-lg font-bold text-charcoal">{customer.outsideCalls || 0}</div>
                  <div className="text-[11px] font-semibold text-charcoal-muted uppercase mt-0.5">Outside Calls</div>
                </div>
                <div className="crm-panel bg-white p-3.5 rounded-lg border border-stroke text-center shadow-xs">
                  <div className="text-lg font-bold text-charcoal">{customer.carryInServices || 0}</div>
                  <div className="text-[11px] font-semibold text-charcoal-muted uppercase mt-0.5">Workshop Services</div>
                </div>
                <div className="crm-panel bg-white p-3.5 rounded-lg border border-stroke text-center shadow-xs">
                  <div className="text-lg font-bold text-brand">{customer.totalInteractions || 0}</div>
                  <div className="text-[11px] font-semibold text-brand uppercase mt-0.5">Interactions</div>
                </div>
              </div>

              {/* Calls History */}
              <div>
                <h3 className="text-xs font-bold text-charcoal uppercase tracking-wider mb-2.5 flex items-center gap-2">
                  <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  Service Calls History ({customerCalls.length})
                </h3>
                {customerCalls.length === 0 ? (
                  <p className="text-xs text-charcoal-muted text-center py-3 bg-canvas rounded-lg">No recorded service calls</p>
                ) : (
                  <div className="crm-panel space-y-1.5 max-h-48 overflow-y-auto divide-y divide-stroke border border-stroke rounded-lg p-3 bg-white">
                    {customerCalls.map((call) => (
                      <div key={call.id} className="pt-2 first:pt-0">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs font-semibold text-charcoal">{call.problem}</p>
                            <p className="text-[11px] text-charcoal-muted">Category: {call.category} • {new Date(call.createdAt).toLocaleDateString()}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadge(call.status)}`}>
                            {call.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Workshop Services */}
              <div>
                <h3 className="text-xs font-bold text-charcoal uppercase tracking-wider mb-2.5 flex items-center gap-2">
                  <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  Workshop Services History ({customerServices.length})
                </h3>
                {customerServices.length === 0 ? (
                  <p className="text-xs text-charcoal-muted text-center py-3 bg-canvas rounded-lg">No workshop service jobs</p>
                ) : (
                  <div className="crm-panel space-y-1.5 max-h-48 overflow-y-auto divide-y divide-stroke border border-stroke rounded-lg p-3 bg-white">
                    {customerServices.map((service) => (
                      <div key={service.id} className="pt-2 first:pt-0">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-xs font-semibold text-charcoal">{service.category}</p>
                            <p className="text-[11px] text-charcoal-muted">{service.serviceDescription || 'No description'} • {new Date(service.createdAt).toLocaleDateString()}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadge(service.status)}`}>
                            {service.status?.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {historyError && <p role="alert" className="px-4 pb-3 text-xs text-red-600">{historyError}</p>}
        {(nextCursors.calls || nextCursors.services) && (
          <div className="px-4 pb-3 text-center">
            <ActionButton type="button" onClick={loadMoreHistory} disabled={loadingMore}
              className="px-4 py-1.5 border border-stroke rounded-lg text-xs font-semibold disabled:opacity-50">
              {loadingMore ? 'Loading history...' : 'Load more history'}
            </ActionButton>
          </div>
        )}
        <div className="p-3.5 border-t border-stroke bg-canvas flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-charcoal hover:bg-charcoal-dark text-white rounded-lg text-xs font-semibold transition-colors"
          >
            Close Details
          </button>
        </div>
      </div>
    </Dialog>
  );
};

export default CustomerDetailsModal;
