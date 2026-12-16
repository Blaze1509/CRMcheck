import { SettingsFrame } from '../components/RecordWorkspace';
import { PageHeader } from '../components/WorkspaceUI';
import Dialog, { DialogHeader } from '../components/Dialog';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import useBrandStore from '../store/brandStore';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import useClickOutside from '../hooks/useClickOutside';
import apiClient from '../api/apiClient';
import BrandProductImportModal from '../components/BrandProductImportModal';

const BrandSettings = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { brands, fetchBrands, addBrand, updateBrand, deleteBrand } = useBrandStore();
  useRealtimeRefresh(() => fetchBrands({ force: true }));

  const [importingBrand, setImportingBrand] = useState(null);

  // Action secret modal
  const [showActionSecret, setShowActionSecret] = useState(false);
  const [actionPassword, setActionPassword] = useState('');
  const [pendingAction, setPendingAction] = useState(null); // { type, data }
  const [isConfirming, setIsConfirming] = useState(false);

  // Add/Edit modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [editingBrand, setEditingBrand] = useState(null);
  const [editBrandName, setEditBrandName] = useState('');

  const addModalRef = useClickOutside(() => { setShowAddModal(false); setNewBrandName(''); });
  const editModalRef = useClickOutside(() => { setShowEditModal(false); setEditingBrand(null); setEditBrandName(''); });
  const actionRef = useClickOutside(() => {
    setShowActionSecret(false);
    setActionPassword('');
    setPendingAction(null);
    setIsConfirming(false);
  });

  useEffect(() => {
    fetchBrands();
  }, [fetchBrands]);

  const openAdd = () => { setNewBrandName(''); setShowAddModal(true); };
  const openEdit = (brand) => { setEditingBrand(brand); setEditBrandName(brand.name); setShowEditModal(true); };

  const submitAdd = (e) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;
    setShowAddModal(false);
    setPendingAction({ type: 'add', data: { name: newBrandName.trim() } });
    setShowActionSecret(true);
  };

  const submitEdit = (e) => {
    e.preventDefault();
    if (!editBrandName.trim() || !editingBrand) return;
    setShowEditModal(false);
    setPendingAction({ type: 'edit', data: { id: editingBrand.id, name: editBrandName.trim() } });
    setShowActionSecret(true);
  };

  const confirmDelete = (brand) => {
    if (!confirm(`Delete brand "${brand.name}"? Users assigned to this brand will still have it in their JWT until they re-login.`)) return;
    setPendingAction({ type: 'delete', data: { id: brand.id } });
    setShowActionSecret(true);
  };

  const executeAction = async () => {
    if (!actionPassword.trim() || isConfirming) return;
    setIsConfirming(true);
    try {
      if (pendingAction.type === 'add') {
        await addBrand(pendingAction.data.name, actionPassword);
      } else if (pendingAction.type === 'edit') {
        await updateBrand(pendingAction.data.id, pendingAction.data.name, actionPassword);
      } else if (pendingAction.type === 'delete') {
        const result = await deleteBrand(pendingAction.data.id, actionPassword);
        if (result?.warning) alert(`⚠️ ${result.warning}`);
      }
      setShowActionSecret(false);
      setActionPassword('');
      setPendingAction(null);
    } catch (err) {
      const msg = err?.response?.data?.error || 'Action failed';
      if (msg.includes('Invalid secret')) {
        setShowActionSecret(false);
        setActionPassword('');
        alert('Invalid secret password. Please try again.');
        setShowActionSecret(true);
      }
    } finally {
      setIsConfirming(false);
    }
  };

  if (user?.role !== 'HOST') {
    return (
      <div className="max-w-5xl mx-auto px-2 sm:px-4 py-4">
        <div className="bg-brand-light border border-brand/30 text-brand px-4 py-3 rounded-lg flex items-center gap-3">
          <span className="font-semibold text-xs sm:text-sm">Access denied. Only HOST users can manage brands.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="crm-page ">
      {/* Header */}
      <PageHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="inline-block text-brand text-[11px] font-bold uppercase tracking-widest bg-brand-light px-2.5 py-1 rounded-md mb-2 border border-brand/20">
            COMPANY PARTNERS
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-charcoal">Brand Settings</h1>
          <p className="text-charcoal-muted text-xs sm:text-sm mt-1">Manage partner brands and their product catalogs.</p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all w-full sm:w-auto"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          Add Brand
        </button>
      </PageHeader>

      <SettingsFrame><div className="crm-settings-register"><div className="crm-panel bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        {/* Mobile View */}
        <div className="lg:hidden divide-y divide-stroke">
          {brands.length === 0 ? (
            <div className="p-8 text-center text-charcoal-muted">
              <p className="text-sm font-semibold text-charcoal">No brands found</p>
              <p className="text-xs text-charcoal-muted mt-1">Add your first brand partnership!</p>
            </div>
          ) : (
            brands.map((brand, index) => (
              <div key={brand.id} className="p-4 hover:bg-canvas transition-colors">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[11px] font-bold text-brand bg-brand-light px-2 py-0.5 rounded-md">#{index + 1}</span>
                  <span className="text-sm font-bold text-charcoal">{brand.name}</span>
                </div>
                <div className="text-xs text-charcoal-muted mb-3">
                  Created: {new Date(brand.createdAt).toLocaleDateString()}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(brand)} className="flex-1 bg-gray-100 text-charcoal py-1.5 rounded-md text-xs font-semibold hover:bg-gray-200 transition-colors">Edit</button>
                  <button onClick={() => setImportingBrand(brand)} className="flex-1 bg-blue-50 text-blue-700 border border-blue-200 py-1.5 rounded-md text-xs font-semibold hover:bg-blue-100 transition-colors">Products</button>
                  <button onClick={() => confirmDelete(brand)} className="flex-1 bg-red-50 text-red-700 border border-red-200 py-1.5 rounded-md text-xs font-semibold hover:bg-red-100 transition-colors">Delete</button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="crm-table min-w-full divide-y divide-stroke">
            <thead className="bg-canvas-alt">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold w-16 text-gray-600 border-b border-stroke hover:bg-gray-100">Sr.No</th>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Brand Name</th>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Created At</th>
                <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-canvas-alt">
              {brands.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-charcoal-muted">
                    <p className="text-sm font-semibold text-charcoal">No brands found</p>
                    <p className="text-xs text-charcoal-muted mt-1">Add your first brand partnership!</p>
                  </td>
                </tr>
              ) : (
                brands.map((brand, index) => (
                  <tr key={brand.id} className="hover:bg-canvas transition-colors">
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs font-semibold text-charcoal-muted">{index + 1}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="text-xs sm:text-sm font-bold text-charcoal">{brand.name}</span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">{new Date(brand.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-right text-xs">
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={() => openEdit(brand)} className="bg-gray-100 hover:bg-gray-200 text-charcoal px-3 py-1.5 rounded-md text-xs font-semibold transition-colors">Edit</button>
                        <button onClick={() => setImportingBrand(brand)} className="bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors">Products</button>
                        <button onClick={() => confirmDelete(brand)} className="bg-red-50 text-red-700 border border-red-200 px-3 py-1.5 rounded-md text-xs font-semibold hover:bg-red-100 transition-colors">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div></div></SettingsFrame>

      {importingBrand && (
        <BrandProductImportModal
          brand={importingBrand}
          onClose={() => setImportingBrand(null)}
        />
      )}

      {/* Add Modal */}
      {showAddModal && (
        <Dialog onClose={() => { setShowAddModal(false); setNewBrandName(''); }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={addModalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
            <DialogHeader className="flex items-center justify-between pb-3 mb-4 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Add New Brand</h2>
              <button aria-label="Close dialog"
                onClick={() => { setShowAddModal(false); setNewBrandName(''); }}
                className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            <form onSubmit={submitAdd} className="crm-dialog-form space-y-3.5"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-brandsettings-11706" className="block text-xs font-medium text-charcoal mb-1">Brand Name <span className="text-brand">*</span></label>
                <input  id="field-brandsettings-11706"
                  type="text"
                  value={newBrandName}
                  onChange={e => setNewBrandName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  placeholder="e.g., Samsung"
                  required
                  autoFocus
                />
              </div>
              </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button type="button" onClick={() => { setShowAddModal(false); setNewBrandName(''); }} className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors">Cancel</button>
                <button type="submit" className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all">Next</button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Edit Modal */}
      {showEditModal && editingBrand && (
        <Dialog onClose={() => { setShowEditModal(false); setEditingBrand(null); setEditBrandName(''); }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={editModalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
            <DialogHeader className="flex items-center justify-between pb-3 mb-4 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Edit Brand</h2>
              <button aria-label="Close dialog"
                onClick={() => { setShowEditModal(false); setEditingBrand(null); setEditBrandName(''); }}
                className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            <form onSubmit={submitEdit} className="crm-dialog-form space-y-3.5"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-brandsettings-13971" className="block text-xs font-medium text-charcoal mb-1">Brand Name <span className="text-brand">*</span></label>
                <input id="field-brandsettings-13971"
                  type="text"
                  value={editBrandName}
                  onChange={e => setEditBrandName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  required
                  autoFocus
                />
              </div>
              </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button type="button" onClick={() => { setShowEditModal(false); setEditingBrand(null); setEditBrandName(''); }} className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors">Cancel</button>
                <button type="submit" className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all">Next</button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Action Secret Modal */}
      {showActionSecret && (
        <Dialog onClose={() => { setShowActionSecret(false); setActionPassword(''); setPendingAction(null); setIsConfirming(false); }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={actionRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
            <DialogHeader className="flex items-center justify-between pb-3 mb-3 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Security Confirmation</h2>
              <button aria-label="Close dialog"
                onClick={() => { setShowActionSecret(false); setActionPassword(''); setPendingAction(null); setIsConfirming(false); }}
                className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            <p className="text-xs sm:text-sm text-charcoal-muted mb-4">Please enter your HOST secret password to confirm this brand change:</p>
            <div className="mb-4">
              <label htmlFor="field-brandsettings-16373" className="block text-xs font-medium text-charcoal mb-1">Secret Password <span className="text-brand">*</span></label>
              <input  id="field-brandsettings-16373"
                type="password"
                value={actionPassword}
                onChange={e => setActionPassword(e.target.value)}
                onKeyPress={e => e.key === 'Enter' && executeAction()}
                className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                placeholder="Enter secret password"
                autoFocus
              />
            </div>
            <div className="flex gap-2.5">
              <button
                onClick={() => { setShowActionSecret(false); setActionPassword(''); setPendingAction(null); setIsConfirming(false); }}
                className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={executeAction}
                disabled={isConfirming}
                className={`flex-1 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all ${
                  isConfirming ? 'bg-brand-hover text-white cursor-not-allowed' : 'bg-brand text-white hover:bg-brand-hover'
                }`}
              >
                {isConfirming ? 'Authorizing...' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default BrandSettings;
