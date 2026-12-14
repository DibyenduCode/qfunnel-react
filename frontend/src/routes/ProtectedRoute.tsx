import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, isPlatformAdmin, isAffiliate, isLoading, hasResolvedAuth, checkAuth } = useAuthStore();
  const location = useLocation();

  useEffect(() => {
    if (!user && !hasResolvedAuth) {
      checkAuth();
    }
  }, [user, hasResolvedAuth]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#1d5fd6] border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-[#5d5f60] font-medium">Loading session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Platform super admins operate exclusively in the Super Admin Console
  if (isPlatformAdmin) {
    return <Navigate to="/admin/platform" replace />;
  }

  // Affiliate members operate exclusively in the Affiliate Portal
  if (isAffiliate) {
    return <Navigate to="/partner/dashboard" replace />;
  }

  // Gated: Users MUST verify their email with OTP before accessing the dashboard
  if (!user.email_verified_at) {
    return <Navigate to="/verify-email" replace />;
  }

  return children;
};

