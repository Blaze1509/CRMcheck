// These screens perform their own public-link or special-admin validation.
// Matching is intentionally bounded so similarly named private paths stay protected.
export function hasIndependentAuthentication(pathname) {
  return pathname === '/login' || pathname === '/forgot-password' || ['/review-demo', '/activate'].includes(pathname) ||
    pathname === '/secreturl' || pathname.startsWith('/secreturl/') ||
    pathname.startsWith('/share/') || pathname.startsWith('/share-service/');
}

// Where "/" leads for each built-in role; everyone else stays on the service dashboard.
export function homePath(role) {
  if (['SALES_EXECUTIVE', 'TALLY_CALLER', 'SALES_ADMIN'].includes(role)) return '/sales-dashboard';
  if (['ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS'].includes(role)) return '/orders';
  return '/';
}
