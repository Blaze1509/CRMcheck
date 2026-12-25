import { storageKey } from '../utils/orgScope';
import PageSkeleton from '../components/LoadingSkeleton';
import useBrandingStore from '../store/brandingStore';
import { ActionButton, ActionForm } from '../components/AsyncAction';
import useCustomRoles from '../hooks/useCustomRoles';
import Dialog, { DialogHeader } from '../components/Dialog';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ConfirmDialog';

const AdminUserManagement = () => {
  const organisation = useBrandingStore(state => state.name);
  const customRoles = useCustomRoles(localStorage.getItem(storageKey('adminToken')));
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState({ title: '', message: '', onConfirm: null });
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
    phone: '',
    role: 'ENGINEER',
    secretPassword: ''
  });
  const [editFormData, setEditFormData] = useState({
    username: '',
    password: '',
    email: '',
    phone: '',
    role: 'ENGINEER',
    secretPassword: ''
  });

  useEffect(() => {
    const token = localStorage.getItem(storageKey('adminToken'));
    if (!token) {
      navigate('/secreturl');
      return;
    }
    fetchUsers();
  }, [navigate]);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem(storageKey('adminToken'));
      const response = await apiClient.get('/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to fetch users');
      if (error?.response?.status === 401) {
        handleLogout();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(storageKey('adminToken'));
    localStorage.removeItem(storageKey('adminUser'));
    navigate('/secreturl');
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem(storageKey('adminToken'));
      await apiClient.post('/users', formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('User created successfully');
      setShowAddForm(false);
      setFormData({ username: '', password: '', email: '', phone: '', role: 'ENGINEER', secretPassword: '' });
      fetchUsers();
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to create user');
    }
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setEditFormData({
      username: user.username,
      password: '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role,
      secretPassword: ''
    });
    setShowEditForm(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem(storageKey('adminToken'));
      const updateData = {
        // Unchanged roles are left out: the server would otherwise ask brand-based users for their brand again.
        ...(editFormData.role !== editingUser.role && { role: editFormData.role }),
        email: editFormData.email,
        phone: editFormData.phone
      };
      if (editFormData.password) updateData.password = editFormData.password;
      if (editFormData.secretPassword) updateData.secretPassword = editFormData.secretPassword;
      
      await apiClient.put(`/users/${editingUser.id}`, updateData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('User updated successfully');
      setShowEditForm(false);
      setEditingUser(null);
      fetchUsers();
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Failed to update user');
    }
  };

  const handleDelete = (user) => {
    setConfirmConfig({
      title: 'Confirm Delete',
      message: `Are you sure you want to delete user "${user.username}"? This action cannot be undone.`,
      onConfirm: async () => {
        try {
          const token = localStorage.getItem(storageKey('adminToken'));
          await apiClient.delete(`/users/${user.id}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          toast.success('User deleted successfully');
          fetchUsers();
        } catch (error) {
          toast.error(error?.response?.data?.error || 'Failed to delete user');
        }
        setShowConfirm(false);
      }
    });
    setShowConfirm(true);
  };

  if (isLoading) return <PageSkeleton pathname="/secreturl/manage" />;

  return (
    <div className="crm-page min-h-screen bg-canvas">
      <div className="crm-admin-header text-white border-b border-charcoal-light">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3.5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-brand text-white rounded-lg flex items-center justify-center font-bold text-xs shadow-xs">
                DI
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-bold leading-none text-white">{organisation}</h1>
                <p className="text-[11px] text-stroke mt-0.5">Admin Management Console</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="bg-brand hover:bg-brand-hover text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-xs"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-charcoal">All Registered Users</h2>
            <p className="text-xs text-charcoal-muted mt-0.5">Total accounts: {users.length}</p>
          </div>
          <button
            onClick={() => setShowAddForm(true)}
            className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-xs transition-all flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            Add New User
          </button>
        </div>

        <div className="crm-panel bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
          <div className="overflow-x-auto">
            <table className="crm-table min-w-full divide-y divide-stroke">
              <thead className="bg-canvas-alt">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Username</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Email</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Phone</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Role</th>
                  <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Created At</th>
                  <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-canvas-alt">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-canvas transition-colors">
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs sm:text-sm font-bold text-charcoal">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-md bg-brand-light text-brand font-bold text-xs flex items-center justify-center">
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                        {user.username}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">{user.email || 'N/A'}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">{user.phone || 'N/A'}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${
                        user.role === 'HOST' ? 'bg-brand-light text-brand border-brand/30' :
                        user.role === 'ADMIN' ? 'bg-charcoal text-white border-charcoal' :
                        'bg-gray-50 text-gray-700 border-gray-200'
                      }`}>
                        {customRoles.find(role => role.id === user.role)?.name || user.role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">
                      {new Date(user.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-right text-xs">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleEdit(user)}
                          className="bg-gray-100 hover:bg-gray-200 text-charcoal px-3 py-1.5 rounded-md text-xs font-semibold transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(user)}
                          className="bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add User Modal */}
      {showAddForm && (
        <Dialog onClose={() => setShowAddForm(false)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
            <DialogHeader className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Add New User</h2>
              <button aria-label="Close dialog" onClick={() => setShowAddForm(false)} className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1">✕</button>
            </DialogHeader>
            <ActionForm onSubmit={handleAddSubmit} className="crm-dialog-form crm-structured-form space-y-3.5"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-adminusermanagement-11701" className="block text-xs font-medium text-charcoal mb-1">Username *</label>
                <input id="field-adminusermanagement-11701" type="text" value={formData.username} onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-12137" className="block text-xs font-medium text-charcoal mb-1">Email *</label>
                <input id="field-adminusermanagement-12137" type="email" value={formData.email} onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-12568" className="block text-xs font-medium text-charcoal mb-1">Phone *</label>
                <input id="field-adminusermanagement-12568" type="tel" value={formData.phone} onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-13000" className="block text-xs font-medium text-charcoal mb-1">Password *</label>
                <input id="field-adminusermanagement-13000" type="password" minLength={8} value={formData.password} onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-13439" className="block text-xs font-medium text-charcoal mb-1">Role *</label>
                <select  id="field-adminusermanagement-13439" value={formData.role} onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand">
                  <option value="ENGINEER">Engineer</option>
                  <option value="ADMIN">Admin</option>
                  <option value="HOST">Host</option>
                  {customRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              </div>
              {formData.role === 'HOST' && (
                <div>
                  <label htmlFor="field-adminusermanagement-14106" className="block text-xs font-medium text-charcoal mb-1">Secret Password *</label>
                  <input id="field-adminusermanagement-14106" type="password" minLength={8} value={formData.secretPassword} onChange={(e) => setFormData(prev => ({ ...prev, secretPassword: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
                </div>
              )}
              </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button type="button" onClick={() => setShowAddForm(false)} className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors">Cancel</button>
                <ActionButton type="submit" className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all">Create</ActionButton>
              </div></div></ActionForm>
          </div>
        </Dialog>
      )}

      {/* Edit User Modal */}
      {showEditForm && editingUser && (
        <Dialog onClose={() => setShowEditForm(false)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
            <DialogHeader className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Edit User</h2>
              <button aria-label="Close dialog" onClick={() => setShowEditForm(false)} className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1">✕</button>
            </DialogHeader>
            <ActionForm onSubmit={handleEditSubmit} className="crm-dialog-form crm-structured-form space-y-3.5"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-adminusermanagement-15945" className="block text-xs font-medium text-charcoal mb-1">Username</label>
                <input id="field-adminusermanagement-15945" type="text" value={editFormData.username} readOnly className="w-full px-3.5 py-2 bg-canvas border border-stroke rounded-lg text-xs sm:text-sm font-bold text-charcoal-muted cursor-not-allowed" />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-16304" className="block text-xs font-medium text-charcoal mb-1">Email *</label>
                <input id="field-adminusermanagement-16304" type="email" value={editFormData.email} onChange={(e) => setEditFormData(prev => ({ ...prev, email: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-16743" className="block text-xs font-medium text-charcoal mb-1">Phone *</label>
                <input id="field-adminusermanagement-16743" type="tel" value={editFormData.phone} onChange={(e) => setEditFormData(prev => ({ ...prev, phone: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-17215" className="block text-xs font-medium text-charcoal mb-1">New Password (leave blank to keep current)</label>
                <input  id="field-adminusermanagement-17215" type="password" minLength={8} value={editFormData.password} onChange={(e) => setEditFormData(prev => ({ ...prev, password: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" placeholder="Leave blank to keep current" />
              </div>
              <div>
                <label htmlFor="field-adminusermanagement-17695" className="block text-xs font-medium text-charcoal mb-1">Role *</label>
                <select  id="field-adminusermanagement-17695" value={editFormData.role} onChange={(e) => setEditFormData(prev => ({ ...prev, role: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand">
                  <option value="ENGINEER">Engineer</option>
                  <option value="ADMIN">Admin</option>
                  <option value="HOST">Host</option>
                  {!['ENGINEER', 'ADMIN', 'HOST'].includes(editingUser.role) && !customRoles.some(role => role.id === editingUser.role) &&
                    <option value={editingUser.role}>{editingUser.role.replace(/_/g, ' ')}</option>}
                  {customRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              </div>
              {editFormData.role === 'HOST' && editingUser.role !== 'HOST' && (
                <div>
                  <label htmlFor="field-adminusermanagement-18405" className="block text-xs font-medium text-charcoal mb-1">Secret Password *</label>
                  <input id="field-adminusermanagement-18405" type="password" minLength={8} value={editFormData.secretPassword} onChange={(e) => setEditFormData(prev => ({ ...prev, secretPassword: e.target.value }))} className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand" required />
                </div>
              )}
              </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button type="button" onClick={() => setShowEditForm(false)} className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors">Cancel</button>
                <ActionButton type="submit" className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all">Update</ActionButton>
              </div></div></ActionForm>
          </div>
        </Dialog>
      )}

      <ConfirmDialog
        isOpen={showConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
        onConfirm={confirmConfig.onConfirm}
        onCancel={() => setShowConfirm(false)}
      />
    </div>
  );
};

export default AdminUserManagement;
