import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { SuperAdminRoute } from './SuperAdminRoute';
import { AffiliateRoute } from './AffiliateRoute';
import { useAuthStore } from '../store/authStore';

// Eagerly keep primary landing, login, and quiz runner routes fast without lazy waterfalls
import { HomePage } from '../modules/home/HomePage';
import { LoginPage } from '../modules/auth/LoginPage';
import { RegisterPage } from '../modules/auth/RegisterPage';
import { QuizRunnerPage } from '../modules/runner/QuizRunnerPage';

function lazyNamed<T extends React.ComponentType<any>>(
  loader: () => Promise<Record<string, any>>,
  exportName: string
): React.LazyExoticComponent<T> {
  return lazy(() => loader().then((mod) => ({ default: mod[exportName] as T })));
}

// Layouts lazy-loaded only when entering protected consoles
const AdminLayout = lazyNamed(() => import('../layouts/AdminLayout'), 'AdminLayout');
const SuperAdminLayout = lazyNamed(() => import('../layouts/SuperAdminLayout'), 'SuperAdminLayout');
const AffiliateLayout = lazyNamed(() => import('../layouts/AffiliateLayout'), 'AffiliateLayout');

// Public secondary / legal / auth OTP pages
const AboutPage = lazyNamed(() => import('../modules/company/AboutPage'), 'AboutPage');
const SupportPage = lazyNamed(() => import('../modules/company/SupportPage'), 'SupportPage');
const PrivacyPage = lazyNamed(() => import('../modules/legal/PrivacyPage'), 'PrivacyPage');
const TermsPage = lazyNamed(() => import('../modules/legal/TermsPage'), 'TermsPage');
const CookiePolicyPage = lazyNamed(() => import('../modules/legal/CookiePolicyPage'), 'CookiePolicyPage');
const DynamicLegalPage = lazyNamed(() => import('../modules/legal/DynamicLegalPage'), 'DynamicLegalPage');
const EmailVerificationPage = lazyNamed(() => import('../modules/auth/EmailVerificationPage'), 'EmailVerificationPage');

// Partner Portal pages
const AffiliateLoginPage = lazyNamed(() => import('../modules/affiliate/AffiliateLoginPage'), 'AffiliateLoginPage');
const AffiliateDashboardPage = lazyNamed(() => import('../modules/affiliate/AffiliateDashboardPage'), 'AffiliateDashboardPage');
const AffiliateProfilePage = lazyNamed(() => import('../modules/affiliate/AffiliateProfilePage'), 'AffiliateProfilePage');

// Workspace / Tenant pages (including heavy @xyflow/react builder & Chart.js analytics)
const DashboardPage = lazyNamed(() => import('../modules/dashboard/DashboardPage'), 'DashboardPage');
const FunnelsListPage = lazyNamed(() => import('../modules/funnels/FunnelsListPage'), 'FunnelsListPage');
const CreateFunnelPage = lazyNamed(() => import('../modules/funnels/CreateFunnelPage'), 'CreateFunnelPage');
const TemplateLibraryPage = lazyNamed(() => import('../modules/templates/TemplateLibraryPage'), 'TemplateLibraryPage');
const FunnelSettingsPage = lazyNamed(() => import('../modules/funnels/FunnelSettingsPage'), 'FunnelSettingsPage');
const BuilderPage = lazyNamed(() => import('../modules/builder/BuilderPage'), 'BuilderPage');
const SubmissionsPage = lazyNamed(() => import('../modules/submissions/SubmissionsPage'), 'SubmissionsPage');
const LeadDetailPage = lazyNamed(() => import('../modules/submissions/LeadDetailPage'), 'LeadDetailPage');
const AnalyticsPage = lazyNamed(() => import('../modules/analytics/AnalyticsPage'), 'AnalyticsPage');
const TeamPage = lazyNamed(() => import('../modules/team/TeamPage'), 'TeamPage');
const WebhooksPage = lazyNamed(() => import('../modules/webhooks/WebhooksPage'), 'WebhooksPage');
const BillingPage = lazyNamed(() => import('../modules/billing/BillingPage'), 'BillingPage');
const SettingsPage = lazyNamed(() => import('../modules/settings/SettingsPage'), 'SettingsPage');

// Super Admin Platform Console pages
const SuperadminDashboard = lazyNamed(() => import('../modules/platform/SuperadminDashboard'), 'SuperadminDashboard');
const SuperadminTemplatesPage = lazyNamed(() => import('../modules/platform/SuperadminTemplatesPage'), 'SuperadminTemplatesPage');
const SuperadminCustomers = lazyNamed(() => import('../modules/platform/SuperadminCustomers'), 'SuperadminCustomers');
const SuperadminPlans = lazyNamed(() => import('../modules/platform/SuperadminPlans'), 'SuperadminPlans');
const SuperadminPromoCodes = lazyNamed(() => import('../modules/platform/SuperadminPromoCodes'), 'SuperadminPromoCodes');
const SuperadminAffiliates = lazyNamed(() => import('../modules/platform/SuperadminAffiliates'), 'SuperadminAffiliates');
const SuperadminSalesReports = lazyNamed(() => import('../modules/platform/SuperadminSalesReports'), 'SuperadminSalesReports');
const SuperadminGateways = lazyNamed(() => import('../modules/platform/SuperadminGateways'), 'SuperadminGateways');
const SuperadminLegalPages = lazyNamed(() => import('../modules/platform/SuperadminLegalPages'), 'SuperadminLegalPages');
const SuperadminSupportTickets = lazyNamed(() => import('../modules/platform/SuperadminSupportTickets'), 'SuperadminSupportTickets');
const SuperadminDocs = lazyNamed(() => import('../modules/platform/SuperadminDocs'), 'SuperadminDocs');
const SuperadminProfile = lazyNamed(() => import('../modules/platform/SuperadminProfile'), 'SuperadminProfile');
const SuperadminEmailSettings = lazyNamed(() => import('../modules/platform/SuperadminEmailSettings'), 'SuperadminEmailSettings');
const SuperadminLogs = lazyNamed(() => import('../modules/platform/SuperadminLogs'), 'SuperadminLogs');

const RouteLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center bg-[#f8fafc]">
    <div className="w-7 h-7 border-3 border-[#1d5fd6] border-t-transparent rounded-full animate-spin" />
  </div>
);

const RouteFallback: React.FC = () => {
  const { isPlatformAdmin, isAffiliate } = useAuthStore();
  if (isAffiliate) {
    return <Navigate to="/partner/dashboard" replace />;
  }
  return <Navigate to={isPlatformAdmin ? '/admin/platform' : '/admin/dashboard'} replace />;
};

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        {/* Public Pages with Marketing Header & Comprehensive Footer */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/contact" element={<SupportPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/cookies" element={<CookiePolicyPage />} />
          <Route path="/cookie-policy" element={<CookiePolicyPage />} />
          <Route path="/refund-policy" element={<DynamicLegalPage defaultSlug="refund-policy" />} />
          <Route path="/legal/:slug" element={<DynamicLegalPage />} />
          <Route path="/pages/:slug" element={<DynamicLegalPage />} />
        </Route>

        {/* Public Visitor Quiz Runner */}
        <Route path="/quiz/:slug" element={<QuizRunnerPage />} />
        <Route path="/funnel/:slug" element={<QuizRunnerPage />} />
        <Route path="/qfunnel2/quiz/:slug" element={<QuizRunnerPage />} />
        <Route path="/qfunnel2/funnel/:slug" element={<QuizRunnerPage />} />

        {/* Authentication */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/partner/login" element={<AffiliateLoginPage />} />
        </Route>
        <Route path="/verify-email" element={<EmailVerificationPage />} />
        <Route path="/dashboard" element={<Navigate to="/admin/dashboard" replace />} />

        {/* Dedicated Partner Portal */}
        <Route path="/partner" element={<Navigate to="/partner/dashboard" replace />} />
        <Route
          element={
            <AffiliateRoute>
              <AffiliateLayout />
            </AffiliateRoute>
          }
        >
          <Route path="/partner/dashboard" element={<AffiliateDashboardPage />} />
          <Route path="/partner/profile" element={<AffiliateProfilePage />} />
        </Route>

        {/* Fullscreen Visual Builder */}
        <Route
          path="/admin/funnels/:id/builder"
          element={
            <ProtectedRoute>
              <BuilderPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Tenant Admin Workspace */}
        <Route
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/admin/dashboard" element={<DashboardPage />} />
          <Route path="/admin/templates" element={<TemplateLibraryPage />} />
          <Route path="/admin/funnels" element={<FunnelsListPage />} />
          <Route path="/admin/funnels/create" element={<CreateFunnelPage />} />
          <Route path="/admin/funnels/:id/settings" element={<FunnelSettingsPage />} />
          <Route path="/admin/submissions" element={<SubmissionsPage />} />
          <Route path="/admin/submissions/:id" element={<LeadDetailPage />} />
          <Route path="/admin/analytics" element={<AnalyticsPage />} />
          <Route path="/admin/team" element={<TeamPage />} />
          <Route path="/admin/webhooks" element={<WebhooksPage />} />
          <Route path="/admin/billing" element={<BillingPage />} />
          <Route path="/admin/settings" element={<SettingsPage />} />
        </Route>

        {/* Super Admin Platform Console */}
        <Route
          element={
            <SuperAdminRoute>
              <SuperAdminLayout />
            </SuperAdminRoute>
          }
        >
          <Route path="/admin/platform" element={<SuperadminDashboard />} />
          <Route path="/admin/platform/templates" element={<SuperadminTemplatesPage />} />
          <Route path="/admin/platform/customers" element={<SuperadminCustomers />} />
          <Route path="/admin/platform/plans" element={<SuperadminPlans />} />
          <Route path="/admin/platform/promo-codes" element={<SuperadminPromoCodes />} />
          <Route path="/admin/platform/affiliates" element={<SuperadminAffiliates />} />
          <Route path="/admin/platform/sales-reports" element={<SuperadminSalesReports />} />
          <Route path="/admin/platform/payment-gateways" element={<SuperadminGateways />} />
          <Route path="/admin/platform/email-settings" element={<SuperadminEmailSettings />} />
          <Route path="/admin/platform/legal-pages" element={<SuperadminLegalPages />} />
          <Route path="/admin/platform/support-tickets" element={<SuperadminSupportTickets />} />
          <Route path="/admin/platform/docs" element={<SuperadminDocs />} />
          <Route path="/admin/platform/profile" element={<SuperadminProfile />} />
          <Route path="/admin/platform/logs" element={<SuperadminLogs />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<RouteFallback />} />
      </Routes>
    </Suspense>
  );
};
