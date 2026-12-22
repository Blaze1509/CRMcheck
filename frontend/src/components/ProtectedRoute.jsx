import usePermissions, { pagesByPath, isCustomRole } from '../store/permissionsStore';
import { useLocation } from 'react-router-dom';
import React from 'react';
import { Navigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import PageSkeleton from './LoadingSkeleton';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, token } = useAuthStore();

  const { pathname } = useLocation();
  const permissions = usePermissions(state => state.permissions);

  if (!token) {
    return <Navigate to="/login" replace />;
  }
  
  if (isCustomRole(user?.role)) {
    if (!permissions) return <PageSkeleton pathname={pathname} />;
    if (permissions[pagesByPath[pathname]]?.includes('View')) return children;
    if (pathname === '/') {
      const firstPage = Object.keys(pagesByPath).find(path => permissions[pagesByPath[path]]?.includes('View'));
      if (firstPage) return <Navigate to={firstPage} replace />;
    }
    return <p role="alert" className="p-6">Your role does not have access to this page.</p>;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
