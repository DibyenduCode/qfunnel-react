import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export const AffiliateRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, isAffiliate, isPlatformAdmin, isLoading, hasResolvedAuth, checkAuth } = useAuthStore();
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
          <p className="text-xs text-[#5d5f60] font-medium">Loading partner session...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAffiliate) {
    if (user && isPlatformAdmin) {
      return <Navigate to="/admin/platform" replace />;
    }
    return <Navigate to="/partner/login" state={{ from: location }} replace />;
  }

  return children;
};
