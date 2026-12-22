import Dialog, { DialogHeader } from './Dialog';
import { ActionButton } from './AsyncAction';
import React, { useState, useMemo } from 'react';

const SalesEntrySelectionModal = ({ 
  entries, 
  onSelectOne, 
  onBatchAdd, 
  isAddingBatch = false,
  onClose 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRowIndices, setSelectedRowIndices] = useState(new Set());

  const filteredEntries = useMemo(() => {
    return entries.filter((item) => {
      const q = searchTerm.toLowerCase();
      return (
        (item.firmName && item.firmName.toLowerCase().includes(q)) ||
        (item.contactPerson1Name && item.contactPerson1Name.toLowerCase().includes(q)) ||
        (item.contactPerson1Number && item.contactPerson1Number.includes(q)) ||
        (item.city && item.city.toLowerCase().includes(q)) ||
        (item.area && item.area.toLowerCase().includes(q)) ||
        (item.gstNo && item.gstNo.toLowerCase().includes(q))
      );
    });
  }, [entries, searchTerm]);

  const validEntries = useMemo(() => entries.filter(e => e.validation?.isValid), [entries]);
  const invalidEntries = useMemo(() => entries.filter(e => !e.validation?.isValid), [entries]);
  const filteredValidEntries = useMemo(() => filteredEntries.filter(e => e.validation?.isValid), [filteredEntries]);

  const isAllValidSelected = filteredValidEntries.length > 0 && 
    filteredValidEntries.every(e => selectedRowIndices.has(e.rowIndex));

  const handleToggleSelectAll = () => {
    setSelectedRowIndices(prev => {
      const next = new Set(prev);
      if (isAllValidSelected) {
        filteredValidEntries.forEach(e => next.delete(e.rowIndex));
      } else {
        filteredValidEntries.forEach(e => next.add(e.rowIndex));
      }
      return next;
    });
  };

  const handleToggleRow = (entry) => {
    if (!entry.validation?.isValid) return;
    setSelectedRowIndices(prev => {
      const next = new Set(prev);
      if (next.has(entry.rowIndex)) {
        next.delete(entry.rowIndex);
      } else {
        next.add(entry.rowIndex);
      }
      return next;
    });
  };

  const selectedEntries = useMemo(() => {
    return entries.filter(e => selectedRowIndices.has(e.rowIndex) && e.validation?.isValid);
  }, [entries, selectedRowIndices]);

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !isAddingBatch) {
      onClose();
    }
  };

  return (
    <Dialog onClose={onClose}
      onClick={handleBackdropClick}
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[70] p-3 sm:p-4 animate-in fade-in duration-150"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="crm-dialog-surface crm-panel bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-stroke"
      >
        {/* Modal Header */}
        <DialogHeader className="flex justify-between items-start pb-4 border-b border-stroke">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-block text-brand text-[10px] font-bold uppercase tracking-wider bg-brand-light px-2.5 py-0.5 rounded-md mb-1 border border-brand/20">
                BULK IMPORT PREVIEW
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-charcoal">
                Imported Sales Entries from Spreadsheet
              </h3>
            </div>
            <div className="flex items-center gap-2 mt-2 flex-wrap text-xs">
              <span className="px-2.5 py-0.5 bg-canvas-alt text-charcoal rounded-md font-semibold text-[11px]">
                Total: {entries.length}
              </span>
              <span className="px-2.5 py-0.5 bg-charcoal text-white rounded-md font-semibold text-[11px]">
                ✓ Valid: {validEntries.length}
              </span>
              {invalidEntries.length > 0 && (
                <span className="px-2.5 py-0.5 bg-brand-light text-brand border border-brand/30 rounded-md font-semibold text-[11px]">
                  Issues: {invalidEntries.length} (Disabled)
                </span>
              )}
            </div>
          </div>
          <button aria-label="Close dialog"
            onClick={onClose} 
            disabled={isAddingBatch}
            className="w-8 h-8 rounded-lg bg-white text-gray-500 hover:text-charcoal hover:bg-gray-100 flex items-center justify-center text-sm transition-colors border border-gray-200"
          >
            ✕
          </button>
        </DialogHeader>

        {/* Toolbar */}
        <div className="my-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <input aria-label="Search firm name, contact, phone, city, GST..."
              type="text"
              placeholder="Search firm name, contact, phone, city, GST..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border border-stroke rounded-lg focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand text-charcoal"
            />
            <span className="absolute left-3 top-2.5 text-charcoal-muted text-xs">
              <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
          </div>

          <div className="flex items-center gap-2 bg-canvas border border-stroke px-3.5 py-2 rounded-lg text-xs">
            <label className="flex items-center gap-2 cursor-pointer select-none font-semibold text-charcoal">
              <input
                type="checkbox"
                checked={isAllValidSelected}
                onChange={handleToggleSelectAll}
                disabled={filteredValidEntries.length === 0 || isAddingBatch}
                className="w-4 h-4 text-brand rounded focus:ring-brand"
              />
              <span>Select All Valid ({filteredValidEntries.length})</span>
            </label>
            {selectedEntries.length > 0 && (
              <span className="bg-brand text-white text-[10px] px-2 py-0.5 rounded-md font-bold">
                {selectedEntries.length} selected
              </span>
            )}
          </div>
        </div>

        {/* Entries List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 py-1">
          {filteredEntries.length === 0 ? (
            <div className="text-center py-10 text-charcoal-muted text-xs">
              No entries matching your filter criteria.
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isValid = entry.validation?.isValid;
              const errors = entry.validation?.errors || [];
              const isSelected = selectedRowIndices.has(entry.rowIndex);

              return (
                <div
                  key={entry.rowIndex}
                  className={`border rounded-lg p-3.5 transition-all flex flex-col sm:flex-row justify-between sm:items-center gap-3 ${
                    !isValid
                      ? 'bg-brand-light/20 border-brand/30'
                      : isSelected
                      ? 'bg-brand-light/40 border-brand shadow-xs'
                      : 'bg-white border-stroke hover:border-brand/40'
                  }`}
                >
                  <div className="flex items-start gap-3 flex-1">
                    <div className="pt-0.5">
                      <input aria-label="Select record"
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleRow(entry)}
                        disabled={!isValid || isAddingBatch}
                        className="w-4 h-4 rounded text-brand focus:ring-brand"
                      />
                    </div>

                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-canvas-alt text-charcoal">
                          Row #{entry.rowIndex}
                        </span>

                        <h4 className="font-bold text-sm text-charcoal">
                          {entry.firmName || <span className="text-brand">Missing Firm Name *</span>}
                        </h4>

                        {entry.gstNo && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md font-mono bg-canvas text-charcoal-muted border border-stroke">
                            GST: {entry.gstNo}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-charcoal-muted pt-0.5">
                        <div>
                          <span className="font-bold text-charcoal">Contact:</span>{' '}
                          {entry.contactPerson1Name || <span className="text-brand">Missing *</span>}{' '}
                          ({entry.contactPerson1Number || <span className="text-brand">No phone</span>})
                        </div>
                        <div>
                          <span className="font-bold text-charcoal">Location:</span>{' '}
                          {[entry.area, entry.city].filter(Boolean).join(', ')}
                        </div>
                      </div>

                      {!isValid && errors.length > 0 && (
                        <div className="mt-2 p-2 bg-brand-light border border-brand/20 rounded-md text-xs text-brand space-y-1">
                          <p className="font-bold text-[10px] uppercase">Validation Issues ({errors.length}):</p>
                          <div className="flex flex-wrap gap-1">
                            {errors.map((err, errIdx) => (
                              <span key={errIdx} className="bg-white text-brand border border-brand/20 text-[10px] px-2 py-0.5 rounded-md font-medium">
                                ✕ {err}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-stroke">
                    <button
                      type="button"
                      onClick={() => onSelectOne(entry)}
                      disabled={!isValid || isAddingBatch}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-charcoal hover:bg-black text-white transition-all disabled:opacity-40"
                    >
                      Autofill Form →
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-4 mt-2 border-t border-stroke flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="text-xs text-charcoal-muted">
            {selectedEntries.length > 0 ? (
              <span>
                <strong className="text-brand font-bold">{selectedEntries.length}</strong> valid entries ready for batch insert.
              </span>
            ) : (
              <span>Check entries to batch add into client directory.</span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isAddingBatch}
              className="flex-1 sm:flex-none px-4 py-2 border border-stroke hover:bg-canvas text-charcoal text-xs font-semibold rounded-lg transition-colors"
            >
              Cancel
            </button>

            {onBatchAdd && (
              <ActionButton busy={isAddingBatch}
                type="button"
                onClick={() => onBatchAdd(selectedEntries)}
                disabled={selectedEntries.length === 0 || isAddingBatch}
                className="flex-1 sm:flex-none px-5 py-2 bg-brand hover:bg-brand-dark text-white text-xs font-semibold rounded-lg shadow-xs transition-all disabled:opacity-50"
              >
                {isAddingBatch 
                  ? 'Importing...' 
                  : `Batch Add Selected (${selectedEntries.length})`}
              </ActionButton>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export default SalesEntrySelectionModal;
