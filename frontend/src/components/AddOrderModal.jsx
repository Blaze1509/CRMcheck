import { ActionButton } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect, useRef } from 'react';
import useOrderStore from '../store/orderStore';
import useAuthStore from '../store/authStore';
import useBrandStore from '../store/brandStore';
import useLocationStore from '../store/locationStore';
import useClickOutside from '../hooks/useClickOutside';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';

const CALLED_BY_ROLES = ['HOST', 'ACCOUNTANT', 'SALES_ADMIN'];

const AddOrderModal = ({ onClose }) => {
  const [step, setStep] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedFirm, setSelectedFirm] = useState(null);
  const [orderRemark, setOrderRemark] = useState('');
  const [calledBy, setCalledBy] = useState('');
  const [brandName, setBrandName] = useState('');
  const [dispatchFrom, setDispatchFrom] = useState([]);
  const [dispatchDropdownOpen, setDispatchDropdownOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmCall] = useState(null);

  // Brand product table state
  const [brandProducts, setBrandProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [orderItems, setOrderItems] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const dispatchDropdownRef = useRef(null);
  const { createOrder } = useOrderStore();
  const { user, users, fetchUsers } = useAuthStore();
  const { brands, fetchBrands } = useBrandStore();
  const { locations, fetchLocations } = useLocationStore();
  const modalRef = useClickOutside(confirmCall ? () => {} : onClose);
  const searchTimeout = useRef(null);
  const searchController = useRef(null);
  const searchSequence = useRef(0);
  useEffect(() => () => {
    clearTimeout(searchTimeout.current);
    searchSequence.current++;
    searchController.current?.abort();
  }, []);

  useEffect(() => {
    if (!dispatchDropdownOpen) return;
    const handler = (e) => {
      if (dispatchDropdownRef.current && !dispatchDropdownRef.current.contains(e.target)) {
        setDispatchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dispatchDropdownOpen]);

  const canSetCalledBy = CALLED_BY_ROLES.includes(user?.role);

  useEffect(() => {
    if (canSetCalledBy) fetchUsers();
    fetchBrands();
    fetchLocations();
  }, [canSetCalledBy, fetchUsers, fetchBrands, fetchLocations]);

  useEffect(() => {
    const controller = new AbortController();
    setBrandProducts([]);
    setOrderItems([]);
    setProductSearch('');
    if (!brandName) { setLoadingProducts(false); return () => controller.abort(); }
    setLoadingProducts(true);
    apiClient.get(`/brands/${encodeURIComponent(brandName)}/products`, { signal: controller.signal })
      .then(response => { if (!controller.signal.aborted) setBrandProducts(response.data); })
      .catch(error => {
        if (!controller.signal.aborted) {
          console.error('Failed to fetch brand products:', error);
          toast.error('Failed to fetch brand products');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoadingProducts(false); });
    return () => controller.abort();
  }, [brandName]);

  const hasProducts = brandProducts.length > 0;

  const filteredProducts = productSearch.trim()
    ? brandProducts.filter(p => {
        const q = productSearch.toLowerCase();
        return p.code.toLowerCase().includes(q) || p.configuration.toLowerCase().includes(q);
      })
    : brandProducts;

  const addItem = (product) => {
    if (orderItems.find(i => i.code === product.code)) return;
    setOrderItems(prev => [...prev, { code: product.code, configuration: product.configuration, price: '', qty: 1 }]);
    setProductSearch('');
  };

  const removeItem = (code) => setOrderItems(prev => prev.filter(i => i.code !== code));

  const updateItem = (code, field, value) => {
    setOrderItems(prev => prev.map(i => i.code === code ? { ...i, [field]: value } : i));
  };

  const grandTotal = orderItems.reduce((sum, i) => {
    const price = parseFloat(i.price) || 0;
    const qty = parseInt(i.qty) || 0;
    return sum + price * qty;
  }, 0);

  const isTableValid = orderItems.length > 0 && orderItems.every(i => parseFloat(i.price) > 0 && parseInt(i.qty) > 0);

  const buildTableRemark = () => JSON.stringify({
    type: 'table',
    items: orderItems.map(i => ({
      code: i.code,
      configuration: i.configuration,
      price: parseFloat(i.price),
      qty: parseInt(i.qty),
      total: parseFloat(i.price) * parseInt(i.qty)
    })),
    grandTotal
  });

  const handleSearchChange = (e) => {
    const val = e.target.value;
    const sequence = ++searchSequence.current;
    setSearchQuery(val);
    setSelectedFirm(null);
    clearTimeout(searchTimeout.current);
    searchController.current?.abort();
    setSearching(false);
    if (!val.trim()) { setSearchResults([]); return; }
    searchTimeout.current = setTimeout(async () => {
      const controller = new AbortController();
      searchController.current = controller;
      setSearching(true);
      try {
        const response = await apiClient.get('/sales-entries/search', { params: { q: val.trim() }, signal: controller.signal });
        if (sequence === searchSequence.current && !controller.signal.aborted) setSearchResults(response.data);
      } catch {
        if (sequence === searchSequence.current && !controller.signal.aborted) {
          setSearchResults([]);
          toast.error('Failed to search firms');
        }
      } finally {
        if (sequence === searchSequence.current && !controller.signal.aborted) setSearching(false);
      }
    }, 350);
  };

  const handleSelectFirm = (firm) => {
    searchSequence.current++;
    clearTimeout(searchTimeout.current);
    searchController.current?.abort();
    setSearching(false);
    setSelectedFirm(firm);
    setSearchQuery(firm.firmName);
    setSearchResults([]);
  };

  const handleNext = () => {
    if (!selectedFirm) return;
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
    setOrderRemark('');
    setCalledBy('');
    setBrandName('');
    setDispatchFrom([]);
    setDispatchDropdownOpen(false);
    setBrandProducts([]);
    setOrderItems([]);
    setProductSearch('');
  };

  const toggleDispatchLocation = (name) => {
    setDispatchFrom(prev => prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]);
  };

  const handleConfirm = async () => {
    const finalRemark = hasProducts ? (isTableValid ? buildTableRemark() : '') : orderRemark.trim();
    if (!finalRemark || !brandName || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await createOrder({
        salesEntryId: selectedFirm.id,
        orderRemark: finalRemark,
        brandName,
        calledBy: canSetCalledBy && calledBy ? calledBy : undefined,
        dispatchFrom: dispatchFrom.join(',')
      });
      onClose();
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 animate-in fade-in duration-150">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-2xl shadow-2xl border border-stroke flex flex-col max-h-[95vh] sm:max-h-[90vh]">
        {/* Header */}
        <DialogHeader className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-stroke bg-canvas">
          <div>
            {step === 1 ? (
              <>
                <span className="inline-block text-brand text-[10px] font-bold uppercase tracking-wider bg-brand-light px-2.5 py-0.5 rounded-md mb-1 border border-brand/20">
                  STEP 1 OF 2
                </span>
                <h3 className="text-base sm:text-lg font-bold text-charcoal">Search Customer / Firm</h3>
              </>
            ) : (
              <>
                <span className="inline-block text-brand text-[10px] font-bold uppercase tracking-wider bg-brand-light px-2.5 py-0.5 rounded-md mb-1 border border-brand/20">
                  STEP 2 OF 2 • ORDER SPECIFICATIONS
                </span>
                <h3 className="text-base sm:text-lg font-bold text-charcoal truncate max-w-[200px] sm:max-w-none">{selectedFirm?.firmName}</h3>
                <p className="text-xs text-charcoal-muted mt-0.5 truncate max-w-lg">
                  {[selectedFirm?.gstNo, selectedFirm?.city && selectedFirm?.area ? `${selectedFirm.city} · ${selectedFirm.area}` : selectedFirm?.city].filter(Boolean).join(' · ')}
                </p>
              </>
            )}
          </div>
          <button aria-label="Close dialog"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white text-gray-500 hover:text-charcoal hover:bg-gray-100 flex items-center justify-center text-sm transition-colors border border-gray-200"
          >
            ✕
          </button>
        </DialogHeader>

        <div className="p-3 sm:p-6 overflow-y-auto flex-1 space-y-3 sm:space-y-4">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Search Firm Name, Phone, or GST Number
                </label>
                <div className="relative">
                  <input aria-label="Type at least 2 characters..."
                    type="text"
                    value={searchQuery}
                    onChange={handleSearchChange}
                    placeholder="Type at least 2 characters..."
                    autoFocus
                    className="w-full px-4 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all"
                  />
                  {searching && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="animate-spin h-4 w-4 border-2 border-brand border-t-transparent rounded-full"></div>
                    </div>
                  )}
                </div>

                {searchResults.length > 0 && (
                  <div className="crm-panel mt-2 border border-stroke rounded-lg shadow-lg max-h-60 overflow-y-auto bg-white divide-y divide-stroke">
                    {searchResults.map(firm => (
                      <button
                        key={firm.id}
                        onClick={() => handleSelectFirm(firm)}
                        className="w-full text-left px-4 py-3 hover:bg-brand-light/20 transition-colors"
                      >
                        <div className="font-bold text-sm text-charcoal">{firm.firmName}</div>
                        <div className="text-xs text-charcoal-muted mt-0.5">
                          {firm.city}{firm.area ? ` · ${firm.area}` : ''} · {firm.contactPerson1Number}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchQuery.trim() && !searching && searchResults.length === 0 && !selectedFirm && (
                  <p className="mt-2 text-xs text-charcoal-muted">No records matching "{searchQuery}"</p>
                )}
              </div>

              {selectedFirm && (
                <div className="bg-canvas border border-brand/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-brand bg-brand-light px-2 py-0.5 rounded-md">
                      Selected Target Firm
                    </span>
                  </div>
                  <p className="font-bold text-charcoal text-base mb-2">{selectedFirm.firmName}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-charcoal-muted">
                    {selectedFirm.gstNo && <span><strong className="text-charcoal">GST:</strong> {selectedFirm.gstNo}</span>}
                    {selectedFirm.panNo && <span><strong className="text-charcoal">PAN:</strong> {selectedFirm.panNo}</span>}
                    {(selectedFirm.city || selectedFirm.area) && <span><strong className="text-charcoal">Location:</strong> {selectedFirm.city}{selectedFirm.area ? ` · ${selectedFirm.area}` : ''}</span>}
                    {selectedFirm.contactPerson1Name && (
                      <span><strong className="text-charcoal">Contact:</strong> {selectedFirm.contactPerson1Name} ({selectedFirm.contactPerson1Number})</span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-stroke">
                <button
                  onClick={onClose}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleNext}
                  disabled={!selectedFirm}
                  className={`flex-1 py-2 rounded-lg font-bold text-xs uppercase tracking-wider shadow-xs transition-all ${
                    !selectedFirm
                      ? 'bg-stroke text-gray-500 cursor-not-allowed'
                      : 'bg-brand hover:bg-brand-dark text-white'
                  }`}
                >
                  Next Step →
                </button>
              </div>
            </div>
          )}

          {step === 2 && selectedFirm && (
            <div className="space-y-4">
              {/* Brand */}
              <div>
                <label htmlFor="field-addordermodal-14353" className="block text-xs font-medium text-charcoal mb-1.5">
                  Brand <span className="text-brand">*</span>
                </label>
                <select  id="field-addordermodal-14353"
                  value={brandName}
                  onChange={e => setBrandName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all font-semibold"
                  required
                >
                  <option value="">— Select brand —</option>
                  {brands.map(b => (
                    <option key={b.id} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>

              {/* Order Items */}
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Order Items <span className="text-brand">*</span>
                </label>

                {loadingProducts ? (
                  <div className="flex items-center gap-2 text-xs text-charcoal-muted py-3">
                    <div className="animate-spin h-4 w-4 border-2 border-brand border-t-transparent rounded-full"></div>
                    Loading brand catalog...
                  </div>
                ) : hasProducts ? (
                  <div className="space-y-2">
                    <input aria-label="Filter product codes or configuration..."
                      type="text"
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                      placeholder="Filter product codes or configuration..."
                      className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs text-charcoal focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all"
                    />

                    <div className="border border-stroke rounded-lg overflow-hidden shadow-xs">
                      {/* Desktop table */}
                      <div className="hidden sm:block max-h-64 overflow-y-auto">
                        <table className="crm-table min-w-full text-xs divide-y divide-stroke">
                          <thead className="bg-canvas-alt">
                            <tr>
                              <th scope="col" className="px-3 py-2 text-left font-semibold text-[11px] text-gray-600 border-b border-stroke hover:bg-gray-100">Code</th>
                              <th scope="col" className="px-3 py-2 text-left font-semibold text-[11px] text-gray-600 border-b border-stroke hover:bg-gray-100">Configuration</th>
                              <th scope="col" className="px-3 py-2 text-right font-semibold text-[11px] text-gray-600 border-b border-stroke hover:bg-gray-100">Price (₹)</th>
                              <th scope="col" className="px-3 py-2 text-right font-semibold text-[11px] text-gray-600 border-b border-stroke hover:bg-gray-100">Qty</th>
                              <th scope="col" className="px-3 py-2 text-right font-semibold text-[11px] text-gray-600 border-b border-stroke hover:bg-gray-100">Total</th>
                              <th scope="col" className="px-3 py-2 text-gray-600 border-b border-stroke hover:bg-gray-100"></th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-stroke">
                            {filteredProducts.map((p) => {
                              const added = orderItems.find(i => i.code === p.code);
                              const price = added ? parseFloat(added.price) || 0 : 0;
                              const qty = added ? parseInt(added.qty) || 0 : 0;
                              const total = price * qty;
                              return (
                                <tr key={p.code} className={added ? 'bg-brand-light/20' : 'hover:bg-canvas'}>
                                  <td className="px-3 py-2 font-bold text-charcoal whitespace-nowrap">{p.code}</td>
                                  <td className="px-3 py-2 text-charcoal-muted max-w-[120px] truncate">{p.configuration}</td>
                                  <td className="px-3 py-2 text-right">
                                    {added ? (
                                      <input aria-label={`Price for ${p.code}`} type="number" min="0" value={added.price} onChange={e => updateItem(p.code, 'price', e.target.value)} placeholder="0"
                                        className="w-20 px-2 py-1 bg-white border border-stroke rounded-md text-xs text-right focus:ring-1 focus:ring-brand" />
                                    ) : <span className="text-gray-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    {added ? (
                                      <input aria-label={`Quantity for ${p.code}`} type="number" min="1" value={added.qty} onChange={e => updateItem(p.code, 'qty', e.target.value)}
                                        className="w-14 px-2 py-1 bg-white border border-stroke rounded-md text-xs text-right focus:ring-1 focus:ring-brand" />
                                    ) : <span className="text-gray-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-right font-bold text-charcoal whitespace-nowrap">
                                    {added && total > 0 ? `₹${total.toLocaleString('en-IN')}` : <span className="text-gray-500">—</span>}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {added ? (
                                      <button aria-label="Remove item" type="button" onClick={() => removeItem(p.code)} className="text-brand hover:text-brand-dark font-bold text-sm leading-none p-1">✕</button>
                                    ) : (
                                      <button type="button" onClick={() => addItem(p)} className="text-charcoal hover:text-brand font-bold text-base leading-none p-1">+</button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile card list */}
                      <div className="sm:hidden max-h-60 overflow-y-auto divide-y divide-stroke">
                        {filteredProducts.map((p) => {
                          const added = orderItems.find(i => i.code === p.code);
                          const price = added ? parseFloat(added.price) || 0 : 0;
                          const qty = added ? parseInt(added.qty) || 0 : 0;
                          const total = price * qty;
                          return (
                            <div key={p.code} className={`px-3 py-2.5 ${added ? 'bg-brand-light/20' : 'bg-white'}`}>
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="font-bold text-xs text-charcoal">{p.code}</span>
                                  <p className="text-[11px] text-charcoal-muted truncate">{p.configuration}</p>
                                </div>
                                {added ? (
                                  <button aria-label="Remove item" type="button" onClick={() => removeItem(p.code)} className="text-brand font-bold text-sm p-1 flex-shrink-0">✕</button>
                                ) : (
                                  <button type="button" onClick={() => addItem(p)} className="text-charcoal hover:text-brand font-bold text-lg p-1 flex-shrink-0">+</button>
                                )}
                              </div>
                              {added && (
                                <div className="flex items-center gap-2 mt-2">
                                  <div className="flex items-center gap-1 flex-1">
                                    <span className="text-[10px] text-charcoal-muted uppercase font-bold">₹</span>
                                    <input aria-label="Price" type="number" min="0" value={added.price} onChange={e => updateItem(p.code, 'price', e.target.value)} placeholder="Price"
                                      className="flex-1 min-w-0 px-2 py-1 bg-white border border-stroke rounded-md text-xs text-right focus:ring-1 focus:ring-brand" />
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] text-charcoal-muted uppercase font-bold">Qty</span>
                                    <input aria-label={`Quantity for ${p.code}`} type="number" min="1" value={added.qty} onChange={e => updateItem(p.code, 'qty', e.target.value)}
                                      className="w-14 px-2 py-1 bg-white border border-stroke rounded-md text-xs text-right focus:ring-1 focus:ring-brand" />
                                  </div>
                                  <span className="text-xs font-bold text-brand whitespace-nowrap">
                                    {total > 0 ? `₹${total.toLocaleString('en-IN')}` : '—'}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="bg-canvas border-t border-stroke px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-charcoal-muted">
                          {orderItems.length} item{orderItems.length !== 1 ? 's' : ''} selected
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-brand">Grand Total: ₹{grandTotal.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <textarea aria-label="Enter order descriptions and quantities..."
                    value={orderRemark}
                    onChange={e => setOrderRemark(e.target.value)}
                    rows={4}
                    placeholder="Enter order descriptions and quantities..."
                    autoFocus
                    className="w-full px-4 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all"
                  />
                )}
              </div>

              {/* Called By */}
              {canSetCalledBy && (
                <div>
                  <label htmlFor="field-addordermodal-25049" className="block text-xs font-medium text-charcoal mb-1.5">
                    Order Caller <span className="text-charcoal-muted text-xs font-normal">(optional)</span>
                  </label>
                  <select  id="field-addordermodal-25049"
                    value={calledBy}
                    onChange={e => setCalledBy(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand transition-all"
                  >
                    <option value="">— Select staff member —</option>
                    {users.filter(u => !['ADMIN', 'ENGINEER'].includes(u.role)).map(u => (
                      <option key={u.id} value={u.username}>
                        {u.username} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Dispatch From */}
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Dispatch Hubs <span className="text-brand">*</span>
                </label>
                {locations.length === 0 ? (
                  <p className="text-xs text-charcoal-muted italic">No dispatch hubs available. Add in Settings → Locations.</p>
                ) : (
                  <div className="border border-stroke rounded-lg overflow-hidden divide-y divide-stroke">
                    {locations.map(loc => {
                      const selected = dispatchFrom.includes(loc.name);
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => toggleDispatchLocation(loc.name)}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-xs text-left transition-colors ${
                            selected ? 'bg-brand-light/40 font-bold text-brand' : 'bg-white hover:bg-canvas text-charcoal'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 ${
                            selected ? 'border-brand bg-brand text-white' : 'border-stroke'
                          }`}>
                            {selected && '✓'}
                          </span>
                          <span className="flex items-center gap-1.5 font-medium">
                            <svg className="w-3.5 h-3.5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            {loc.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4 border-t border-stroke">
                <button
                  onClick={handleBack}
                  disabled={isSubmitting}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas text-xs font-bold transition-colors"
                >
                  ← Back
                </button>
                <ActionButton
                  onClick={handleConfirm}
                  disabled={(hasProducts ? !isTableValid : !orderRemark.trim()) || !brandName || dispatchFrom.length === 0 || isSubmitting}
                  className="flex-1 bg-brand hover:bg-brand-dark text-white py-2 rounded-lg font-bold text-xs shadow-xs transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Order'}
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
};

export default AddOrderModal;
