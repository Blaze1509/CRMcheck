import usePermissions, { isCustomRole } from './store/permissionsStore';
import useBrandingStore from './store/brandingStore';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { lazy, Suspense, useEffect, useState } from 'react';

import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import useAuthStore from './store/authStore';
import useSocket from './hooks/useSocket';
import { installEffects } from './utils/effects';
import { hasIndependentAuthentication } from './utils/routeAccess';

// The small entry screen stays eager to avoid a suspense delay on first sign-in.
// Business pages and spreadsheet tools remain loaded on demand.
import Login from './pages/Login';
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const SalesDashboard = lazy(() => import('./pages/SalesDashboard'));
const UserManagement = lazy(() => import('./pages/UserManagement'));
const Configuration = lazy(() => import('./pages/Configuration'));
const Profile = lazy(() => import('./pages/Profile'));
const EngineerAnalytics = lazy(() => import('./pages/EngineerAnalytics'));
const CategorySettings = lazy(() => import('./pages/CategorySettings'));
const BrandSettings = lazy(() => import('./pages/BrandSettings'));
const LocationSettings = lazy(() => import('./pages/LocationSettings'));
const CustomerDirectory = lazy(() => import('./pages/CustomerDirectory'));
const CarryInService = lazy(() => import('./pages/CarryInService'));
const DCPage = lazy(() => import('./pages/DCPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminUserManagement = lazy(() => import('./pages/AdminUserManagement'));
const PublicCallForm = lazy(() => import('./pages/PublicCallForm'));
const PublicServiceForm = lazy(() => import('./pages/PublicServiceForm'));
const PublicSalesForm = lazy(() => import('./pages/PublicSalesForm'));

function RouteLoading() {
  return (
    <div className="crm-route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page...</span>
      <div className="crm-loading-heading" aria-hidden="true" />
      <div className="crm-loading-overview" aria-hidden="true"><div /><div><span /><span /><span /></div></div>
      <div className="crm-loading-panel" aria-hidden="true" />
    </div>
  );
}

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { pathname } = useLocation();
  const { user, token, isInitialized, authError, initializeAuth } = useAuthStore();
  useEffect(() => installEffects(), []);
  useEffect(() => {
    const controller = new AbortController();
    useBrandingStore.getState().applyBranding({});
    const refresh = () => {
      if (!document.hidden) useBrandingStore.getState().loadBranding(user ? token : null, controller.signal);
    };
    refresh();
    const interval = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    window.addEventListener('callflow:workspace-configuration-changed', refresh);
    window.addEventListener('callflow:reconnected', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('callflow:workspace-configuration-changed', refresh);
      window.removeEventListener('callflow:reconnected', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [user?.id, token]);
  useEffect(() => {
    usePermissions.setState({ permissions: null });
    if (!isInitialized || !token || !isCustomRole(user?.role)) return;
    const controller = new AbortController();
    const refresh = () => usePermissions.getState().refresh(controller.signal);
    refresh();
    window.addEventListener('callflow:workspace-configuration-changed', refresh);
    window.addEventListener('callflow:reconnected', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('callflow:workspace-configuration-changed', refresh);
      window.removeEventListener('callflow:reconnected', refresh);
    };
  }, [isInitialized, token, user?.role]);
  const showNavbar = isInitialized && user && pathname !== '/login' && !pathname.startsWith('/secreturl') && !pathname.startsWith('/share');
  
  // Initialize auth on app startup
  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);
  
  // Initialize WebSocket connection for real-time notifications
  useSocket();

  // Show loading while initializing
  if (!isInitialized && !hasIndependentAuthentication(pathname)) {
    if (authError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
          <div role="alert" className="crm-panel max-w-md rounded-lg border border-stroke bg-white p-6 text-center">
            <h1 className="text-lg font-bold text-charcoal">Connection temporarily unavailable</h1>
            <p className="mt-3 text-sm text-charcoal-muted">{authError}</p>
            <button type="button" onClick={() => initializeAuth()}
              className="mt-5 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white">
              Retry connection
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center min-h-screen bg-canvas">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand mx-auto mb-4"></div>
          <p className="text-charcoal-muted font-medium text-sm">Loading CallFlow Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`crm-app ${showNavbar ? "crm-app--authenticated" : "crm-app--standalone"}`} data-sidebar-collapsed={sidebarCollapsed}>
      {showNavbar && <Navbar collapsed={sidebarCollapsed} onToggleCollapsed={() => setSidebarCollapsed(value => !value)} />}
      <main id="main-content" className="crm-main" tabIndex={-1}>
        <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/share/:linkId" element={<PublicCallForm />} />
          <Route path="/share/sales/:linkId" element={<PublicSalesForm />} />
          <Route path="/share-service/:linkId" element={<PublicServiceForm />} />
          <Route path="/secreturl" element={<AdminLogin />} />
          <Route path="/secreturl/manage" element={<AdminUserManagement />} />
          <Route path="/" element={
            <ProtectedRoute>
              {['SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'].includes(user?.role)
              ? <Navigate to="/sales-dashboard" replace />
              : ['ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS'].includes(user?.role)
              ? <Navigate to="/orders" replace />
              : <Dashboard />}
            </ProtectedRoute>
          } />
          <Route path="/sales-dashboard" element={<ProtectedRoute allowedRoles={['HOST', 'SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN']}><SalesDashboard /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute allowedRoles={['HOST', 'ACCOUNTANT', 'SALES_EXECUTIVE', 'COMPANY_PAYROLL', 'SALES_ADMIN', 'COMPANY_BASED_ACCESS']}><OrdersPage /></ProtectedRoute>} />
          <Route path="/configuration" element={<ProtectedRoute allowedRoles={['HOST']}><Configuration /></ProtectedRoute>} />
          <Route path="/settings/configuration" element={<Navigate to="/configuration" replace />} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/users" element={<ProtectedRoute allowedRoles={['HOST']}><UserManagement /></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute allowedRoles={['HOST']}><EngineerAnalytics /></ProtectedRoute>} />
          <Route path="/customers" element={<ProtectedRoute allowedRoles={['HOST']}><CustomerDirectory /></ProtectedRoute>} />
          <Route path="/carry-in-service" element={<ProtectedRoute><CarryInService /></ProtectedRoute>} />
          <Route path="/dc" element={<ProtectedRoute allowedRoles={['HOST', 'ADMIN']}><DCPage /></ProtectedRoute>} />
          <Route path="/settings/categories" element={<ProtectedRoute allowedRoles={['HOST']}><CategorySettings /></ProtectedRoute>} />
          <Route path="/settings/brands" element={<ProtectedRoute allowedRoles={['HOST']}><BrandSettings /></ProtectedRoute>} />
          <Route path="/settings/locations" element={<ProtectedRoute allowedRoles={['HOST']}><LocationSettings /></ProtectedRoute>} />
        </Routes>
        </Suspense>
      </main>
      <Toaster position="top-right" toastOptions={{ className: "crm-toast", duration: 4000 }} />
    </div>
  );
}

export default App
