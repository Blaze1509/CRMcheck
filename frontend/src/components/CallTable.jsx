import Dialog from './Dialog';
import React, { useState, useEffect } from 'react';
import useCallStore from '../store/callStore';
import useAuthStore from '../store/authStore';
import useCategoryStore from '../store/categoryStore';
import useClickOutside from '../hooks/useClickOutside';

const CallTable = ({ calls, selectedCalls = [], onSelectCall, showCheckboxes = false, sortConfig: controlledSort, onSort }) => {
  const [showAssign, setShowAssign] = useState({});
  const [showEdit, setShowEdit] = useState({});
  const [showComplete, setShowComplete] = useState({});
  const [showDCSelection, setShowDCSelection] = useState({});
  const [isActionModalOpen, setIsActionModalOpen] = useState({});
  const [selectedWorker, setSelectedWorker] = useState({});
  const [remark, setRemark] = useState({});
  const [visitedRemark, setVisitedRemark] = useState({});
  const [completeAction, setCompleteAction] = useState({});
  const [engineerRemark, setEngineerRemark] = useState({});
  const [dcRequired, setDcRequired] = useState({});
  const [dcRemark, setDcRemark] = useState({});
  const [isUpdating, setIsUpdating] = useState({});
  const [isAssigning, setIsAssigning] = useState({});
  const [isCompleting, setIsCompleting] = useState({});
  const [formData, setFormData] = useState({});
  const [selectedCall, setSelectedCall] = useState(null);
  const [localSort, setLocalSort] = useState({ key: null, direction: null });
  const sortConfig = onSort ? controlledSort : localSort;
  const setSortConfig = onSort || setLocalSort;
  
  const { updateCall, assignCall, completeCall, visitCall } = useCallStore();
  const { user, users, token } = useAuthStore();
  const { categories, fetchCategories } = useCategoryStore();

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key) {
      if (sortConfig.direction === 'asc') direction = 'desc';
      else if (sortConfig.direction === 'desc') direction = null;
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) return '↕';
    if (sortConfig.direction === 'asc') return '↑';
    if (sortConfig.direction === 'desc') return '↓';
    return '↕';
  };

  // Apply sorting to calls
  let sortedCalls = [...calls];
  // Server-sorted when controlled; otherwise sorts the rows it was given, as before.
  if (!onSort && sortConfig.key && sortConfig.direction) {
    sortedCalls.sort((a, b) => {
      let aVal, bVal;
      switch (sortConfig.key) {
        case 'customer': aVal = a.customerName || ''; bVal = b.customerName || ''; break;
        case 'phone': aVal = a.phone || ''; bVal = b.phone || ''; break;
        case 'category': aVal = a.category || ''; bVal = b.category || ''; break;
        case 'problem': aVal = a.problem || ''; bVal = b.problem || ''; break;
        case 'status': aVal = a.status || ''; bVal = b.status || ''; break;
        case 'assignment': aVal = a.createdBy || ''; bVal = b.createdBy || ''; break;
        case 'date': aVal = new Date(a.createdAt); bVal = new Date(b.createdAt); break;
        case 'engineerRemark': aVal = a.engineerRemark || ''; bVal = b.engineerRemark || ''; break;
        case 'completionRemark': aVal = a.remark || ''; bVal = b.remark || ''; break;
        default: return 0;
      }
      if (aVal instanceof Date) {
        if (sortConfig.direction === 'asc') return aVal - bVal;
        return bVal - aVal;
      } else {
        if (sortConfig.direction === 'asc') return aVal.localeCompare(bVal);
        return bVal.localeCompare(aVal);
      }
    });
  }

  const detailModalRef = useClickOutside(() => setSelectedCall(null));
  
  const handleModalBackdropClick = (e, callId, modalType) => {
    if (e.target === e.currentTarget) {
      if (modalType === 'edit' && !isUpdating[callId]) {
        setShowEdit(prev => ({ ...prev, [callId]: false }));
      } else if (modalType === 'assign' && !isAssigning[callId]) {
        setShowAssign(prev => ({ ...prev, [callId]: false }));
        setSelectedWorker(prev => ({ ...prev, [callId]: '' }));
        setEngineerRemark(prev => ({ ...prev, [callId]: '' }));
      } else if (modalType === 'complete' && !isCompleting[callId]) {
        setShowComplete(prev => ({ ...prev, [callId]: false }));
        setRemark(prev => ({ ...prev, [callId]: '' }));
      }
    }
  };

  useEffect(() => {
    if (categories.length === 0) {
      fetchCategories();
    }
  }, [categories.length, fetchCategories]);

  const handleAssign = async (callId) => {
    const worker = selectedWorker[callId];
    if (worker && !isAssigning[callId]) {
      setIsAssigning(prev => ({ ...prev, [callId]: true }));
      
      try {
        await assignCall(callId, worker, engineerRemark[callId]);
        setShowAssign(prev => ({ ...prev, [callId]: false }));
        setSelectedWorker(prev => ({ ...prev, [callId]: '' }));
        setEngineerRemark(prev => ({ ...prev, [callId]: '' }));
        setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
      } catch (error) {
        // Error handling is done in assignCall
      } finally {
        setIsAssigning(prev => ({ ...prev, [callId]: false }));
      }
    }
  };

  const handleComplete = async (callId) => {
    if (isCompleting[callId]) return;
    
    setIsCompleting(prev => ({ ...prev, [callId]: true }));
    
    try {
      const action = completeAction[callId] || 'complete';
      if (action === 'complete') {
        if (!showDCSelection[callId]) {
          // Show DC selection modal first
          setShowDCSelection(prev => ({ ...prev, [callId]: true }));
          setIsCompleting(prev => ({ ...prev, [callId]: false }));
          return;
        }
        // Complete with DC selection
        await completeCall(callId, remark[callId] || '', dcRequired[callId] === true, dcRemark[callId] || '');
      } else {
        await visitCall(callId, visitedRemark[callId] || '');
      }
      setShowComplete(prev => ({ ...prev, [callId]: false }));
      setShowDCSelection(prev => ({ ...prev, [callId]: false }));
      setRemark(prev => ({ ...prev, [callId]: '' }));
      setVisitedRemark(prev => ({ ...prev, [callId]: '' }));
      setDcRequired(prev => ({ ...prev, [callId]: true }));
      setDcRemark(prev => ({ ...prev, [callId]: '' }));
      setCompleteAction(prev => ({ ...prev, [callId]: 'complete' }));
      setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
    } catch (error) {
      // Error handling is done in completeCall/visitCall
    } finally {
      setIsCompleting(prev => ({ ...prev, [callId]: false }));
    }
  };

  const handleEditSave = async (callId, e) => {
    e.preventDefault();
    
    if (isUpdating[callId]) return;
    
    setIsUpdating(prev => ({ ...prev, [callId]: true }));
    
    try {
      const data = formData[callId];
      const allData = {
        customerName: data.customerName,
        phone: data.phone,
        email: data.email || null,
        address: data.address || null,
        problem: data.problem,
        category: data.category
      };
      
      await updateCall(callId, allData);
      setShowEdit(prev => ({ ...prev, [callId]: false }));
      setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
    } catch (error) {
      // Error handling is done in updateCall
    } finally {
      setIsUpdating(prev => ({ ...prev, [callId]: false }));
    }
  };

  const openEditModal = (call) => {
    setFormData(prev => ({
      ...prev,
      [call.id]: {
        customerName: call?.customerName || '',
        phone: call?.phone || '',
        email: call?.email || '',
        address: call?.address || '',
        problem: call?.problem || '',
        category: call?.category || ''
      }
    }));
    setShowEdit(prev => ({ ...prev, [call.id]: true }));
  };

  const getDCText = (call) => {
    if (!call.dcRequired) return '[NO DC]';
    if (call.dcStatus === 'COMPLETED') return '[DC✓]';
    return '[DC⏳]';
  };

  const getDCColor = (call) => {
    if (!call.dcRequired) return 'text-gray-500';
    if (call.dcStatus === 'COMPLETED') return 'text-green-600';
    return 'text-orange-600';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'ASSIGNED': return 'bg-blue-100 text-blue-800';
      case 'COMPLETED': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusTags = (call) => {
    const tags = [];
    
    if (call.status === 'PENDING') {
      tags.push({ label: 'PENDING', color: 'bg-yellow-100 text-yellow-800' });
    } else if (call.status === 'ASSIGNED') {
      tags.push({ label: 'PENDING', color: 'bg-yellow-100 text-yellow-800' });
      tags.push({ label: 'ASSIGNED', color: 'bg-blue-100 text-blue-800' });
    } else if (call.status === 'VISITED') {
      tags.push({ label: 'PENDING', color: 'bg-yellow-100 text-yellow-800' });
      tags.push({ label: 'ASSIGNED', color: 'bg-blue-100 text-blue-800' });
      tags.push({ label: 'VISITED', color: 'bg-purple-100 text-purple-800' });
    } else if (call.status === 'COMPLETED') {
      tags.push({ label: 'COMPLETED', color: 'bg-green-100 text-green-800' });
    }
    
    return tags;
  };

  return (
    <div className="crm-panel bg-white rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.06)] overflow-hidden border border-stroke">
      <div className="overflow-x-auto">
        <table className="crm-table min-w-full table-auto">
          <thead className="bg-canvas-alt">
            <tr>
              <th scope="col" className="px-2.5 py-2.5 text-left text-xs font-semibold w-12 text-gray-600 border-b border-stroke hover:bg-gray-100">#</th>
              {showCheckboxes && (
                <th scope="col" className="px-1 py-2.5 text-center text-xs font-semibold w-8 min-w-8 text-gray-600 border-b border-stroke hover:bg-gray-100">
                  ✓
                </th>
              )}
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "customer" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('customer')} className="px-2.5 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto text-gray-600 border-b border-stroke hover:bg-gray-100">Customer {getSortIcon('customer')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "phone" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('phone')} className="px-2.5 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto hidden sm:table-cell text-gray-600 border-b border-stroke hover:bg-gray-100">Contact {getSortIcon('phone')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "category" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('category')} className="px-2 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto hidden md:table-cell text-gray-600 border-b border-stroke hover:bg-gray-100">Cat {getSortIcon('category')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "problem" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('problem')} className="px-2.5 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto text-gray-600 border-b border-stroke hover:bg-gray-100">Problem {getSortIcon('problem')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "status" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('status')} className="px-2 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto text-gray-600 border-b border-stroke hover:bg-gray-100">Status {getSortIcon('status')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "assignment" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('assignment')} className="px-2 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto hidden lg:table-cell text-gray-600 border-b border-stroke hover:bg-gray-100">Assign {getSortIcon('assignment')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "date" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('date')} className="px-2 py-2.5 text-left text-xs font-semibold cursor-pointer min-w-0 w-auto hidden lg:table-cell text-gray-600 border-b border-stroke hover:bg-gray-100">Date {getSortIcon('date')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "engineerRemark" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('engineerRemark')} className="px-2 py-2.5 text-left text-xs font-semibold hidden xl:table-cell cursor-pointer min-w-0 w-auto text-gray-600 border-b border-stroke hover:bg-gray-100">Eng Rem {getSortIcon('engineerRemark')}</th>
              <th tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.click(); } }} aria-sort={sortConfig.key === "completionRemark" && sortConfig.direction ? (sortConfig.direction === "asc" ? "ascending" : "descending") : "none"} scope="col" onClick={() => handleSort('completionRemark')} className="px-2 py-2.5 text-left text-xs font-semibold hidden xl:table-cell cursor-pointer min-w-0 w-auto text-gray-600 border-b border-stroke hover:bg-gray-100">Comp Rem {getSortIcon('completionRemark')}</th>
              <th scope="col" className="px-2.5 py-2.5 text-left text-xs font-semibold min-w-0 w-auto text-gray-600 border-b border-stroke hover:bg-gray-100">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-stroke">
            {sortedCalls.map((call, index) => {
              const canAssign = ['HOST', 'ADMIN'].includes(user?.role) && call.status !== 'COMPLETED';
              const canEdit = ['HOST', 'ADMIN'].includes(user?.role) && call.status !== 'COMPLETED';
              const canComplete = call.assignedTo === user?.username || ['HOST', 'ADMIN'].includes(user?.role);

              return (
                <React.Fragment key={call.id}>
                  <tr className={`hover:bg-brand-light/20 transition-all duration-150 cursor-pointer ${
                    index % 2 === 0 ? 'bg-canvas' : 'bg-white'
                  }`} onClick={() => !isActionModalOpen[call.id] && setSelectedCall(call)}>
                    <td className="px-2 py-2.5 border-stroke">
                      <div className="text-center text-xs text-gray-500 tabular-nums">
                        {index + 1}
                      </div>
                    </td>
                    {showCheckboxes && (
                      <td className="px-1 py-2.5 border-gray-200 text-center" onClick={(e) => e.stopPropagation()}>
                        {call.status === 'COMPLETED' ? (
                          <input aria-label="Select record"
                            type="checkbox"
                            checked={selectedCalls.includes(call.id)}
                            onChange={() => onSelectCall(call.id)}
                            className="w-4 h-4 text-red-600 rounded focus:ring-red-500 cursor-pointer"
                          />
                        ) : (
                          <div className="w-4 h-4"></div>
                        )}
                      </td>
                    )}
                    <td className="px-1 py-2.5 border-gray-200">
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-gray-900 truncate" title={call?.customerName}>{call?.customerName}</div>
                        {call?.address && (
                          <div className="text-xs text-gray-600 px-1 py-0.5 rounded truncate" title={call?.address}>{call?.address?.substring(0, 20)}...</div>
                        )}
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200 hidden sm:table-cell">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-gray-900 px-1 py-0.5 rounded truncate" title={call?.phone}>{call?.phone}</div>
                        {call?.email && (
                          <div className="text-xs text-gray-600 px-1 py-0.5 rounded truncate" title={call?.email}>{call?.email?.substring(0, 15)}...</div>
                        )}
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200 hidden md:table-cell">
                      <span className="inline-block px-1 py-1 text-xs font-semibold rounded bg-indigo-100 text-indigo-800 truncate" title={call.category}>
                        {call.category?.substring(0, 8)}
                      </span>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200">
                      <div className="text-xs text-gray-900 p-1 rounded leading-tight truncate" title={call.problem}>
                        {call.problem?.substring(0, 30)}...
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200">
                      <div className="flex flex-col gap-1">
                        {call.status === 'ASSIGNED' ? (
                          <>
                            <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-yellow-100 text-yellow-800 truncate">
                              PEND
                            </span>
                            <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-blue-100 text-blue-800 truncate">
                              ASSGN
                            </span>
                          </>
                        ) : call.status === 'VISITED' ? (
                          <>
                            <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-yellow-100 text-yellow-800 truncate">
                              PEND
                            </span>
                            <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-blue-100 text-blue-800 truncate">
                              ASSGN
                            </span>
                            <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-purple-100 text-purple-800 truncate">
                              VISIT
                            </span>
                          </>
                        ) : call.status === 'COMPLETED' ? (
                          <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-green-100 text-green-800 truncate">
                            COMP
                          </span>
                        ) : (
                          <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-yellow-100 text-yellow-800 truncate">
                            PEND
                          </span>
                        )}
                        {call.callCount > 1 && (
                          <span className={`inline-flex px-1 py-1 text-xs font-bold rounded truncate ${
                            call.callCount === 2 ? 'bg-yellow-100 text-yellow-800' :
                            call.callCount === 3 ? 'bg-orange-100 text-orange-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {call.callCount}x
                          </span>
                        )}
                        {call.visitedRemark && (
                          <span className="inline-flex px-1 py-1 text-xs font-bold rounded bg-purple-100 text-purple-800 truncate">
                            V:{call.visitedRemark.split('\n').length}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200 hidden lg:table-cell">
                      <div className="space-y-1">
                        <div className="px-1 py-0.5 rounded text-xs font-medium text-gray-900 truncate" title={call.createdBy}>{call.createdBy?.substring(0, 8)}</div>
                        {call.assignedTo && (
                          <div className="bg-green-100 px-1 py-0.5 rounded text-xs font-medium text-green-800 truncate" title={call.assignedTo}>{call.assignedTo?.substring(0, 8)}</div>
                        )}
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200 hidden lg:table-cell">
                      <div className="p-1 rounded">
                        <div className="text-xs font-medium text-gray-900">{new Date(call.createdAt).toLocaleDateString('en-GB').substring(0, 5)}</div>
                        <div className="text-xs text-gray-600">{new Date(call.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</div>
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200 hidden xl:table-cell">
                      <div className="text-xs text-gray-700 p-1 rounded truncate" title={call.engineerRemark || 'No instructions'}>
                        {call.engineerRemark ? (call.engineerRemark.length > 15 ? call.engineerRemark.substring(0, 15) + '...' : call.engineerRemark) : '-'}
                      </div>
                    </td>
                    <td className="px-1 py-2.5 border-gray-200 hidden xl:table-cell">
                      <div className="text-xs text-gray-700 p-1 rounded truncate" title={call.remark || 'No completion remark'}>
                        {call.remark ? (call.remark.length > 15 ? call.remark.substring(0, 15) + '...' : call.remark) : '-'}
                      </div>
                    </td>
                    <td className="px-1 py-2.5 text-sm font-medium" onClick={(e) => e.stopPropagation()}>
                      <div className="crm-row-actions flex flex-wrap items-center gap-1">
                        {canEdit && (
                          <button
                            onClick={() => {
                              setIsActionModalOpen(prev => ({ ...prev, [call.id]: true }));
                              openEditModal(call);
                            }}
                            className="bg-gray-100 hover:bg-gray-200 text-charcoal border border-gray-200 px-2 py-1 rounded-md text-xs font-semibold text-center transition-colors"
                          >
                            Edit
                          </button>
                        )}
                        {canAssign && call.status !== 'COMPLETED' && (
                          <button
                            onClick={() => {
                              setIsActionModalOpen(prev => ({ ...prev, [call.id]: true }));
                              setShowAssign(prev => ({ ...prev, [call.id]: true }));
                            }}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2 py-1 rounded-md text-xs font-semibold text-center transition-colors"
                          >
                            {call.assignedTo ? 'Reassign' : 'Assign'}
                          </button>
                        )}
                        {canComplete && call.status !== 'COMPLETED' && (
                          <button
                            onClick={() => {
                              setIsActionModalOpen(prev => ({ ...prev, [call.id]: true }));
                              setShowComplete(prev => ({ ...prev, [call.id]: true }));
                            }}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-2 py-1 rounded-md text-xs font-semibold text-center transition-colors"
                          >
                            Complete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  

                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {Object.keys(showEdit).map(callId => {
        if (!showEdit[callId]) return null;
        const call = sortedCalls.find(c => c.id === parseInt(callId));
        if (!call) return null;

        return (
          <Dialog key={`edit-${callId}`} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={(e) => handleModalBackdropClick(e, parseInt(callId), 'edit')}>
            <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-bold mb-4">Edit Call Details</h2>
              
              <form onSubmit={(e) => handleEditSave(parseInt(callId), e)} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Customer Name *</label>
                  <input
                    type="text"
                    value={formData[callId]?.customerName || ''}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      [callId]: { ...prev[callId], customerName: e.target.value }
                    }))}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Phone *</label>
                  <input
                    type="tel"
                    value={formData[callId]?.phone || ''}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      [callId]: { ...prev[callId], phone: e.target.value }
                    }))}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={formData[callId]?.email || ''}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      [callId]: { ...prev[callId], email: e.target.value }
                    }))}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Address</label>
                  <textarea
                    value={formData[callId]?.address || ''}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      [callId]: { ...prev[callId], address: e.target.value }
                    }))}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500"
                    rows="2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Category *</label>
                  <select
                    value={formData[callId]?.category || ''}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      [callId]: { ...prev[callId], category: e.target.value }
                    }))}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500"
                    required
                  >
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Problem *</label>
                  <textarea
                    value={formData[callId]?.problem || ''}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      [callId]: { ...prev[callId], problem: e.target.value }
                    }))}
                    className="w-full p-2 border rounded focus:ring-2 focus:ring-orange-500"
                    rows="3"
                    required
                  />
                </div>

                <div className="flex gap-2.5 pt-4 border-t border-stroke">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEdit(prev => ({ ...prev, [callId]: false }));
                      setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
                    }}
                    className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating[callId]}
                    className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
                  >
                    {isUpdating[callId] ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </Dialog>
        );
      })}

      {/* Assign Modal */}
      {Object.keys(showAssign).map(callId => {
        if (!showAssign[callId]) return null;
        const call = sortedCalls.find(c => c.id === parseInt(callId));
        if (!call) return null;

        return (
          <Dialog key={`assign-${callId}`} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={(e) => handleModalBackdropClick(e, parseInt(callId), 'assign')}>
            <div className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-lg border border-stroke">
              <div className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
                <h2 className="text-base font-bold text-charcoal">{call.assignedTo ? 'Reassign Call' : 'Assign Call'}</h2>
                <button
                  onClick={() => {
                    setShowAssign(prev => ({ ...prev, [callId]: false }));
                    setSelectedWorker(prev => ({ ...prev, [callId]: '' }));
                    setEngineerRemark(prev => ({ ...prev, [callId]: '' }));
                    setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
                  }}
                  className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-charcoal-muted mb-4">
                {call.assignedTo ? `Currently assigned to: ${call.assignedTo}` : 'Select a worker to assign this call to:'}
              </p>
              
              <div className="mb-4">
                <label className="block text-xs font-medium text-charcoal mb-1">Select Worker *</label>
                <select aria-label="Select Worker"
                  value={selectedWorker[callId] || ''}
                  onChange={(e) => setSelectedWorker(prev => ({ ...prev, [callId]: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand"
                >
                  <option value="">Select Worker</option>
                  {users.filter(u => u.role === 'ENGINEER' || u.role === 'ADMIN').map(u => (
                    <option key={u.id} value={u.username}>{u.username} ({u.role})</option>
                  ))}
                </select>
              </div>
              
              {['HOST', 'ADMIN'].includes(user?.role) && (
                <div className="mb-4">
                  <label className="block text-xs font-medium text-charcoal mb-1">Engineer Instructions (optional)</label>
                  <textarea aria-label="Add any special instructions for the engineer..."
                    value={engineerRemark[callId] || ''}
                    onChange={(e) => setEngineerRemark(prev => ({ ...prev, [callId]: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand"
                    rows="3"
                    placeholder="Add any special instructions for the engineer..."
                  />
                </div>
              )}
              
              <div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button
                  type="button"
                  onClick={() => {
                    setShowAssign(prev => ({ ...prev, [callId]: false }));
                    setSelectedWorker(prev => ({ ...prev, [callId]: '' }));
                    setEngineerRemark(prev => ({ ...prev, [callId]: '' }));
                    setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
                  }}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleAssign(parseInt(callId))}
                  disabled={isAssigning[callId] || !selectedWorker[callId]}
                  className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
                >
                  {isAssigning[callId] ? 'Processing...' : (call.assignedTo ? 'Reassign' : 'Assign')}
                </button>
              </div>
            </div>
          </Dialog>
        );
      })}

      {/* Complete Modal */}
      {Object.keys(showComplete).map(callId => {
        if (!showComplete[callId] || showDCSelection[callId]) return null;

        return (
          <Dialog key={`complete-${callId}`} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4" onClick={(e) => handleModalBackdropClick(e, parseInt(callId), 'complete')}>
            <div className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-lg border border-stroke">
              <div className="flex justify-between items-center pb-3 mb-4 border-b border-stroke">
                <h2 className="text-base font-bold text-charcoal">Complete Call</h2>
                <button
                  onClick={() => {
                    setShowComplete(prev => ({ ...prev, [callId]: false }));
                    setRemark(prev => ({ ...prev, [callId]: '' }));
                    setVisitedRemark(prev => ({ ...prev, [callId]: '' }));
                    setCompleteAction(prev => ({ ...prev, [callId]: 'complete' }));
                    setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
                  }}
                  className="text-charcoal-muted hover:text-charcoal text-lg font-bold leading-none p-1"
                >
                  ✕
                </button>
              </div>
              
              <div className="mb-4">
                <div className="flex gap-4 mb-4">
                  <label className="flex items-center cursor-pointer text-xs sm:text-sm font-semibold text-charcoal">
                    <input
                      type="radio"
                      name={`completeAction-${callId}`}
                      value="complete"
                      checked={(completeAction[callId] || 'complete') === 'complete'}
                      onChange={(e) => setCompleteAction(prev => ({ ...prev, [callId]: e.target.value }))}
                      className="mr-2 accent-brand"
                    />
                    Complete
                  </label>
                  <label className="flex items-center cursor-pointer text-xs sm:text-sm font-semibold text-charcoal">
                    <input
                      type="radio"
                      name={`completeAction-${callId}`}
                      value="visited"
                      checked={(completeAction[callId] || 'complete') === 'visited'}
                      onChange={(e) => setCompleteAction(prev => ({ ...prev, [callId]: e.target.value }))}
                      className="mr-2 accent-brand"
                    />
                    Visited
                  </label>
                </div>
              </div>
              
              <div className="mb-4">
                <label className="block text-xs font-medium text-charcoal mb-1">
                  {(completeAction[callId] || 'complete') === 'complete' ? 'Completion Remark (optional)' : 'Visit Remark *'}
                </label>
                <textarea
                  value={(completeAction[callId] || 'complete') === 'complete' ? (remark[callId] || '') : (visitedRemark[callId] || '')}
                  onChange={(e) => {
                    if ((completeAction[callId] || 'complete') === 'complete') {
                      setRemark(prev => ({ ...prev, [callId]: e.target.value }));
                    } else {
                      setVisitedRemark(prev => ({ ...prev, [callId]: e.target.value }));
                    }
                  }}
                  className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand"
                  rows="3"
                  placeholder={(completeAction[callId] || 'complete') === 'complete' ? 'Add any notes about the completion...' : 'Describe what happened during this visit...'}
                  required={(completeAction[callId] || 'complete') === 'visited'}
                />
              </div>
              
              <div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button
                  type="button"
                  onClick={() => {
                    setShowComplete(prev => ({ ...prev, [callId]: false }));
                    setRemark(prev => ({ ...prev, [callId]: '' }));
                    setVisitedRemark(prev => ({ ...prev, [callId]: '' }));
                    setCompleteAction(prev => ({ ...prev, [callId]: 'complete' }));
                    setIsActionModalOpen(prev => ({ ...prev, [callId]: false }));
                  }}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleComplete(parseInt(callId))}
                  disabled={isCompleting[callId] || ((completeAction[callId] || 'complete') === 'visited' && !(visitedRemark[callId] || '').trim())}
                  className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
                >
                  {isCompleting[callId] ? 'Processing...' : ((completeAction[callId] || 'complete') === 'complete' ? 'Next' : 'Mark as Visited')}
                </button>
              </div>
            </div>
          </Dialog>
        );
      })}

      {/* DC Selection Modal */}
      {Object.keys(showDCSelection).map(callId => {
        if (!showDCSelection[callId]) return null;

        return (
          <Dialog key={`dc-${callId}`} className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="crm-panel bg-white rounded-lg p-5 sm:p-6 w-full max-w-md shadow-lg border border-stroke">
              <h2 className="text-base font-bold text-charcoal mb-2">DC Selection</h2>
              <p className="text-xs text-charcoal-muted mb-4">Do you need Delivery Charges for this call?</p>
              
              <div className="mb-4">
                <div className="flex gap-4 mb-4">
                  <label className="flex items-center cursor-pointer text-xs sm:text-sm font-semibold text-charcoal">
                    <input
                      type="radio"
                      name={`dcSelection-${callId}`}
                      value="dc"
                      checked={dcRequired[callId] === true || dcRequired[callId] === undefined}
                      onChange={() => setDcRequired(prev => ({ ...prev, [callId]: true }))}
                      className="mr-2 accent-brand"
                    />
                    DC (Delivery Charges)
                  </label>
                  <label className="flex items-center cursor-pointer text-xs sm:text-sm font-semibold text-charcoal">
                    <input
                      type="radio"
                      name={`dcSelection-${callId}`}
                      value="nodc"
                      checked={dcRequired[callId] === false}
                      onChange={() => setDcRequired(prev => ({ ...prev, [callId]: false }))}
                      className="mr-2 accent-brand"
                    />
                    NO DC
                  </label>
                </div>
              </div>
              
              {dcRequired[callId] && (
                <div className="mb-4">
                  <label className="block text-xs font-medium text-charcoal mb-1">DC Remark (optional)</label>
                  <textarea aria-label="Add items or notes for delivery charges..."
                    value={dcRemark[callId] || ''}
                    onChange={(e) => setDcRemark(prev => ({ ...prev, [callId]: e.target.value }))}
                    className="w-full px-3.5 py-2 bg-white border border-stroke rounded-lg text-xs sm:text-sm text-charcoal focus:outline-none focus:border-brand"
                    rows="3"
                    placeholder="Add items or notes for delivery charges..."
                  />
                </div>
              )}
              
              <div className="flex gap-2.5 pt-3 border-t border-stroke">
                <button
                  type="button"
                  onClick={() => {
                    setShowDCSelection(prev => ({ ...prev, [callId]: false }));
                    setDcRequired(prev => ({ ...prev, [callId]: true }));
                    setDcRemark(prev => ({ ...prev, [callId]: '' }));
                  }}
                  disabled={isCompleting[callId]}
                  className="flex-1 py-2 border border-stroke rounded-lg text-charcoal hover:bg-canvas-alt text-xs sm:text-sm font-semibold transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={() => handleComplete(parseInt(callId))}
                  disabled={isCompleting[callId]}
                  className="flex-1 bg-brand hover:bg-brand-hover text-white py-2 rounded-lg font-semibold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50"
                >
                  {isCompleting[callId] ? 'Processing...' : 'Complete'}
                </button>
              </div>
            </div>
          </Dialog>
        );
      })}

      {/* Call Detail Modal */}
      {selectedCall && (
        <Dialog onClose={() => setSelectedCall(null)} className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div ref={detailModalRef} className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900">Call Details</h2>
              <button
                onClick={() => setSelectedCall(null)}
                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
              >
                ×
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Customer Name</label>
                  <div className="mt-1 p-2 bg-gray-50 rounded border">{selectedCall.customerName}</div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Phone</label>
                  <div className="mt-1 p-2 bg-blue-50 rounded border">{selectedCall.phone}</div>
                </div>
                
                {selectedCall.email && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Email</label>
                    <div className="mt-1 p-2 bg-green-50 rounded border break-all">{selectedCall.email}</div>
                  </div>
                )}
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Category</label>
                  <div className="mt-1 p-2 bg-indigo-50 rounded border">{selectedCall.category}</div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Status</label>
                  <div className="mt-1">
                    <div className="flex items-center gap-2">
                      {getStatusTags(selectedCall).map((tag, index) => (
                        <span key={index} className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${tag.color}`}>
                          {tag.label}
                        </span>
                      ))}
                      {selectedCall.status === 'COMPLETED' && (
                        <span className={`text-sm font-medium ${getDCColor(selectedCall)}`}>
                          {getDCText(selectedCall)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="space-y-3">
                {selectedCall.address && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Address</label>
                    <div className="mt-1 p-2 bg-gray-50 rounded border">{selectedCall.address}</div>
                  </div>
                )}
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Created By</label>
                  <div className="mt-1 p-2 bg-gray-100 rounded border">{selectedCall.createdBy}</div>
                </div>
                
                {selectedCall.assignedTo && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Assigned To</label>
                    <div className="mt-1 p-2 bg-green-100 rounded border">{selectedCall.assignedTo}</div>
                  </div>
                )}
                
                {selectedCall.completedBy && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Completed By</label>
                    <div className="mt-1 p-2 bg-blue-100 rounded border">{selectedCall.completedBy}</div>
                  </div>
                )}
                
                <div>
                  <label className="block text-sm font-medium text-gray-700">Created At</label>
                  <div className="mt-1 p-2 bg-gray-100 rounded border">
                    {new Date(selectedCall.createdAt).toLocaleDateString()} {new Date(selectedCall.createdAt).toLocaleTimeString()}
                  </div>
                </div>
                
                {selectedCall.assignedAt && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Assigned At</label>
                    <div className="mt-1 p-2 bg-green-100 rounded border">
                      {new Date(selectedCall.assignedAt).toLocaleDateString()} {new Date(selectedCall.assignedAt).toLocaleTimeString()}
                    </div>
                  </div>
                )}
                
                {selectedCall.completedAt && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Completed At</label>
                    <div className="mt-1 p-2 bg-blue-100 rounded border">
                      {new Date(selectedCall.completedAt).toLocaleDateString()} {new Date(selectedCall.completedAt).toLocaleTimeString()}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700">Problem Description</label>
              <div className="mt-1 p-3 bg-yellow-50 rounded border border-yellow-200">{selectedCall.problem}</div>
            </div>
            
            {(selectedCall.remark || selectedCall.visitedRemark) && (
              <div className="mt-4 space-y-3">
                {selectedCall.engineerRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Engineer Instructions</label>
                    <div className="mt-1 p-2 bg-blue-50 rounded border">{selectedCall.engineerRemark}</div>
                  </div>
                )}
                {selectedCall.visitedRemark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Visit History</label>
                    <div className="mt-1 p-3 bg-purple-50 rounded border border-purple-200 max-h-32 overflow-y-auto">
                      {selectedCall.visitedRemark.split('\n').map((visit, index) => (
                        <div key={index} className="text-sm text-purple-800 mb-1 last:mb-0">
                          {visit}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selectedCall.remark && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Completion Remark</label>
                    <div className="mt-1 p-2 bg-green-50 rounded border">{selectedCall.remark}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default CallTable;