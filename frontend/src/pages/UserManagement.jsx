import useCustomRoles from '../hooks/useCustomRoles';
import { TeamSummary } from '../components/RecordWorkspace';
import { PageHeader } from '../components/WorkspaceUI';
import Dialog, { DialogHeader } from '../components/Dialog';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import useCallStore from '../store/callStore';
import useBrandStore from '../store/brandStore';
import useRealtimeRefresh from '../hooks/useRealtimeRefresh';
import useClickOutside from '../hooks/useClickOutside';
import ConfirmDialog from '../components/ConfirmDialog';
import ExportModal from '../components/ExportModal';
import { exportUsersToExcel } from '../utils/excelExport';
import apiClient from '../api/apiClient';
import toast from 'react-hot-toast';

const UserManagement = () => {
  const customRoles = useCustomRoles();
  const navigate = useNavigate();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showSecretModal, setShowSecretModal] = useState(true);
  const [showActionSecretModal, setShowActionSecretModal] = useState(false);
  const [actionSecretPassword, setActionSecretPassword] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [secretPassword, setSecretPassword] = useState('');
  const [hasAccess, setHasAccess] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState({ title: '', message: '', onConfirm: null });
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [showHostLimitAlert, setShowHostLimitAlert] = useState(false);
  const [hostLimitMessage, setHostLimitMessage] = useState('');
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState({});
  const [isConfirming, setIsConfirming] = useState(false);
  const [showWrongPasswordAlert, setShowWrongPasswordAlert] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
    phone: '',
    role: 'ENGINEER',
    secretPassword: '',
    brandName: ''
  });
  const [editFormData, setEditFormData] = useState({
    username: '',
    password: '',
    email: '',
    phone: '',
    role: 'ENGINEER',
    secretPassword: '',
    brandName: ''
  });
  
  const { users, fetchUsers, createUser, updateUser, deleteUser, user } = useAuthStore();
  const fetchAllCalls = useCallStore(state => state.fetchAllCalls);
  const { brands, fetchBrands } = useBrandStore();
  
  useRealtimeRefresh(() => hasAccess ? Promise.all([fetchUsers(), fetchBrands({ force: true })]) : Promise.resolve());

  const secretModalRef = useClickOutside(() => {
    if (showSecretModal) window.history.back();
  });
  const addModalRef = useClickOutside(() => {
    setShowAddForm(false);
    setIsCreating(false);
  });
  const editModalRef = useClickOutside(() => {
    setShowEditForm(false);
    setIsEditing(false);
  });
  const actionSecretModalRef = useClickOutside(() => {
    setShowActionSecretModal(false);
    setActionSecretPassword('');
    setPendingAction(null);
    setIsCreating(false);
    setIsEditing(false);
    setIsDeleting({});
    setIsConfirming(false);
  });
  const hostLimitModalRef = useClickOutside(() => setShowHostLimitAlert(false));
  const successModalRef = useClickOutside(() => setShowSuccessAlert(false));

  useEffect(() => {
    if (hasAccess) {
      // Role Management always starts from a fresh list; other pages reuse the session cache.
      fetchUsers({ force: true });
      fetchBrands();
    }
  }, [hasAccess, fetchUsers, fetchBrands]);

  useEffect(() => {
    if (hasAccess && users.length > 0 && user) {
      const userExists = users.find(u => u.id === user.id);
      if (!userExists) {
        alert('Your account has been removed. You will be logged out.');
        window.location.href = '/login';
      }
    }
  }, [users, user, hasAccess]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.username || !formData.password || !formData.email || !formData.phone) {
      setAlertMessage('Username, password, email, and phone are required');
      setShowAlert(true);
      return;
    }
    if (formData.role === 'COMPANY_BASED_ACCESS' && !formData.brandName.trim()) {
      setAlertMessage('Brand name is required for Company Based Access role');
      setShowAlert(true);
      return;
    }
    if (formData.role === 'HOST' && !formData.secretPassword.trim()) {
      setAlertMessage('Secret password is required for HOST role');
      setShowAlert(true);
      return;
    }
    if (formData.role === 'HOST') {
      const hostCount = users.filter(u => u.role === 'HOST').length;
      if (hostCount >= 3) {
        setHostLimitMessage('Maximum 3 HOSTs allowed. Cannot create more HOST users.');
        setShowHostLimitAlert(true);
        return;
      }
    }
    setIsCreating(true);
    setPendingAction({ type: 'create', data: formData });
    setShowActionSecretModal(true);
  };

  const handleEdit = (userToEdit) => {
    setEditingUser(userToEdit);
    setEditFormData({
      username: userToEdit.username,
      password: '',
      email: userToEdit.email || '',
      phone: userToEdit.phone || '',
      role: userToEdit.role,
      secretPassword: '',
      brandName: userToEdit.brandName || ''
    });
    setShowEditForm(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editFormData.email || !editFormData.phone) {
      setAlertMessage('Email and phone are required');
      setShowAlert(true);
      return;
    }
    if (editFormData.role === 'COMPANY_BASED_ACCESS' && !editFormData.brandName.trim()) {
      setAlertMessage('Brand name is required for Company Based Access role');
      setShowAlert(true);
      return;
    }
    if (editFormData.role === 'HOST' && editingUser.role !== 'HOST' && !editFormData.secretPassword.trim()) {
      setAlertMessage('Secret password is required when promoting to HOST role');
      setShowAlert(true);
      return;
    }
    if (editFormData.role === 'HOST' && editingUser.role !== 'HOST') {
      const hostCount = users.filter(u => u.role === 'HOST').length;
      if (hostCount >= 3) {
        setHostLimitMessage('Maximum 3 HOSTs allowed. Cannot promote more users to HOST.');
        setShowHostLimitAlert(true);
        return;
      }
    }
    const updateData = {
      role: editFormData.role,
      email: editFormData.email,
      phone: editFormData.phone
    };
    if (editFormData.role === 'COMPANY_BASED_ACCESS') {
      updateData.brandName = editFormData.brandName.trim();
    }
    if (editFormData.password) {
      updateData.password = editFormData.password;
    }
    if (editFormData.secretPassword) {
      updateData.secretPassword = editFormData.secretPassword;
    }
    setIsEditing(true);
    setPendingAction({ type: 'edit', data: updateData, userId: editingUser.id });
    setShowActionSecretModal(true);
  };

  const handleDelete = async (userToDelete) => {
    if (userToDelete.role === 'HOST') {
      const hostCount = users.filter(u => u.role === 'HOST').length;
      if (hostCount <= 1) {
        setHostLimitMessage('Cannot delete the last HOST. At least 1 HOST is required.');
        setShowHostLimitAlert(true);
        return;
      }
    }
    setConfirmConfig({
      title: 'Confirm Delete',
      message: `Are you sure you want to delete user "${userToDelete.username}"? This action cannot be undone.`,
      onConfirm: () => {
        setIsDeleting(prev => ({ ...prev, [userToDelete.id]: true }));
        setPendingAction({ type: 'delete', userId: userToDelete.id });
        setShowActionSecretModal(true);
        setShowConfirm(false);
      }
    });
    setShowConfirm(true);
  };

  const [wrongPasswordErrorMessage, setWrongPasswordErrorMessage] = useState('');

  const verifyActionSecret = async () => {
    if (!actionSecretPassword.trim()) {
      setAlertMessage('Please enter the secret password');
      setShowAlert(true);
      setIsConfirming(false);
      return;
    }
    
    if (isConfirming) return;
    setIsConfirming(true);
    
    try {
      const response = await apiClient.post('/auth/verify-secret', {
        secretPassword: actionSecretPassword
      });
      
      const data = response.data;
      
      if (data.success && data.hasAccess) {
        if (pendingAction.type === 'delete' && pendingAction.userId === user.id) {
          setAlertMessage('You cannot delete your own account');
          setShowAlert(true);
          setShowActionSecretModal(false);
          setActionSecretPassword('');
          setPendingAction(null);
          setIsCreating(false);
          setIsEditing(false);
          setIsDeleting({});
          setIsConfirming(false);
          return;
        }
        
        try {
          if (pendingAction.type === 'create') {
            await createUser(pendingAction.data);
            setSuccessMessage(`User "${pendingAction.data.username}" has been created successfully.`);
            setShowSuccessAlert(true);
            setFormData({ username: '', password: '', email: '', phone: '', role: 'ENGINEER', secretPassword: '', brandName: '' });
            setShowAddForm(false);
          } else if (pendingAction.type === 'edit') {
            await updateUser(pendingAction.userId, pendingAction.data);
            
            if (pendingAction.data.role === 'HOST' && editingUser.role !== 'HOST') {
              setSuccessMessage(`User "${editingUser.username}" has been promoted to HOST. Any assigned calls have been automatically unassigned and set to PENDING status.`);
              setShowSuccessAlert(true);
            } else {
              setSuccessMessage(`User "${editingUser.username}" has been updated successfully.`);
              setShowSuccessAlert(true);
            }
            
            setShowEditForm(false);
            setEditingUser(null);
          } else if (pendingAction.type === 'delete') {
            await deleteUser(pendingAction.userId);
            setSuccessMessage('User has been deleted successfully. Any assigned calls have been automatically unassigned and set to PENDING status.');
            setShowSuccessAlert(true);
          }
        } catch (error) {
          const errorMessage = error?.response?.data?.error || error?.message || 'Failed to execute action. Please try again.';
          setAlertMessage(errorMessage);
          setShowAlert(true);
        }
        
        setShowActionSecretModal(false);
        setActionSecretPassword('');
        setPendingAction(null);
        setIsCreating(false);
        setIsEditing(false);
        setIsDeleting({});
        setIsConfirming(false);
      } else {
        setShowActionSecretModal(false);
        setActionSecretPassword('');
        setIsConfirming(false);
        setWrongPasswordErrorMessage(data?.error || 'The secret key you entered is incorrect.');
        setShowWrongPasswordAlert(true);
      }
    } catch (error) {
      setShowActionSecretModal(false);
      setActionSecretPassword('');
      setIsConfirming(false);
      const errMsg = error?.response?.data?.error || 'The secret key you entered is incorrect.';
      setWrongPasswordErrorMessage(errMsg);
      setShowWrongPasswordAlert(true);
    }
  };

  const [showInitialWrongPassword, setShowInitialWrongPassword] = useState(false);
  const [secretLockoutSeconds, setSecretLockoutSeconds] = useState(0);
  const [secretRemainingAttempts, setSecretRemainingAttempts] = useState(null);

  // Restore secret lockout state on refresh
  useEffect(() => {
    try {
      const savedLockedUntil = localStorage.getItem('cf_secret_locked_until');
      const savedRemaining = localStorage.getItem('cf_secret_remaining');

      if (savedLockedUntil) {
        const lockedUntilMs = Number(savedLockedUntil);
        const now = Date.now();
        if (lockedUntilMs > now) {
          const secs = Math.ceil((lockedUntilMs - now) / 1000);
          setSecretLockoutSeconds(secs);
          setSecretRemainingAttempts(0);
        } else {
          localStorage.removeItem('cf_secret_locked_until');
        }
      }

      if (savedRemaining !== null && savedRemaining !== undefined) {
        setSecretRemainingAttempts(Number(savedRemaining));
      }

      if (user?.username) {
        apiClient.get(`/auth/rate-limit-status?action=verify-secret&identifier=${encodeURIComponent(user.username)}`)
          .then((res) => {
            const data = res.data;
            if (data.isLocked && data.retryAfterSeconds) {
              setSecretLockoutSeconds(data.retryAfterSeconds);
              setSecretRemainingAttempts(0);
              if (data.lockedUntil) {
                localStorage.setItem('cf_secret_locked_until', String(new Date(data.lockedUntil).getTime()));
              }
            } else if (typeof data.remainingAttempts === 'number') {
              setSecretRemainingAttempts(data.remainingAttempts);
              localStorage.setItem('cf_secret_remaining', String(data.remainingAttempts));
            }
          })
          .catch(() => {});
      }
    } catch (e) {}
  }, [user?.username]);

  useEffect(() => {
    if (secretLockoutSeconds <= 0) return;
    const interval = setInterval(() => {
      setSecretLockoutSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          localStorage.removeItem('cf_secret_locked_until');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [secretLockoutSeconds]);

  const formatSecretTimer = (totalSecs) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const verifySecretPassword = async () => {
    if (!secretPassword.trim() || secretLockoutSeconds > 0) {
      if (!secretPassword.trim()) {
        setAlertMessage('Please enter the secret password');
        setShowAlert(true);
      }
      return;
    }
    
    try {
      const response = await apiClient.post('/auth/verify-secret', {
        secretPassword
      });
      
      const data = response.data;
      
      if (data.success && data.hasAccess) {
        setHasAccess(true);
        setShowSecretModal(false);
        setSecretRemainingAttempts(null);
        setSecretLockoutSeconds(0);
        localStorage.removeItem('cf_secret_locked_until');
        localStorage.removeItem('cf_secret_remaining');
      } else {
        setShowSecretModal(false);
        setSecretPassword('');
        setWrongPasswordErrorMessage(data?.error || 'The secret key you entered is incorrect.');
        setShowInitialWrongPassword(true);
      }
    } catch (error) {
      const data = error?.response?.data || {};
      const errMsg = data.error || 'The secret key you entered is incorrect.';
      if (data.isLocked && data.retryAfterSeconds) {
        setSecretLockoutSeconds(data.retryAfterSeconds);
        setSecretRemainingAttempts(0);
        if (data.lockedUntil) {
          localStorage.setItem('cf_secret_locked_until', String(new Date(data.lockedUntil).getTime()));
        } else {
          localStorage.setItem('cf_secret_locked_until', String(Date.now() + data.retryAfterSeconds * 1000));
        }
        localStorage.setItem('cf_secret_remaining', '0');
      } else if (typeof data.remainingAttempts === 'number') {
        setSecretRemainingAttempts(data.remainingAttempts);
        localStorage.setItem('cf_secret_remaining', String(data.remainingAttempts));
      }
      setShowSecretModal(false);
      setSecretPassword('');
      setWrongPasswordErrorMessage(errMsg);
      setShowInitialWrongPassword(true);
    }
  };

  const canCreateAdmin = user?.role === 'HOST';

  const handleExport = async (exportType, password) => {
    try {
      const response = await apiClient.post('/auth/verify-secret', {
        secretPassword: password
      });
      
      const data = response.data;
      
      if (data.success && data.hasAccess) {
        exportUsersToExcel(users, await fetchAllCalls());
        toast.success(`Successfully exported ${users.length} users to Excel`);
        setShowExportModal(false);
      } else {
        toast.error('Invalid secret password');
      }
    } catch (error) {
      toast.error('Failed to verify password');
    }
  };

  if (!hasAccess) {
    return (
      <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8">
        {showSecretModal && (
          <Dialog onClose={() => {
                    setShowSecretModal(false);
                    navigate('/forgot-password');
                  }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div ref={secretModalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
              <DialogHeader className="text-center mb-6">
                <span className="inline-block text-brand text-[11px] font-bold uppercase tracking-widest bg-brand-light px-2.5 py-1 rounded-md mb-2 border border-brand/20">
                  SECURITY GATE
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-charcoal">User Management Access</h2>
                <p className="text-xs sm:text-sm text-charcoal-muted mt-1">
                  Enter your HOST secret password to unlock staff administration
                </p>
              </DialogHeader>

              {/* Lockout Active Banner */}
              {secretLockoutSeconds > 0 && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-center animate-pulse">
                  <div className="text-xs font-bold text-red-600 uppercase tracking-wider mb-0.5">
                    ⚠️ Secret Verification Locked
                  </div>
                  <div className="text-xl font-mono font-extrabold text-red-700 my-0.5">
                    {formatSecretTimer(secretLockoutSeconds)}
                  </div>
                  <div className="text-[11px] text-red-600">
                    Please wait until countdown completes before re-attempting.
                  </div>
                </div>
              )}

              {/* Remaining Attempts Warning */}
              {secretLockoutSeconds === 0 && secretRemainingAttempts !== null && secretRemainingAttempts < 5 && (
                <div className="mb-4 p-2 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between text-xs text-amber-800">
                  <span>Chances remaining in 1hr:</span>
                  <span className="font-bold bg-amber-100 px-2 py-0.5 rounded text-amber-900">{secretRemainingAttempts} / 5</span>
                </div>
              )}
              
              <div className="mb-5">
                <label htmlFor="field-usermanagement-19886" className="block text-xs font-medium text-charcoal mb-1.5">Secret Password <span className="text-brand">*</span></label>
                <input  id="field-usermanagement-19886"
                  type="password"
                  value={secretPassword}
                  disabled={secretLockoutSeconds > 0}
                  onChange={(e) => setSecretPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-stroke rounded-lg text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
                  placeholder="Enter secret password"
                  onKeyPress={(e) => e.key === 'Enter' && verifySecretPassword()}
                  autoFocus
                />
              </div>
              
              <div className="flex gap-2.5 mb-4">
                <button
                  onClick={() => window.history.back()}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={verifySecretPassword}
                  disabled={secretLockoutSeconds > 0}
                  className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {secretLockoutSeconds > 0 ? `Locked (${formatSecretTimer(secretLockoutSeconds)})` : 'Verify Access'}
                </button>
              </div>
              
              <div className="text-center">
                <button
                  onClick={() => {
                    setShowSecretModal(false);
                    navigate('/forgot-password');
                  }}
                  className="text-xs text-charcoal-muted hover:text-brand underline transition-colors"
                >
                  Forgot Secret Password?
                </button>
              </div>
            </div>
          </Dialog>
        )}

        {showInitialWrongPassword && (
          <Dialog onClose={() => {
                    setShowInitialWrongPassword(false);
                    window.history.back();
                  }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="crm-panel bg-white rounded-lg p-6 sm:p-8 w-full max-w-md shadow-lg border border-stroke">
              <div className="w-10 h-10 rounded-lg bg-brand-light text-brand flex items-center justify-center mx-auto mb-3 text-lg font-bold">
                ✕
              </div>
              <h2 className="text-lg font-bold text-center text-charcoal mb-1.5">
                {secretLockoutSeconds > 0 ? 'Access Locked' : 'Invalid Secret Password'}
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-muted text-center mb-5">{wrongPasswordErrorMessage || 'The secret key you entered is incorrect. Please verify and try again.'}</p>
              
              {secretLockoutSeconds > 0 && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-center">
                  <div className="text-xs font-semibold text-red-600">Remaining lockout time:</div>
                  <div className="text-xl font-mono font-extrabold text-red-700 mt-1">{formatSecretTimer(secretLockoutSeconds)}</div>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  onClick={() => {
                    setShowInitialWrongPassword(false);
                    window.history.back();
                  }}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button aria-label={secretLockoutSeconds > 0 ? "View countdown" : "Retry"}
                  onClick={() => {
                    setShowInitialWrongPassword(false);
                    setShowSecretModal(true);
                  }}
                  className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all"
                >
                  {secretLockoutSeconds > 0 ? 'View Countdown' : 'Retry'}
                </button>
              </div>
            </div>
          </Dialog>
        )}

        <ConfirmDialog
          isOpen={showAlert}
          title="Notice"
          message={alertMessage}
          onConfirm={() => setShowAlert(false)}
          onCancel={() => setShowAlert(false)}
        />
      </div>
    );
  }

  return (
    <div className="crm-page ">
      {/* Header */}
      <PageHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="inline-block text-brand text-[11px] font-bold uppercase tracking-widest bg-brand-light px-2.5 py-1 rounded-md mb-2 border border-brand/20">
            TEAM & ACCESS CONTROL
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-charcoal">Role Management</h1>
          <p className="text-charcoal-muted text-xs sm:text-sm mt-1">Manage team members, roles, credentials, and access permissions</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {user?.role === 'HOST' && (
            <button
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center justify-center gap-2 bg-charcoal hover:bg-charcoal-dark text-white px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all flex-1 sm:flex-initial"
            >
              <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export Users
            </button>
          )}
          <button
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all flex-1 sm:flex-initial"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            Add Staff Member
          </button>
        </div>
      </PageHeader>

      {/* Users Table - Desktop */}
      <section className="crm-record-workspace"><TeamSummary users={users} /><div className="crm-panel hidden md:block bg-white rounded-lg shadow-xs border border-stroke overflow-hidden">
        <div className="overflow-x-auto">
          <table className="crm-table min-w-full divide-y divide-stroke">
            <thead className="bg-canvas-alt">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Username</th>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Email</th>
                <th scope="col" className="hidden lg:table-cell px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Phone</th>
                <th scope="col" className="px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Role</th>
                <th scope="col" className="hidden lg:table-cell px-4 py-2.5 text-left text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Created At</th>
                <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-canvas-alt">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-canvas transition-colors">
                  <td className="px-4 py-2.5 whitespace-nowrap text-xs sm:text-sm font-bold text-charcoal">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-md bg-brand-light text-brand font-bold text-xs flex items-center justify-center">
                        {u.username.charAt(0).toUpperCase()}
                      </div>
                      {u.username}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">
                    {u.email || 'N/A'}
                  </td>
                  <td className="hidden lg:table-cell px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">
                    {u.phone || 'N/A'}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${
                      u.role === 'HOST' ? 'bg-brand-light text-brand border-brand/30' :
                      u.role === 'ADMIN' ? 'bg-charcoal text-white border-charcoal' :
                      u.role === 'SALES_EXECUTIVE' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      u.role === 'SALES_ADMIN' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                      u.role === 'ACCOUNTANT' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      u.role === 'COMPANY_PAYROLL' ? 'bg-teal-50 text-teal-700 border-teal-200' :
                      u.role === 'TALLY_CALLER' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-gray-50 text-gray-700 border-gray-200'
                    }`}>
                      {customRoles.find(role => role.id === u.role)?.name || u.role.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="hidden lg:table-cell px-4 py-2.5 whitespace-nowrap text-xs text-charcoal-muted">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-right text-xs">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleEdit(u)}
                        className="bg-gray-100 hover:bg-gray-200 text-charcoal px-3 py-1.5 rounded-md text-xs font-semibold transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(u)}
                        disabled={isDeleting[u.id]}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                          isDeleting[u.id]
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                        }`}
                      >
                        {isDeleting[u.id] ? 'Pending...' : 'Remove'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Users Cards - Mobile */}
      <div className="md:hidden space-y-3">
        {users.map((u) => (
          <div key={u.id} className="crm-panel bg-white rounded-lg shadow-xs border border-stroke p-4">
            <div className="flex items-start justify-between mb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-brand-light text-brand font-bold text-xs flex items-center justify-center">
                  {u.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-charcoal text-sm">{u.username}</h3>
                  <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded-md border mt-0.5 ${
                    u.role === 'HOST' ? 'bg-brand-light text-brand border-brand/30' :
                    u.role === 'ADMIN' ? 'bg-charcoal text-white border-charcoal' :
                    'bg-gray-50 text-gray-700 border-gray-200'
                  }`}>
                    {customRoles.find(role => role.id === u.role)?.name || u.role.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-1 mb-3 text-xs text-charcoal-muted">
              <div>Email: {u.email || 'N/A'}</div>
              <div>Phone: {u.phone || 'N/A'}</div>
              <div>Created: {new Date(u.createdAt).toLocaleDateString()}</div>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={() => handleEdit(u)}
                className="flex-1 bg-gray-100 text-charcoal py-1.5 rounded-md text-xs font-semibold hover:bg-gray-200 transition-colors"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(u)}
                disabled={isDeleting[u.id]}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  isDeleting[u.id]
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                }`}
              >
                {isDeleting[u.id] ? 'Pending...' : 'Remove'}
              </button>
            </div>
          </div>
        ))}
      </div></section>

      {/* Add User Modal */}
      {showAddForm && (
        <Dialog onClose={() => {
                  setShowAddForm(false);
                  setIsCreating(false);
                }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={addModalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-lg shadow-lg border border-stroke max-h-[90vh] overflow-y-auto">
            <DialogHeader className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Add New Staff Member</h2>
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowAddForm(false);
                  setIsCreating(false);
                }}
                className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="crm-dialog-form crm-structured-form space-y-3.5"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-usermanagement-35327" className="block text-xs font-medium text-charcoal mb-1">Username <span className="text-brand">*</span></label>
                <input id="field-usermanagement-35327"
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="field-usermanagement-36038" className="block text-xs font-medium text-charcoal mb-1">Email <span className="text-brand">*</span></label>
                  <input id="field-usermanagement-36038"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="field-usermanagement-36687" className="block text-xs font-medium text-charcoal mb-1">Phone <span className="text-brand">*</span></label>
                  <input id="field-usermanagement-36687"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="field-usermanagement-37353" className="block text-xs font-medium text-charcoal mb-1">Password <span className="text-brand">*</span></label>
                <input id="field-usermanagement-37353"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  required
                />
              </div>

              <div>
                <label htmlFor="field-usermanagement-37990" className="block text-xs font-medium text-charcoal mb-1">Role <span className="text-brand">*</span></label>
                <select  id="field-usermanagement-37990"
                  value={formData.role}
                  onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  required
                >
                  <option value="ENGINEER">Engineer</option>
                  {canCreateAdmin && <option value="ADMIN">Admin</option>}
                  {user?.role === 'HOST' && <option value="HOST">Host</option>}
                  {user?.role === 'HOST' && <option value="SALES_EXECUTIVE">Sales Executive</option>}
                  {user?.role === 'HOST' && <option value="ACCOUNTANT">Accountant</option>}
                  {user?.role === 'HOST' && <option value="COMPANY_PAYROLL">Company Payroll</option>}
                  {user?.role === 'HOST' && <option value="TALLY_CALLER">Tally Caller</option>}
                  {user?.role === 'HOST' && <option value="SALES_ADMIN">Sales Admin</option>}
                  {user?.role === 'HOST' && <option value="COMPANY_BASED_ACCESS">Company Based Access</option>}
                  {customRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              </div>

              {formData.role === 'COMPANY_BASED_ACCESS' && (
                <div>
                  <label htmlFor="field-usermanagement-39503" className="block text-xs font-medium text-charcoal mb-1">Brand <span className="text-brand">*</span></label>
                  <select  id="field-usermanagement-39503"
                    value={formData.brandName}
                    onChange={(e) => setFormData(prev => ({ ...prev, brandName: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    required
                  >
                    <option value="">— Select brand —</option>
                    {brands.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
                  </select>
                </div>
              )}

              {formData.role === 'HOST' && (
                <div>
                  <label htmlFor="field-usermanagement-40385" className="block text-xs font-medium text-charcoal mb-1">Secret Password <span className="text-brand">*</span></label>
                  <input  id="field-usermanagement-40385"
                    type="password"
                    value={formData.secretPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, secretPassword: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    placeholder="Enter secret password for HOST"
                    required={formData.role === 'HOST'}
                  />
                </div>
              )}

              </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddForm(false);
                    setIsCreating(false);
                  }}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className={`flex-1 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all ${
                    isCreating 
                      ? 'bg-brand-hover text-white cursor-not-allowed'
                      : 'bg-brand text-white hover:bg-brand-hover'
                  }`}
                >
                  {isCreating ? 'Processing...' : 'Create Account'}
                </button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Edit User Modal */}
      {showEditForm && editingUser && (
        <Dialog onClose={() => {
                  setShowEditForm(false);
                  setIsEditing(false);
                }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={editModalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-lg shadow-lg border border-stroke max-h-[90vh] overflow-y-auto">
            <DialogHeader className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Edit Staff Member</h2>
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowEditForm(false);
                  setIsEditing(false);
                }}
                className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>

            <form onSubmit={handleEditSubmit} className="crm-dialog-form crm-structured-form space-y-3.5"><div className="crm-dialog-form-body">
              <div>
                <label htmlFor="field-usermanagement-43333" className="block text-xs font-medium text-charcoal mb-1">Username</label>
                <input id="field-usermanagement-43333"
                  type="text"
                  value={editFormData.username}
                  readOnly
                  className="w-full px-3.5 py-2 bg-canvas border border-stroke rounded-lg text-xs sm:text-sm text-charcoal-muted cursor-not-allowed font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="field-usermanagement-43904" className="block text-xs font-medium text-charcoal mb-1">Email <span className="text-brand">*</span></label>
                  <input id="field-usermanagement-43904"
                    type="email"
                    value={editFormData.email}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="field-usermanagement-44561" className="block text-xs font-medium text-charcoal mb-1">Phone <span className="text-brand">*</span></label>
                  <input id="field-usermanagement-44561"
                    type="tel"
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="field-usermanagement-45231" className="block text-xs font-medium text-charcoal mb-1">New Password (leave blank to keep current)</label>
                <input  id="field-usermanagement-45231"
                  type="password"
                  value={editFormData.password}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  placeholder="Enter new password or leave blank"
                />
              </div>

              <div>
                <label htmlFor="field-usermanagement-45915" className="block text-xs font-medium text-charcoal mb-1">Role <span className="text-brand">*</span></label>
                <select  id="field-usermanagement-45915"
                  value={editFormData.role}
                  onChange={(e) => setEditFormData(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                  required
                >
                  <option value="ENGINEER">Engineer</option>
                  <option value="ADMIN">Admin</option>
                  <option value="HOST">Host</option>
                  {user?.role === 'HOST' && <option value="SALES_EXECUTIVE">Sales Executive</option>}
                  {user?.role === 'HOST' && <option value="ACCOUNTANT">Accountant</option>}
                  {user?.role === 'HOST' && <option value="COMPANY_PAYROLL">Company Payroll</option>}
                  {user?.role === 'HOST' && <option value="TALLY_CALLER">Tally Caller</option>}
                  {user?.role === 'HOST' && <option value="SALES_ADMIN">Sales Admin</option>}
                  {user?.role === 'HOST' && <option value="COMPANY_BASED_ACCESS">Company Based Access</option>}
                  {customRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              </div>

              {editFormData.role === 'COMPANY_BASED_ACCESS' && (
                <div>
                  <label htmlFor="field-usermanagement-47393" className="block text-xs font-medium text-charcoal mb-1">Brand <span className="text-brand">*</span></label>
                  <select  id="field-usermanagement-47393"
                    value={editFormData.brandName}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, brandName: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    required
                  >
                    <option value="">— Select brand —</option>
                    {brands.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
                  </select>
                </div>
              )}

              {editFormData.role === 'HOST' && editingUser.role !== 'HOST' && (
                <div>
                  <label htmlFor="field-usermanagement-48318" className="block text-xs font-medium text-charcoal mb-1">Secret Password <span className="text-brand">*</span></label>
                  <input  id="field-usermanagement-48318"
                    type="password"
                    value={editFormData.secretPassword}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, secretPassword: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                    placeholder="Enter secret password for HOST"
                    required
                  />
                </div>
              )}

              </div><div className="crm-dialog-form-footer"><div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditForm(false);
                    setIsEditing(false);
                  }}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditing}
                  className={`flex-1 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all ${
                    isEditing 
                      ? 'bg-brand-hover text-white cursor-not-allowed'
                      : 'bg-brand text-white hover:bg-brand-hover'
                  }`}
                >
                  {isEditing ? 'Updating...' : 'Update Details'}
                </button>
              </div></div></form>
          </div>
        </Dialog>
      )}

      {/* Action Secret Password Modal */}
      {showActionSecretModal && (
        <Dialog onClose={() => {
                  setShowActionSecretModal(false);
                  setActionSecretPassword('');
                  setPendingAction(null);
                  setIsCreating(false);
                  setIsEditing(false);
                  setIsDeleting({});
                  setIsConfirming(false);
                }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={actionSecretModalRef} className="crm-dialog-surface crm-panel bg-white rounded-lg w-full max-w-md shadow-lg border border-stroke">
            <DialogHeader className="flex items-center justify-between pb-3 mb-3 border-b border-stroke">
              <h2 className="text-base font-bold text-charcoal">Security Confirmation</h2>
              <button aria-label="Close dialog"
                onClick={() => {
                  setShowActionSecretModal(false);
                  setActionSecretPassword('');
                  setPendingAction(null);
                  setIsCreating(false);
                  setIsEditing(false);
                  setIsDeleting({});
                  setIsConfirming(false);
                }}
                className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
              >
                ✕
              </button>
            </DialogHeader>
            <p className="text-xs sm:text-sm text-charcoal-muted mb-4">
              Enter your HOST secret password to execute this user action:
            </p>
            
            <div className="mb-4">
              <label htmlFor="field-usermanagement-51841" className="block text-xs font-medium text-charcoal mb-1.5">Secret Password <span className="text-brand">*</span></label>
              <input  id="field-usermanagement-51841"
                type="password"
                value={actionSecretPassword}
                onChange={(e) => setActionSecretPassword(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 transition-all"
                placeholder="Enter secret password"
                onKeyPress={(e) => e.key === 'Enter' && verifyActionSecret()}
                autoFocus
              />
            </div>
            
            <div className="flex gap-2.5">
              <button
                onClick={() => {
                  setShowActionSecretModal(false);
                  setActionSecretPassword('');
                  setPendingAction(null);
                  setIsCreating(false);
                  setIsEditing(false);
                  setIsDeleting({});
                  setIsConfirming(false);
                }}
                className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={verifyActionSecret}
                disabled={isConfirming}
                className={`flex-1 py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all ${
                  isConfirming
                    ? 'bg-brand-hover text-white cursor-not-allowed'
                    : 'bg-brand text-white hover:bg-brand-hover'
                }`}
              >
                {isConfirming ? 'Processing...' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </Dialog>
      )}

      <ConfirmDialog
        isOpen={showConfirm}
        title={confirmConfig.title}
        message={confirmConfig.message}
        onConfirm={confirmConfig.onConfirm}
        onCancel={() => {
          setShowConfirm(false);
          setIsDeleting({});
        }}
      />

      <ConfirmDialog
        isOpen={showAlert}
        title="Notice"
        message={alertMessage}
        onConfirm={() => setShowAlert(false)}
        onCancel={() => setShowAlert(false)}
      />

      {/* HOST Limit Alert Modal */}
      {showHostLimitAlert && (
        <Dialog onClose={() => setShowHostLimitAlert(false)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={hostLimitModalRef} className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-lg border border-stroke">
            <div className="w-10 h-10 rounded-lg bg-brand-light text-brand flex items-center justify-center mx-auto mb-3 text-lg font-bold">
              !
            </div>
            <h2 className="text-base font-bold text-center text-charcoal mb-1.5">HOST Limit Reached</h2>
            <p className="text-xs sm:text-sm text-charcoal-muted text-center mb-5">{hostLimitMessage}</p>
            <button
              onClick={() => setShowHostLimitAlert(false)}
              className="w-full bg-charcoal hover:bg-charcoal-dark text-white py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all"
            >
              Acknowledged
            </button>
          </div>
        </Dialog>
      )}

      {/* Success Alert Modal */}
      {showSuccessAlert && (
        <Dialog onClose={() => setShowSuccessAlert(false)} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div ref={successModalRef} className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-lg border border-stroke">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3 text-lg font-bold">
              ✓
            </div>
            <h2 className="text-base font-bold text-center text-charcoal mb-1.5">Action Successful</h2>
            <p className="text-xs sm:text-sm text-charcoal-muted text-center mb-5">{successMessage}</p>
            <button
              onClick={() => setShowSuccessAlert(false)}
              className="w-full bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all"
            >
              Continue
            </button>
          </div>
        </Dialog>
      )}

      {showExportModal && (
        <ExportModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleExport}
          totalCount={users.length}
          filteredCount={users.length}
          title="Export Users to Excel"
        />
      )}

      {/* Wrong Password Alert - Action Confirmation */}
      {showWrongPasswordAlert && (
        <Dialog onClose={() => {
                  setShowWrongPasswordAlert(false);
                  setPendingAction(null);
                  setIsCreating(false);
                  setIsEditing(false);
                  setIsDeleting({});
                }} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-lg border border-stroke">
            <div className="w-10 h-10 rounded-lg bg-brand-light text-brand flex items-center justify-center mx-auto mb-3 text-lg font-bold">
              ✕
            </div>
            <h2 className="text-base font-bold text-center text-charcoal mb-1.5">Invalid Secret Password</h2>
            <p className="text-xs sm:text-sm text-charcoal-muted text-center mb-5">The secret key entered does not match your credentials. Please try again.</p>
            <div className="flex gap-2.5">
              <button
                onClick={() => {
                  setShowWrongPasswordAlert(false);
                  setPendingAction(null);
                  setIsCreating(false);
                  setIsEditing(false);
                  setIsDeleting({});
                }}
                className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowWrongPasswordAlert(false);
                  setShowActionSecretModal(true);
                }}
                className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all"
              >
                Retry
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default UserManagement;
