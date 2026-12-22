import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ActionButton } from './AsyncAction';
import { ContentSkeleton } from './LoadingSkeleton';
import apiClient from '../api/apiClient';
import { createCoalescedTask } from '../utils/sharedRequests';
import useAuthStore from '../store/authStore';
import { animateBellRing, animateModalSpring } from '../utils/animations';

const NotificationBell = () => {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selectedNotifications, setSelectedNotifications] = useState(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const { user } = useAuthStore();
  const bellRef = useRef(null);
  const dropdownRef = useRef(null);
  const dropdownOpen = useRef(false);
  const unreadRequest = useRef(0);
  const listRequest = useRef(0);
  const invalidateRequests = useCallback(() => {
    unreadRequest.current++;
    listRequest.current++;
  }, []);
  useEffect(() => { dropdownOpen.current = showDropdown; }, [showDropdown]);

  // Event, focus, visibility and reconnect bursts share one request plus at most one trailing refresh.
  const [fetchUnreadCount] = useState(() => createCoalescedTask(async () => {
    const requestId = ++unreadRequest.current;
    try {
      const response = await apiClient.get('/notifications/unread-count');
      if (requestId === unreadRequest.current) setUnreadCount(response.data.count);
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  }));

  useEffect(() => {
    if (unreadCount > 0 && bellRef.current) {
      animateBellRing(bellRef.current);
    }
  }, [unreadCount]);

  const fetchNotifications = async () => {
    const requestId = ++listRequest.current;
    setLoadingList(true);
    try {
      const response = await apiClient.get('/notifications');
      if (requestId === listRequest.current) setNotifications(response.data || []);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      if (requestId === listRequest.current) setLoadingList(false);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await apiClient.put(`/notifications/${notificationId}/read`);
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const deleteNotifications = async (notificationIds) => {
    const owner = user.id;
    setDeleting(true);
    try {
      if (notificationIds.length === 1) {
        await apiClient.delete(`/notifications/${notificationIds[0]}`);
      } else {
        await apiClient.post('/notifications/bulk-delete', {
          notificationIds
        });
      }
      
      if (useAuthStore.getState().user?.id !== owner) return;
      setNotifications(prev => prev.filter(n => !notificationIds.includes(n.id)));
      setSelectedNotifications(new Set());
      setSelectAll(false);
      await fetchUnreadCount();
    } catch (error) {
      if (useAuthStore.getState().user?.id !== owner) return;
      console.error('Failed to delete notifications:', error);
      await Promise.all([fetchNotifications(), fetchUnreadCount()]);
      throw error;
    } finally {
      if (useAuthStore.getState().user?.id === owner) setDeleting(false);
    }
  };

  const handleSelectNotification = (notificationId) => {
    setSelectedNotifications(prev => {
      const newSet = new Set(prev);
      if (newSet.has(notificationId)) {
        newSet.delete(notificationId);
      } else {
        newSet.add(notificationId);
      }
      setSelectAll(newSet.size === notifications.length);
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedNotifications(new Set());
    } else {
      setSelectedNotifications(new Set(notifications.map(n => n.id)));
    }
    setSelectAll(!selectAll);
  };

  const handleDeleteSelected = () => {
    if (selectedNotifications.size > 0) {
      return deleteNotifications(Array.from(selectedNotifications));
    }
  };

  useEffect(() => {
    setUnreadCount(0);
    setDeleting(false);
    setLoadingList(false);
    setNotifications([]);
    setSelectedNotifications(new Set());
    setSelectAll(false);
    if (!user?.id) return;
    const reconcile = () => {
      if (document.visibilityState === 'hidden') return;
      fetchUnreadCount();
      if (dropdownOpen.current) fetchNotifications();
    };
    const handleNotificationUpdate = (event) => {
      const notification = event.detail;
      if (notification && notification.userId !== user.username) return;
      // The server count is authoritative: never fetch it and also increment locally.
      fetchUnreadCount();
      if (!dropdownOpen.current) return;
      if (notification?.id) {
        setNotifications(previous => [notification, ...previous.filter(n => n.id !== notification.id)].slice(0, 50));
      } else {
        fetchNotifications();
      }
    };
    fetchUnreadCount();
    window.addEventListener('notification_update', handleNotificationUpdate);
    window.addEventListener('focus', reconcile);
    document.addEventListener('visibilitychange', reconcile);
    // Recovery fallback for cross-tab changes; normal notifications arrive through the socket.
    const interval = setInterval(reconcile, 5 * 60 * 1000);
    return () => {
      invalidateRequests();
      fetchUnreadCount.cancel();
      window.removeEventListener('notification_update', handleNotificationUpdate);
      window.removeEventListener('focus', reconcile);
      document.removeEventListener('visibilitychange', reconcile);
      clearInterval(interval);
    };
  }, [user?.id, user?.username, invalidateRequests, fetchUnreadCount]);

  useEffect(() => {
    if (showDropdown) {
      fetchNotifications();
      setSelectedNotifications(new Set());
      setSelectAll(false);
      if (dropdownRef.current) {
        animateModalSpring(dropdownRef.current);
      }
      const onKeyDown = (event) => {
        if (event.key === 'Escape') {
          setShowDropdown(false);
          bellRef.current?.focus();
        }
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }
  }, [showDropdown]);

  if (!user) return null;

  return (
    <div className="relative">
      <button
        ref={bellRef}
        aria-label="Notifications"
        aria-expanded={showDropdown}
        onClick={() => setShowDropdown(!showDropdown)}
        className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
          showDropdown ? 'bg-brand-light text-brand' : 'text-gray-600 hover:text-brand hover:bg-gray-100'
        }`}
        title="Notifications"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-brand text-white text-[10px] font-bold rounded-md px-1 min-w-[16px] h-4 flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <div ref={dropdownRef} className="crm-notification-popover crm-panel absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-lg shadow-2xl border border-stroke z-50 max-h-[80vh] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-stroke bg-canvas flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-brand-light text-brand flex items-center justify-center">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <h3 className="font-bold text-charcoal text-sm">Notifications</h3>
            </div>
            {notifications.length > 0 && (
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-gray-600 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectAll}
                    disabled={deleting}
                    onChange={handleSelectAll}
                    className="accent-brand rounded"
                  />
                  All
                </label>
                {selectedNotifications.size > 0 && (
                  <ActionButton type="button"
                    onClick={handleDeleteSelected}
                    className="bg-brand text-white px-2.5 py-1 rounded-md text-[10px] font-bold hover:bg-brand-dark transition-colors shadow-xs"
                  >
                    Delete ({selectedNotifications.size})
                  </ActionButton>
                )}
              </div>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto divide-y divide-stroke">
            {loadingList && notifications.length === 0 ? <ContentSkeleton label="notifications" /> : notifications.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-xs font-medium">
                No notifications to display
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-3.5 transition-colors ${
                    !notification.isRead && notification.type !== 'VISITED_DUPLICATE_CALL' ? 'bg-brand-light/20' : 'hover:bg-gray-50'
                  } ${selectedNotifications.has(notification.id) ? 'bg-amber-50/50' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    <input aria-label="Select record"
                      type="checkbox"
                      checked={selectedNotifications.has(notification.id)}
                      disabled={deleting}
                      onChange={() => handleSelectNotification(notification.id)}
                      className="mt-1 flex-shrink-0 accent-brand rounded"
                      onClick={(e) => e.stopPropagation()}
                    />
                    <ActionButton type="button"
                      className="flex-1 min-w-0 text-left"
                      onClick={() => !notification.isRead && markAsRead(notification.id)}
                    >
                      <span className={`block text-xs break-words leading-relaxed ${
                        !notification.isRead ? 'font-bold text-charcoal' : 'text-gray-600'
                      } ${
                        notification.type === 'VISITED_DUPLICATE_CALL' ? 'text-brand font-bold' : ''
                      }`}>
                        {notification.message}
                      </span>
                      <span className="block text-[10px] text-gray-400 mt-1 font-medium">
                        {new Date(notification.createdAt).toLocaleString()}
                      </span>
                    </ActionButton>
                    {!notification.isRead && (
                      <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0 bg-brand"></div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          
          {notifications.length > 0 && (
            <div className="p-2.5 border-t border-stroke bg-canvas text-center">
              <button
                onClick={() => setShowDropdown(false)}
                className="text-xs font-bold text-gray-500 hover:text-charcoal tracking-wider"
              >
                Close
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
