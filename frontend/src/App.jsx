import { ActionButton } from './components/AsyncAction';
import usePermissions, { isCustomRole } from './store/permissionsStore';
import useBrandingStore from './store/brandingStore';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { lazy, Suspense, useEffect, useState } from 'react';

import ProtectedRoute from './components/ProtectedRoute';
import PageSkeleton from './components/LoadingSkeleton';
import Navbar from './components/Navbar';
import useAuthStore from './store/authStore';
import useSocket from './hooks/useSocket';
import { installEffects } from './utils/effects';
import { hasIndependentAuthentication, homePath } from './utils/routeAccess';
import { currentPath } from './utils/orgScope';
import { pageLoaders, preloadStartPage } from './utils/pageLoaders';

// The small entry screen stays eager to avoid a suspense delay on first sign-in.
// Business pages and spreadsheet tools remain loaded on demand.
import Login from './pages/Login';
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Dashboard = lazy(pageLoaders.Dashboard);
const SalesDashboard = lazy(pageLoaders.SalesDashboard);
const UserManagement = lazy(pageLoaders.UserManagement);
const Configuration = lazy(pageLoaders.Configuration);
const Profile = lazy(pageLoaders.Profile);
const EngineerAnalytics = lazy(pageLoaders.EngineerAnalytics);
const CategorySettings = lazy(pageLoaders.CategorySettings);
const BrandSettings = lazy(pageLoaders.BrandSettings);
const LocationSettings = lazy(pageLoaders.LocationSettings);
const CustomerDirectory = lazy(pageLoaders.CustomerDirectory);
const CarryInService = lazy(pageLoaders.CarryInService);
const DCPage = lazy(pageLoaders.DCPage);
const OrdersPage = lazy(pageLoaders.OrdersPage);
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminUserManagement = lazy(() => import('./pages/AdminUserManagement'));
const PublicCallForm = lazy(() => import('./pages/PublicCallForm'));
const PublicServiceForm = lazy(() => import('./pages/PublicServiceForm'));
const PublicSalesForm = lazy(() => import('./pages/PublicSalesForm'));
const ReviewDemo = lazy(() => import('./pages/ReviewDemo'));
const Activate = lazy(() => import('./pages/Activate'));

// A returning user's page downloads while /auth/me is still waiting, which on a cold start is the whole wake-up time.
preloadStartPage(currentPath(), useAuthStore.getState());

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { pathname } = useLocation();
  const { user, token, isInitialized, authError, initializeAuth } = useAuthStore();
  useEffect(() => installEffects(), []);
  useEffect(() => {
    const controller = new AbortController();
    useBrandingStore.getState().applyBranding({});
    let retry = null;
    // Read once, then again on focus, on a saved change (socket) and on reconnect. The timer only runs while the server
    // has not answered yet (a cold start can outlast one request), so an open sign-in page does not keep polling.
    const refresh = async () => {
      if (document.hidden) return;
      window.clearTimeout(retry);
      const answered = await useBrandingStore.getState().loadBranding(user ? token : null, controller.signal);
      if (answered || controller.signal.aborted) return;
      window.clearTimeout(retry);
      retry = window.setTimeout(refresh, 15000);
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('callflow:workspace-configuration-changed', refresh);
    window.addEventListener('callflow:reconnected', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearTimeout(retry);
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
  const showNavbar = isInitialized && user && pathname !== '/login' && !pathname.startsWith('/secreturl') && !pathname.startsWith('/share') && !['/review-demo', '/activate'].includes(pathname);
  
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
            <ActionButton type="button" onClick={() => initializeAuth()}
              className="mt-5 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white">
              Retry connection
            </ActionButton>
          </div>
        </div>
      );
    }
    return (
      <main className="crm-auth-skeleton"><PageSkeleton pathname={token ? pathname : '/login'} /></main>
    );
  }

  return (
    <div className={`crm-app ${showNavbar ? "crm-app--authenticated" : "crm-app--standalone"}`} data-sidebar-collapsed={sidebarCollapsed}>
      {showNavbar && <Navbar collapsed={sidebarCollapsed} onToggleCollapsed={() => setSidebarCollapsed(value => !value)} />}
      <main id="main-content" className="crm-main" tabIndex={-1}>
        <Suspense key={pathname} fallback={<PageSkeleton pathname={pathname} />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/share/:linkId" element={<PublicCallForm />} />
          <Route path="/share/sales/:linkId" element={<PublicSalesForm />} />
          <Route path="/share-service/:linkId" element={<PublicServiceForm />} />
          <Route path="/activate" element={<Activate />} />
          <Route path="/review-demo" element={<ReviewDemo />} />
          <Route path="/secreturl" element={<AdminLogin />} />
          <Route path="/secreturl/manage" element={<AdminUserManagement />} />
          <Route path="/" element={
            <ProtectedRoute>
              {homePath(user?.role) === '/' ? <Dashboard /> : <Navigate to={homePath(user?.role)} replace />}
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
          <Route path="/carry-in-service" element={<ProtectedRoute allowedRoles={['HOST', 'ADMIN', 'ENGINEER']}><CarryInService /></ProtectedRoute>} />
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
