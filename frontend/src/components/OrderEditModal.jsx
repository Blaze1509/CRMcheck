import { ActionButton, ActionForm } from './AsyncAction';
import Dialog, { DialogHeader } from './Dialog';
import React, { useState, useEffect, useId } from 'react';
import useOrderStore from '../store/orderStore';
import useAuthStore from '../store/authStore';
import useBrandStore from '../store/brandStore';
import useLocationStore from '../store/locationStore';
import useClickOutside from '../hooks/useClickOutside';
import apiClient from '../api/apiClient';
import { parseOrderRemark } from './OrderRemarkDisplay';

const money = value => `₹${(Number(value) || 0).toLocaleString('en-IN')}`;
const lineTotal = item => (parseFloat(item.price) || 0) * (parseInt(item.qty, 10) || 0);
const inputClass = 'w-full px-3 py-2 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all';

// Items of a table order, shown like the add-order catalog: the order's items first (price and quantity editable,
// x removes), then every other product of the brand's catalog with a + to add it. The filter narrows both.
function EditableItems({ items, onChange, brandName, disabled }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setProducts([]);
    if (!brandName) return () => controller.abort();
    setLoading(true);
    apiClient.get(`/brands/${encodeURIComponent(brandName)}/products`, { signal: controller.signal })
      .then(response => { if (!controller.signal.aborted) setProducts(response.data); })
      .catch(error => { if (!controller.signal.aborted) console.error('Failed to fetch brand products:', error); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [brandName]);

  const query = search.trim().toLowerCase();
  const matches = row => !query || row.code.toLowerCase().includes(query) || (row.configuration || '').toLowerCase().includes(query);
  const available = products.filter(p => !items.some(i => i.code === p.code));
  const update = (code, field, value) => onChange(items.map(item => (item.code === code ? { ...item, [field]: value } : item)));
  const remove = code => onChange(items.filter(item => item.code !== code));
  const add = product => onChange([...items, { code: product.code, configuration: product.configuration, price: '', qty: '1' }]);
  const grandTotal = items.reduce((sum, item) => sum + lineTotal(item), 0);
  const shownItems = items.filter(matches);
  const shownProducts = available.filter(matches);

  return (
    <div className="oe-items">
      <input type="search" value={search} onChange={e => setSearch(e.target.value)} disabled={disabled}
        placeholder="Filter product codes or configuration…" aria-label="Filter product codes or configuration" className={inputClass} />
      <div className="oe-items-table">
        <table>
          <thead>
            <tr><th scope="col">Code</th><th scope="col">Configuration</th><th scope="col" className="is-num">Price (₹)</th><th scope="col" className="is-num">Qty</th><th scope="col" className="is-num">Total</th><th scope="col"><span className="sr-only">Add or remove</span></th></tr>
          </thead>
          <tbody>
            {shownItems.map(item => {
              const priceInvalid = !(parseFloat(item.price) > 0);
              const qtyInvalid = !(parseInt(item.qty, 10) > 0);
              return (
                <tr key={item.code} className="is-added">
                  <td className="oe-items-code">{item.code}</td>
                  <td className="oe-items-config">{item.configuration || '—'}</td>
                  <td className="is-num">
                    <input type="number" inputMode="decimal" min="0.01" step="0.01" value={item.price} disabled={disabled} placeholder="0"
                      aria-label={`Price for ${item.code}`} aria-invalid={priceInvalid}
                      onChange={e => update(item.code, 'price', e.target.value)} className="oe-num-input" />
                  </td>
                  <td className="is-num">
                    <input type="number" inputMode="numeric" min="1" step="1" value={item.qty} disabled={disabled}
                      aria-label={`Quantity for ${item.code}`} aria-invalid={qtyInvalid}
                      onChange={e => update(item.code, 'qty', e.target.value)} className="oe-num-input oe-num-input--qty" />
                  </td>
                  <td className="is-num oe-items-total">{money(lineTotal(item))}</td>
                  <td className="oe-items-action">
                    <button type="button" onClick={() => remove(item.code)} disabled={disabled} aria-label={`Remove ${item.code}`} title="Remove item" className="is-remove">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </td>
                </tr>
              );
            })}
            {shownProducts.map(product => (
              <tr key={product.code} className="is-available">
                <td className="oe-items-code">{product.code}</td>
                <td className="oe-items-config">{product.configuration || '—'}</td>
                <td className="is-num oe-items-blank">—</td>
                <td className="is-num oe-items-blank">—</td>
                <td className="is-num oe-items-blank">—</td>
                <td className="oe-items-action">
                  <button type="button" onClick={() => add(product)} disabled={disabled} aria-label={`Add ${product.code}`} title="Add item" className="is-add">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M12 5v14M5 12h14" /></svg>
                  </button>
                </td>
              </tr>
            ))}
            {loading && <tr><td colSpan={6} className="oe-items-empty">Loading brand catalog…</td></tr>}
            {!loading && shownItems.length === 0 && shownProducts.length === 0 && (
              <tr><td colSpan={6} className="oe-items-empty">{query ? 'No product matches this filter.' : brandName ? 'This brand has no catalog products.' : 'Select a brand to see its products.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="oe-items-summary">
        <span>{items.length} item{items.length === 1 ? '' : 's'} selected</span>
        <strong>Grand total {money(grandTotal)}</strong>
      </div>
    </div>
  );
}

const OrderEditModal = ({ order, onClose }) => {
  const ids = useId();
  const tableRemark = parseOrderRemark(order.orderRemark);
  const isTableRemark = !!tableRemark;
  const [orderRemark, setOrderRemark] = useState(isTableRemark ? '' : (order.orderRemark || ''));
  const [items, setItems] = useState(() => (tableRemark?.items || []).map(item => ({
    code: item.code, configuration: item.configuration, price: String(item.price ?? ''), qty: String(item.qty ?? 1),
  })));
  const [calledBy, setCalledBy] = useState(order.calledBy || '');
  const [brandName, setBrandName] = useState(order.brandName || '');
  const [dispatchFrom, setDispatchFrom] = useState(order.dispatchFrom ? order.dispatchFrom.split(',').map(s => s.trim()).filter(Boolean) : []);
  const [dispatchDropdownOpen, setDispatchDropdownOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { updateOrder } = useOrderStore();
  const { users } = useAuthStore();
  const { brands, fetchBrands } = useBrandStore();
  const { locations, fetchLocations } = useLocationStore();
  const modalRef = useClickOutside(onClose);

  useEffect(() => { fetchBrands(); fetchLocations(); }, [fetchBrands, fetchLocations]);

  const toggleLocation = (name) => setDispatchFrom(prev => (prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]));

  const itemsValid = items.length > 0 && items.every(item => parseFloat(item.price) > 0 && parseInt(item.qty, 10) > 0);
  const remarkValid = isTableRemark ? itemsValid : orderRemark.trim().length > 0;
  const canSave = remarkValid && brandName && dispatchFrom.length > 0 && !isSubmitting;

  const buildRemark = () => {
    if (!isTableRemark) return orderRemark.trim();
    const rows = items.map(item => {
      const price = parseFloat(item.price);
      const qty = parseInt(item.qty, 10);
      return { code: item.code, configuration: item.configuration, price, qty, total: price * qty };
    });
    return JSON.stringify({ ...tableRemark, type: 'table', items: rows, grandTotal: rows.reduce((sum, row) => sum + row.total, 0) });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    setIsSubmitting(true);
    try {
      await updateOrder(order.id, { orderRemark: buildRemark(), calledBy: calledBy || null, brandName, dispatchFrom: dispatchFrom.join(',') });
      onClose();
    } catch {
      setIsSubmitting(false);
    }
  };

  const firm = order.salesEntry || {};

  return (
    <Dialog onClose={onClose} className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div ref={modalRef} className="crm-dialog-surface crm-panel bg-white w-full max-w-3xl max-h-[90vh] border border-stroke overflow-hidden flex flex-col">
        <DialogHeader>
          <div>
            <h2>Edit order #{order.id}</h2>
            <p className="mt-0.5 text-sm">{[firm.firmName, firm.city].filter(Boolean).join(' · ')}</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="w-8 h-8 rounded-lg bg-canvas-alt hover:bg-brand-light flex items-center justify-center transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </DialogHeader>

        <ActionForm onSubmit={handleSubmit} className="crm-dialog-form overflow-y-auto flex-1"><div className="crm-dialog-form-body oe-body">
          <div className="oe-grid">
            <div>
              <label htmlFor={`${ids}-brand`} className="oe-label">Brand <span className="text-brand">*</span></label>
              <select id={`${ids}-brand`} value={brandName} onChange={e => setBrandName(e.target.value)} className={inputClass} required disabled={isSubmitting}>
                <option value="">Select brand</option>
                {brandName && !brands.some(b => b.name === brandName) && <option value={brandName}>{brandName}</option>}
                {brands.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor={`${ids}-caller`} className="oe-label">Called by <span className="oe-optional">optional</span></label>
              <select id={`${ids}-caller`} value={calledBy} onChange={e => setCalledBy(e.target.value)} className={inputClass} disabled={isSubmitting}>
                <option value="">Select user</option>
                {calledBy && !users.some(u => u.username === calledBy) && <option value={calledBy}>{calledBy}</option>}
                {users.filter(u => !['ADMIN', 'ENGINEER'].includes(u.role)).map(u => (
                  <option key={u.id} value={u.username}>{u.username} ({u.role})</option>
                ))}
              </select>
            </div>

            <div className="relative oe-grid-wide">
              <span id={`${ids}-dispatch`} className="oe-label">Dispatch from <span className="text-brand">*</span></span>
              <button type="button" aria-labelledby={`${ids}-dispatch`} aria-expanded={dispatchDropdownOpen} disabled={isSubmitting}
                onClick={() => setDispatchDropdownOpen(open => !open)}
                className={`${inputClass} flex items-center justify-between text-left ${dispatchFrom.length === 0 ? 'text-gray-400' : 'font-medium'}`}>
                <span className="truncate">{dispatchFrom.length === 0 ? 'Select locations' : dispatchFrom.join(', ')}</span>
                <svg className={`w-4 h-4 ml-2 flex-shrink-0 text-charcoal-muted transition-transform ${dispatchDropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
              </button>
              {dispatchDropdownOpen && (
                <div className="crm-panel absolute z-10 mt-1 w-full bg-white border border-stroke rounded-lg shadow-xl overflow-hidden py-1">
                  {locations.map(loc => {
                    const selected = dispatchFrom.includes(loc.name);
                    return (
                      <button key={loc.id} type="button" onClick={() => toggleLocation(loc.name)} aria-pressed={selected}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-canvas text-sm text-left transition-colors">
                        <span className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${selected ? 'border-brand bg-brand' : 'border-gray-300'}`}>
                          {selected && <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 8" aria-hidden="true"><path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                        </span>
                        <span className={selected ? 'font-semibold text-charcoal' : 'text-charcoal'}>{loc.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {dispatchFrom.length === 0 && <p className="oe-hint oe-hint--error">Select at least one dispatch location.</p>}
            </div>
          </div>

          <section className="oe-section">
            <h3 className="oe-label">Order items <span className="text-brand">*</span></h3>
            {isTableRemark ? (
              <>
                <EditableItems items={items} onChange={setItems} brandName={brandName} disabled={isSubmitting} />
                {!itemsValid && <p className="oe-hint oe-hint--error">{items.length === 0 ? 'Add at least one item.' : 'Every item needs a price above 0 and a quantity of at least 1.'}</p>}
              </>
            ) : (
              <textarea aria-label="Order remark" value={orderRemark} onChange={e => setOrderRemark(e.target.value)} rows={4} disabled={isSubmitting}
                className={`${inputClass} placeholder:text-gray-400`} placeholder="Describe the order" required />
            )}
          </section>
        </div><div className="crm-dialog-form-footer"><div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isSubmitting} className="cf-btn cf-btn--ghost">Cancel</button>
          <ActionButton type="submit" busy={isSubmitting} disabled={!canSave} className="cf-btn cf-btn--primary">
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </ActionButton>
        </div></div></ActionForm>
      </div>
    </Dialog>
  );
};

export default OrderEditModal;
