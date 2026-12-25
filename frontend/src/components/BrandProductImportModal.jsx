import { ActionButton, BusyIndicator } from './AsyncAction';
import { ContentSkeleton } from './LoadingSkeleton';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { loadXLSX } from '../utils/spreadsheetLoader';
import useBrandStore from '../store/brandStore';
import useClickOutside from '../hooks/useClickOutside';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';

let _rowKey = 0;
const newKey = () => `new_${++_rowKey}`;

const BrandProductImportModal = ({ brand, onClose }) => {
  const [tab, setTab] = useState('manage');
  const [rows, setRows] = useState([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [originalRows, setOriginalRows] = useState([]);
  const [showSecretModal, setShowSecretModal] = useState(false);
  const [secretPassword, setSecretPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [secretError, setSecretError] = useState('');
  const secretInputRef = useRef(null);

  const [parsedProducts, setParsedProducts] = useState(null);
  const [parseError, setParseError] = useState('');
  const [mode, setMode] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [fileName, setFileName] = useState('');
  const [readingFile, setReadingFile] = useState(false);

  const { importBrandProducts, fetchBrandProducts, clearBrandProducts } = useBrandStore();
  const modalRef = useClickOutside(onClose);

  const loadRows = useCallback(async () => {
    setLoadingRows(true);
    setLoadFailed(false);
    try {
      const products = await fetchBrandProducts(brand.name);
      const mapped = products.map(p => ({ _key: p.id, code: p.code, configuration: p.configuration, _deleted: false, _dirty: false, _isNew: false }));
      setRows(mapped);
      setOriginalRows(mapped);
    } catch (error) {
      console.error('Failed to load brand products:', error);
      setLoadFailed(true);
    } finally {
      setLoadingRows(false);
    }
  }, [brand.name, fetchBrandProducts]);

  useEffect(() => { loadRows(); }, [loadRows]);

  const isDirty = rows.some(r => r._dirty || r._deleted || r._isNew);

  const updateRow = (key, field, value) => {
    setRows(prev => prev.map(r => r._key === key ? { ...r, [field]: value, _dirty: true } : r));
  };

  const deleteRow = (key) => {
    setRows(prev => prev.map(r => r._key === key ? { ...r, _deleted: true } : r));
  };

  const restoreRow = (key) => {
    setRows(prev => prev.map(r => r._key === key ? { ...r, _deleted: false } : r));
  };

  const addRow = () => {
    setRows(prev => [...prev, { _key: newKey(), code: '', configuration: '', _deleted: false, _dirty: true, _isNew: true }]);
  };

  const removeNewRow = (key) => {
    setRows(prev => prev.filter(r => r._key !== key));
  };

  const exportExcel = async () => {
    const active = rows.filter(r => !r._deleted);
    if (active.length === 0) { toast.error('No products to export'); return; }
    try {
      const XLSX = await loadXLSX();
      const wsData = [['code', 'configuration'], ...active.map(r => [r.code, r.configuration])];
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Products');
      XLSX.writeFile(wb, `${brand.name}_products.xlsx`);
    } catch {
      toast.error('Unable to load spreadsheet tools. Please try the export again.');
    }
  };

  const handleSaveClick = () => {
    const active = rows.filter(r => !r._deleted);
    const hasEmpty = active.some(r => !r.code.trim() || !r.configuration.trim());
    if (hasEmpty) { toast.error('All rows must have both code and configuration filled'); return; }
    const codes = active.map(r => r.code.trim().toLowerCase());
    const hasDupe = codes.length !== new Set(codes).size;
    if (hasDupe) { toast.error('Duplicate product codes found — each code must be unique'); return; }
    setSecretPassword('');
    setSecretError('');
    setShowSecretModal(true);
    setTimeout(() => secretInputRef.current?.focus(), 100);
  };

  const handleConfirmSave = async () => {
    if (!secretPassword.trim() || isSaving) return;
    setIsSaving(true);
    setSecretError('');
    try {
      const verifyRes = await apiClient.post('/auth/verify-secret', { secretPassword });
      if (!verifyRes.data?.success) throw new Error('invalid');
      const finalList = rows
        .filter(r => !r._deleted)
        .map(r => ({ code: r.code.trim(), configuration: r.configuration.trim() }));
      // The import endpoint needs at least one product; removing the last one clears the catalog instead.
      if (finalList.length) await importBrandProducts(brand.name, finalList, 'replace');
      else await clearBrandProducts(brand.name);
      setShowSecretModal(false);
      setSecretPassword('');
      await loadRows();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Invalid secret password. Please try again.';
      setSecretError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const discardChanges = () => {
    setRows(originalRows.map(r => ({ ...r, _deleted: false, _dirty: false })));
  };

  const handleFile = async (event) => {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file || readingFile) return;
    setReadingFile(true);
    setFileName(file.name);
    setParseError('');
    setParsedProducts(null);
    setMode(null);
    try {
      const [XLSX, data] = await Promise.all([loadXLSX(), file.arrayBuffer()]);
      const wb = XLSX.read(data, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      if (rows.length < 2) { setParseError('File is empty or has no data rows.'); return; }
      const header = rows[0].map(h => String(h).trim().toLowerCase());
      const codeIdx = header.findIndex(h => h === 'code');
      const configIdx = header.findIndex(h => h === 'configuration');
      if (codeIdx === -1 || configIdx === -1) { setParseError('File must have columns named "code" and "configuration" in the first row.'); return; }
      const products = [];
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        const code = String(row[codeIdx] || '').trim();
        const configuration = String(row[configIdx] || '').trim();
        if (code && configuration) products.push({ code, configuration });
      }
      if (products.length === 0) { setParseError('No valid rows found. Ensure code and configuration columns have data.'); return; }
      setParsedProducts(products);
    } catch {
      setParseError('Failed to parse file. Please upload a valid .xlsx or .csv file.');
    } finally {
      setReadingFile(false);
    }
  };

  const handleImport = async () => {
    if (!parsedProducts || !mode || isImporting) return;
    setIsImporting(true);
    try {
      await importBrandProducts(brand.name, parsedProducts, mode);
      onClose();
    } catch { setIsImporting(false); }
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl border border-stroke overflow-hidden">

        {/* Header */}
        <DialogHeader className="flex items-center justify-between px-5 py-4 border-b border-stroke bg-canvas flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand"></span>
              <h2 className="text-base font-bold text-charcoal">Product Catalog</h2>
              <span className="text-xs font-bold text-brand bg-brand-light px-2 py-0.5 rounded-md border border-brand/20">{brand.name}</span>
            </div>
            <p className="text-[11px] text-charcoal-muted mt-0.5">Manage, edit and import product catalog for this brand</p>
          </div>
          <button aria-label="Close dialog" onClick={onClose} className="w-7 h-7 rounded-lg bg-white text-charcoal-muted hover:text-brand hover:bg-brand-light flex items-center justify-center transition-colors border border-stroke">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex border-b border-stroke bg-white flex-shrink-0">
          {[{ key: 'manage', label: 'Manage Catalog' }, { key: 'import', label: 'Import Excel' }].map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-5 py-2.5 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                tab === t.key ? 'border-brand text-brand' : 'border-transparent text-charcoal-muted hover:text-charcoal'
              }`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* MANAGE TAB */}
        {tab === 'manage' && (
          <>
            <div className="flex items-center justify-between px-5 py-2.5 border-b border-stroke bg-canvas flex-shrink-0">
              <span className="text-xs text-charcoal-muted">
                {loadingRows ? 'Loading...' : `${rows.filter(r => !r._deleted).length} product${rows.filter(r => !r._deleted).length !== 1 ? 's' : ''}`}
                {isDirty && <span className="ml-2 text-amber-600 font-bold">· Unsaved changes</span>}
              </span>
              <div className="flex items-center gap-2">
                {isDirty && (
                  <button onClick={discardChanges} className="text-xs text-charcoal-muted hover:text-charcoal font-semibold px-2.5 py-1.5 rounded-md hover:bg-gray-100 transition-colors">
                    Discard
                  </button>
                )}
                <ActionButton onClick={exportExcel} disabled={loadingRows} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-stroke text-charcoal hover:border-charcoal transition-colors disabled:opacity-40">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  Export
                </ActionButton>
                <button onClick={addRow} disabled={loadingRows || loadFailed} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-charcoal text-white hover:bg-charcoal-dark transition-colors">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
                  Add Row
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1">
              {loadingRows ? (
                <ContentSkeleton label="product catalog" />
              ) : loadFailed ? (
                <div role="alert" className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm font-semibold text-charcoal">The product catalog could not be loaded</p>
                  <button type="button" onClick={loadRows} className="mt-2 text-xs font-semibold text-brand underline">Try again</button>
                </div>
              ) : rows.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <p className="text-sm font-semibold text-charcoal">No products yet</p>
                  <p className="text-xs text-charcoal-muted mt-1">Add rows manually or import from Excel</p>
                </div>
              ) : (
                <table className="crm-table min-w-full text-xs">
                  <thead className="bg-canvas-alt">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 text-left font-semibold text-[10px] w-10 text-gray-600 border-b border-stroke hover:bg-gray-100">#</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-semibold text-[10px] w-40 text-gray-600 border-b border-stroke hover:bg-gray-100">Code</th>
                      <th scope="col" className="px-3 py-2.5 text-left font-semibold text-[10px] text-gray-600 border-b border-stroke hover:bg-gray-100">Configuration</th>
                      <th scope="col" className="px-3 py-2.5 text-center font-semibold text-[10px] w-16 text-gray-600 border-b border-stroke hover:bg-gray-100">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-canvas-alt bg-white">
                    {rows.map((row, idx) => (
                      <tr key={row._key} className={`transition-colors ${
                        row._deleted ? 'bg-red-50 opacity-60' :
                        row._isNew ? 'bg-emerald-50/40' :
                        row._dirty ? 'bg-amber-50/40' : 'hover:bg-canvas'
                      }`}>
                        <td className="px-3 py-2 text-gray-500 font-mono text-[11px]">
                          {row._deleted ? <span className="text-red-400 font-bold text-[10px]">DEL</span> : row._isNew ? <span className="text-emerald-600 font-bold text-[10px]">NEW</span> : idx + 1}
                        </td>
                        <td className="px-2 py-1.5">
                          <input aria-label="Product code"
                            value={row.code}
                            onChange={e => updateRow(row._key, 'code', e.target.value)}
                            disabled={row._deleted}
                            placeholder="Product code"
                            className="w-full px-2.5 py-1.5 border border-transparent rounded-md text-xs font-semibold text-charcoal bg-transparent focus:bg-white focus:border-brand focus:ring-1 focus:ring-brand/20 transition-all disabled:cursor-not-allowed placeholder-gray-400"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input aria-label="Configuration details"
                            value={row.configuration}
                            onChange={e => updateRow(row._key, 'configuration', e.target.value)}
                            disabled={row._deleted}
                            placeholder="Configuration details"
                            className="w-full px-2.5 py-1.5 border border-transparent rounded-md text-xs text-charcoal-muted bg-transparent focus:bg-white focus:border-brand focus:ring-1 focus:ring-brand/20 transition-all disabled:cursor-not-allowed placeholder-gray-400"
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          {row._isNew ? (
                            <button onClick={() => removeNewRow(row._key)} className="text-red-500 hover:text-red-700 font-bold text-sm p-1 rounded transition-colors" title="Remove">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                          ) : row._deleted ? (
                            <button onClick={() => restoreRow(row._key)} className="text-emerald-600 hover:text-emerald-800 font-bold text-[10px] px-1.5 py-0.5 rounded border border-emerald-300 bg-emerald-50 transition-colors">
                              Undo
                            </button>
                          ) : (
                            <button onClick={() => deleteRow(row._key)} className="text-gray-500 hover:text-red-600 p-1 rounded transition-colors" title="Delete">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-stroke bg-canvas flex gap-2.5 flex-shrink-0">
              <button onClick={onClose} className="flex-1 py-2 px-3 bg-white border border-stroke text-charcoal rounded-lg hover:bg-canvas-alt text-xs font-semibold transition-colors">
                Close
              </button>
              <button
                onClick={handleSaveClick}
                disabled={!isDirty || loadingRows || loadFailed}
                className="flex-1 py-2 px-3 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition-colors shadow-xs"
              >
                Save Changes
              </button>
            </div>
          </>
        )}

        {/* IMPORT TAB */}
        {tab === 'import' && (
          <>
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1">Upload Excel / CSV file <span className="text-brand">*</span></label>
                <p className="text-xs text-charcoal-muted mb-2.5">File must have header columns: <code className="bg-canvas-alt text-charcoal px-1.5 py-0.5 rounded text-[11px] font-mono font-bold">code</code> and <code className="bg-canvas-alt text-charcoal px-1.5 py-0.5 rounded text-[11px] font-mono font-bold">configuration</code>.</p>
                <label className="block border-2 border-dashed border-stroke rounded-lg p-6 text-center cursor-pointer hover:border-brand hover:bg-brand-light/10 focus-within:ring-2 focus-within:ring-brand transition-all">
                  <span className="w-10 h-10 bg-canvas-alt rounded-lg flex items-center justify-center mx-auto mb-2">
                    <svg className="w-5 h-5 text-charcoal" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  </span>
                  <span className="block text-xs font-semibold text-charcoal" role="status">{readingFile ? <><BusyIndicator />Reading spreadsheet…</> : fileName || 'Choose an Excel or CSV file'}</span>
                  <input aria-label="Upload Excel / CSV file" type="file" accept=".xlsx,.xls,.csv" disabled={readingFile || isImporting} onChange={handleFile} className="sr-only" />
                </label>
                {parseError && <p className="text-xs text-brand mt-2 bg-brand-light border border-brand/30 rounded-lg p-2.5 font-semibold">{parseError}</p>}
              </div>

              {parsedProducts && (
                <>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                    <p className="text-xs font-semibold text-emerald-800">{parsedProducts.length} products parsed and ready for import</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-charcoal mb-2">Import Action for <span className="text-brand">{brand.name}</span></p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button type="button" onClick={() => setMode('replace')} className={`p-3.5 rounded-lg border text-left transition-all ${mode === 'replace' ? 'border-brand bg-brand-light/20 shadow-xs' : 'border-stroke hover:border-gray-300 bg-white'}`}>
                        <p className="font-bold text-xs text-charcoal">Full Replace</p>
                        <p className="text-[11px] text-charcoal-muted mt-0.5">Overwrites and deletes existing products for this brand with the new list.</p>
                      </button>
                      <button type="button" onClick={() => setMode('merge')} className={`p-3.5 rounded-lg border text-left transition-all ${mode === 'merge' ? 'border-charcoal bg-canvas-alt shadow-xs' : 'border-stroke hover:border-gray-300 bg-white'}`}>
                        <p className="font-bold text-xs text-charcoal">Append / Merge</p>
                        <p className="text-[11px] text-charcoal-muted mt-0.5">Keeps existing products and adds only unique new codes without duplicates.</p>
                      </button>
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-charcoal-muted uppercase tracking-wider mb-1.5">Preview (first 10 items)</p>
                    <div className="overflow-x-auto border border-stroke rounded-lg">
                      <table className="crm-table min-w-full text-xs">
                        <thead className="bg-canvas-alt">
                          <tr>
                            <th scope="col" className="px-3 py-2 text-left font-semibold text-[10px] w-12 text-gray-600 border-b border-stroke hover:bg-gray-100">#</th>
                            <th scope="col" className="px-3 py-2 text-left font-semibold text-[10px] text-gray-600 border-b border-stroke hover:bg-gray-100">Code</th>
                            <th scope="col" className="px-3 py-2 text-left font-semibold text-[10px] text-gray-600 border-b border-stroke hover:bg-gray-100">Configuration</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stroke bg-white">
                          {parsedProducts.slice(0, 10).map((p, i) => (
                            <tr key={i} className="hover:bg-canvas transition-colors">
                              <td className="px-3 py-2 text-charcoal-muted font-mono">{i + 1}</td>
                              <td className="px-3 py-2 font-semibold text-charcoal">{p.code}</td>
                              <td className="px-3 py-2 text-charcoal-muted">{p.configuration}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {parsedProducts.length > 10 && <p className="text-xs text-charcoal-muted text-center py-1.5 bg-canvas font-medium border-t border-stroke">... and {parsedProducts.length - 10} more rows</p>}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-stroke bg-canvas flex gap-2.5 flex-shrink-0">
              <button onClick={onClose} disabled={isImporting} className="flex-1 py-2 px-3 bg-white border border-stroke text-charcoal rounded-lg hover:bg-canvas-alt text-xs font-semibold transition-colors">Cancel</button>
              <ActionButton onClick={handleImport} disabled={!parsedProducts || !mode || isImporting} className="flex-1 py-2 px-3 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 text-xs font-semibold transition-colors shadow-xs">
                {isImporting ? 'Importing...' : `Import ${parsedProducts ? parsedProducts.length : ''} Products`}
              </ActionButton>
            </div>
          </>
        )}
      </div>

      {/* Secret Password Modal */}
      {showSecretModal && (
        <Dialog onClose={() => { setShowSecretModal(false); setSecretPassword(''); setSecretError(''); }} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[60] p-4">
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-sm shadow-xl border border-stroke">
            <DialogHeader className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-charcoal">Security Confirmation</h3>
                <p className="text-[11px] text-charcoal-muted mt-0.5">HOST secret password required to save changes</p>
              </div>
              <button aria-label="Close dialog" onClick={() => { setShowSecretModal(false); setSecretPassword(''); setSecretError(''); }} className="w-7 h-7 rounded-lg bg-canvas-alt hover:bg-brand-light hover:text-brand text-charcoal-muted flex items-center justify-center transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </DialogHeader>
            <div className="mb-1">
              <label htmlFor="field-brandproductimportmodal-25246" className="block text-xs font-medium text-charcoal mb-1.5">Secret Password <span className="text-brand">*</span></label>
              <input  id="field-brandproductimportmodal-25246"
                ref={secretInputRef}
                type="password"
                value={secretPassword}
                onChange={e => { setSecretPassword(e.target.value); setSecretError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleConfirmSave()}
                placeholder="Enter your secret password"
                className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
              />
            </div>
            {secretError && <p className="text-xs text-brand bg-brand-light border border-brand/30 rounded-lg px-3 py-2 mb-3 font-semibold">{secretError}</p>}
            <div className="flex gap-2.5 mt-4">
              <button onClick={() => { setShowSecretModal(false); setSecretPassword(''); setSecretError(''); }} disabled={isSaving} className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs font-semibold transition-colors">Cancel</button>
              <ActionButton onClick={handleConfirmSave} disabled={!secretPassword.trim() || isSaving} className="flex-1 py-2 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50 text-xs font-semibold transition-colors shadow-xs">
                {isSaving ? 'Saving...' : 'Confirm & Save'}
              </ActionButton>
            </div>
          </div>
        </Dialog>
      )}
    </Dialog>
  );
};

export default BrandProductImportModal;
