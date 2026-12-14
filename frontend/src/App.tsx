import React from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { AppRoutes } from './routes/AppRoutes';
import { TopProgressBar } from './components/TopProgressBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useAuthStore } from './store/authStore';
import { captureAndTrackReferral } from './utils/referral';

const AuthBootstrap: React.FC = () => {
  const { checkAuth } = useAuthStore();
  React.useEffect(() => {
    checkAuth();
  }, []);
  return null;
};

const ReferralBootstrap: React.FC = () => {
  const location = useLocation();
  React.useEffect(() => {
    captureAndTrackReferral(location.search, location.pathname);
  }, [location.search, location.pathname]);
  return null;
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  const routerBase =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/qfunnel2')
      ? '/qfunnel2'
      : '/';

  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter basename={routerBase}>
          <AuthBootstrap />
          <ReferralBootstrap />
          <TopProgressBar />
          <ErrorBoundary>
            <AppRoutes />
          </ErrorBoundary>
        </BrowserRouter>
      </QueryClientProvider>
    </HelmetProvider>
  );
};

export default App;

