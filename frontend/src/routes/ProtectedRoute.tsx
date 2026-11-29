// ============================================================
// ProtectedRoute — HOC untuk proteksi route berdasarkan role
// ============================================================

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isAuthenticated, getUserRole } from '../lib/auth';
import LoadingSkeleton from '../components/LoadingSkeleton';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'user' | 'admin';
}

export default function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const location = useLocation();

  if (!isAuthenticated()) {
    const loginPath = requiredRole === 'admin' ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (requiredRole) {
    const role = getUserRole();
    if (role !== requiredRole) {
      // Jika user role=admin mencoba akses user pages, redirect ke admin
      if (role === 'admin') {
        return <Navigate to="/admin/dashboard" replace />;
      }
      // Jika role=user mencoba akses admin pages, redirect ke user
      return <Navigate to="/upload" replace />;
    }
  }

  // Show loading skeleton saat cek auth
  const token = localStorage.getItem('coral_bhd_token');
  if (!token) {
    return <LoadingSkeleton />;
  }

  return <>{children}</>;
}
