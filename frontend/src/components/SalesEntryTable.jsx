import Dialog from './Dialog';
import React, { useState, useMemo } from 'react';
import useAuthStore from '../store/authStore';
import { buildSalesActivityIndex } from '../utils/salesActivity';

const SalesEntryTable = ({ entries, onVisitClick, onCallClick, onDetailsClick, onEditClick, salesLogs = [], salesExecutiveFilter = 'ALL', dateRange = {}, entryFilter = 'ALL', activityByEntry }) => {
  const { user } = useAuthStore();
  const canEdit = user?.role === 'HOST' || user?.role === 'SALES_ADMIN';
  const [confirmDialog, setConfirmDialog] = useState({ show: false, type: '', number: '' });

  const activityIndex = useMemo(() => activityByEntry || buildSalesActivityIndex(salesLogs, {
    entryFilter, salesExecutiveFilter, startDate: dateRange.startDate, endDate: dateRange.endDate,
  }), [activityByEntry, salesLogs, entryFilter, salesExecutiveFilter, dateRange.startDate, dateRange.endDate]);
  const getFilteredLogCount = (entryId, logType) =>
    activityIndex.get(entryId)?.[logType === 'VISIT' ? 'visitCount' : 'callCount'] || 0;

  const handleWhatsApp = (number) => {
    setConfirmDialog({ show: true, type: 'whatsapp', number });
  };

  const handleCall = (number) => {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 1024;
    
    if (isMobile) {
      setConfirmDialog({ show: true, type: 'call', number });
    } else {
      setConfirmDialog({ show: true, type: 'call-unavailable', number });
    }
  };

  const confirmAction = () => {
    const { type, number } = confirmDialog;
    if (type === 'whatsapp') {
      window.open(`https://wa.me/${number.replace(/[^0-9]/g, '')}`, '_blank');
    } else if (type === 'call') {
      window.location.href = `tel:${number}`;
    }
    setConfirmDialog({ show: false, type: '', number: '' });
  };

  return (
    <>
    <div className="crm-panel bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
      <div className="overflow-x-auto">
        <table className="crm-table w-full">
          <thead className="bg-canvas-alt">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Firm Name</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">GST No</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Contact</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">City</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Logs</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Filtered</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Quick Connect</th>
              <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stroke">
            {entries.map((entry, idx) => (
              <tr key={entry.id} className={`hover:bg-canvas transition-colors ${idx % 2 === 0 ? 'bg-canvas/50' : 'bg-white'}`}>
                <td className="px-4 py-2.5 border-stroke">
                  <button
                    onClick={() => onDetailsClick(entry)}
                    className="text-charcoal hover:text-brand font-semibold text-xs text-left transition-colors"
                  >
                    {entry.firmName}
                  </button>
                </td>
                <td className="px-4 py-2.5 text-xs font-mono text-charcoal-muted border-stroke">{entry.gstNo || '-'}</td>
                <td className="px-4 py-2.5 text-xs text-charcoal border-stroke">
                  <div className="font-semibold">{entry.contactPerson1Name || '-'}</div>
                  <span className="text-[11px] text-charcoal-muted">{entry.contactPerson1Number}</span>
                </td>
                <td className="px-4 py-2.5 text-xs text-charcoal-muted font-medium border-stroke">{entry.city}</td>
                <td className="px-4 py-2.5 text-xs font-bold text-charcoal border-stroke">
                  <span className="inline-flex items-center gap-1 bg-canvas-alt px-2 py-0.5 rounded-md text-[11px]">
                    {entry.visitCount || 0}V &bull; {entry.callCount || 0}C
                  </span>
                </td>
                <td className="px-4 py-2.5 text-xs font-bold border-stroke">
                  <span className="text-brand">{getFilteredLogCount(entry.id, 'VISIT')}V</span>, <span className="text-charcoal">{getFilteredLogCount(entry.id, 'CALL')}C</span>
                </td>
                <td className="px-4 py-2.5 border-stroke">
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleWhatsApp(entry.whatsappNumber || entry.contactPerson1Number)}
                      className="px-2 py-1 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 text-xs font-medium flex items-center gap-1 transition-colors"
                      title="WhatsApp"
                    >
                      <img src="/whatsapp.png" alt="WhatsApp" className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleCall(entry.contactPerson1Number)}
                      className="px-2 py-1 bg-brand-light border border-brand/30 rounded-md hover:bg-brand/20 text-xs font-medium flex items-center gap-1 transition-colors"
                      title="Call"
                    >
                      <img src="/call.png" alt="Call" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => onVisitClick(entry)}
                      className="px-2 py-1 bg-purple-50 border border-purple-200 text-purple-700 rounded-md hover:bg-purple-100 text-xs font-semibold flex items-center justify-center transition-colors shadow-xs"
                      title="Log Visit"
                    >
                      <img src="/log-visit.png" alt="Log Visit" className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onCallClick(entry)}
                      className="px-2 py-1 bg-brand-light border border-brand/30 text-brand rounded-md hover:bg-blue-100 text-xs font-semibold flex items-center justify-center transition-colors shadow-xs"
                      title="Log Call"
                    >
                      <img src="/call-log.png" alt="Log Call" className="w-3.5 h-3.5" />
                    </button>
                    {canEdit && (
                      <button
                        onClick={() => onEditClick(entry)}
                        className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-charcoal border border-gray-200 rounded-md text-xs font-semibold transition-colors"
                        title="Edit Entry"
                      >
                        <svg className="w-3.5 h-3.5 text-charcoal" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    {confirmDialog.show && (
      <Dialog className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
        <div className="crm-panel bg-white rounded-lg p-5 max-w-sm w-full shadow-xl border border-stroke">
          {confirmDialog.type === 'call-unavailable' ? (
            <>
              <h3 className="text-sm font-bold text-charcoal mb-2 flex items-center gap-2">
                <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                Desktop Calling
              </h3>
              <p className="text-xs text-charcoal-muted mb-4">
                Direct phone dialing is supported on mobile devices. Number: <strong className="text-charcoal">{confirmDialog.number}</strong>
              </p>
              <button
                onClick={() => setConfirmDialog({ show: false, type: '', number: '' })}
                className="w-full py-2 bg-charcoal hover:bg-charcoal-dark text-white rounded-lg font-semibold text-xs transition-colors"
              >
                Understood
              </button>
            </>
          ) : (
            <>
              <h3 className="text-sm font-bold text-charcoal mb-2 flex items-center gap-2">
                <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {confirmDialog.type === 'whatsapp' ? 'Launch WhatsApp' : 'Place Call'}
              </h3>
              <p className="text-xs text-charcoal-muted mb-4">
                {confirmDialog.type === 'whatsapp' 
                  ? `Open WhatsApp conversation with ${confirmDialog.number}?`
                  : `Initiate phone call with ${confirmDialog.number}?`}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmDialog({ show: false, type: '', number: '' })}
                  className="flex-1 py-1.5 bg-canvas-alt hover:bg-brand-dark hover:text-white text-charcoal rounded-lg font-semibold text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmAction}
                  className="flex-1 py-1.5 bg-brand hover:bg-brand-dark text-white rounded-lg font-semibold text-xs shadow-xs transition-colors"
                >
                  Proceed
                </button>
              </div>
            </>
          )}
        </div>
      </Dialog>
    )}
    </>
  );
};

export default SalesEntryTable;
