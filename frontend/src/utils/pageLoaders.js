import { homePath } from './routeAccess';

// One import() per signed-in page, shared by React.lazy and the start-up preload, so a page downloads once.
export const pageLoaders = {
  Dashboard: () => import('../pages/Dashboard'),
  SalesDashboard: () => import('../pages/SalesDashboard'),
  UserManagement: () => import('../pages/UserManagement'),
  Configuration: () => import('../pages/Configuration'),
  Profile: () => import('../pages/Profile'),
  EngineerAnalytics: () => import('../pages/EngineerAnalytics'),
  CategorySettings: () => import('../pages/CategorySettings'),
  BrandSettings: () => import('../pages/BrandSettings'),
  LocationSettings: () => import('../pages/LocationSettings'),
  CustomerDirectory: () => import('../pages/CustomerDirectory'),
  CarryInService: () => import('../pages/CarryInService'),
  DCPage: () => import('../pages/DCPage'),
  OrdersPage: () => import('../pages/OrdersPage'),
};

const PAGE_BY_PATH = {
  '/': 'Dashboard',
  '/sales-dashboard': 'SalesDashboard',
  '/users': 'UserManagement',
  '/configuration': 'Configuration',
  '/settings/configuration': 'Configuration',
  '/profile': 'Profile',
  '/analytics': 'EngineerAnalytics',
  '/settings/categories': 'CategorySettings',
  '/settings/brands': 'BrandSettings',
  '/settings/locations': 'LocationSettings',
  '/customers': 'CustomerDirectory',
  '/carry-in-service': 'CarryInService',
  '/dc': 'DCPage',
  '/orders': 'OrdersPage',
};

// Code only: the page still renders, and requests data, after /auth/me has confirmed the session.
export function startPage(pathname, { token, user }) {
  if (!token) return null;
  // A custom role's first page depends on permissions the server has not sent yet.
  if (pathname === '/' && user?.role?.startsWith('custom:')) return null;
  return PAGE_BY_PATH[pathname === '/' ? homePath(user?.role) : pathname] ?? null;
}

export function preloadStartPage(pathname, session) {
  const page = startPage(pathname, session);
  // A failed preload is ignored here; opening the page requests it again and reports the error.
  if (page) pageLoaders[page]().catch(() => {});
}
