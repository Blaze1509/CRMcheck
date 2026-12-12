// These screens perform their own public-link or special-admin validation.
// Matching is intentionally bounded so similarly named private paths stay protected.
export function hasIndependentAuthentication(pathname) {
  return pathname === '/login' || pathname === '/forgot-password' ||
    pathname === '/secreturl' || pathname.startsWith('/secreturl/') ||
    pathname.startsWith('/share/') || pathname.startsWith('/share-service/');
}
