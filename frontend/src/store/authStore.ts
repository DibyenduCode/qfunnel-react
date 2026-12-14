import { create } from 'zustand';
import { api, setCsrfToken } from '../api/client';
import { User, Tenant, TenantMembership, PlanLimits, PlanFeatures, WorkspacePermissions } from '../types';
import { getStoredReferralCode } from '../utils/referral';

let inFlightAuthCheck: Promise<boolean> | null = null;

interface AuthState {
  user: User | null;
  activeTenant: Tenant | null;
  role: string | null;
  permissions: WorkspacePermissions | null;
  userTenants: TenantMembership[];
  limits: PlanLimits | null;
  features: PlanFeatures | null;
  isPlatformAdmin: boolean;
  isAffiliate: boolean;
  affiliateProfile: any | null;
  isLoading: boolean;
  hasResolvedAuth: boolean;
  error: string | null;

  checkAuth: () => Promise<boolean>;
  login: (email: string, pass: string, rememberMe?: boolean) => Promise<void>;
  affiliateLogin: (email: string, pass: string, rememberMe?: boolean) => Promise<void>;
  register: (name: string, email: string, pass: string, workspace: string) => Promise<void>;
  verifyOtp: (otp: string) => Promise<void>;
  resendOtp: () => Promise<{ expires_in_minutes: number; simulated?: boolean }>;
  switchWorkspace: (tenantId: number) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
  refreshLimits: () => Promise<PlanLimits | null>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  activeTenant: null,
  role: null,
  permissions: null,
  userTenants: [],
  limits: null,
  features: null,
  isPlatformAdmin: false,
  isAffiliate: false,
  affiliateProfile: null,
  isLoading: true,
  hasResolvedAuth: false,
  error: null,

  clearError: () => set({ error: null }),

  refreshLimits: async () => {
    try {
      const data = await api.get('/api/auth/me');
      if (data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      set({
        limits: data.limits,
        features: data.features,
        role: data.role ?? get().role,
        permissions: data.permissions ?? get().permissions,
        activeTenant: data.active_tenant || get().activeTenant,
        userTenants: data.user_tenants || get().userTenants,
      });
      return data.limits || null;
    } catch {
      return null;
    }
  },

  checkAuth: async () => {
    if (inFlightAuthCheck) {
      return inFlightAuthCheck;
    }

    inFlightAuthCheck = (async () => {
      try {
        if (!get().user) {
          set({ isLoading: true, error: null });
        }
        const data = await api.get('/api/auth/me');
        if (data?.csrf_token) {
          setCsrfToken(data.csrf_token);
        }
        if (!data?.user) {
          set({
            user: null,
            activeTenant: null,
            role: null,
            permissions: null,
            userTenants: [],
            limits: null,
            features: null,
            isPlatformAdmin: false,
            isAffiliate: false,
            affiliateProfile: null,
            isLoading: false,
            hasResolvedAuth: true,
          });
          return false;
        }
        set({
          user: data.user,
          activeTenant: data.active_tenant,
          role: data.role,
          permissions: data.permissions || null,
          userTenants: data.user_tenants || [],
          limits: data.limits,
          features: data.features,
          isPlatformAdmin: Boolean(data.is_platform_admin),
          isAffiliate: Boolean(data.is_affiliate),
          affiliateProfile: data.affiliate_profile || null,
          isLoading: false,
          hasResolvedAuth: true,
        });
        return true;
      } catch {
        set({
          user: null,
          activeTenant: null,
          role: null,
          permissions: null,
          userTenants: [],
          limits: null,
          features: null,
          isPlatformAdmin: false,
          isAffiliate: false,
          affiliateProfile: null,
          isLoading: false,
          hasResolvedAuth: true,
        });
        return false;
      } finally {
        inFlightAuthCheck = null;
      }
    })();

    return inFlightAuthCheck;
  },

  login: async (email, password, rememberMe = true) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.post('/api/auth/login', {
        email,
        password,
        remember_me: Boolean(rememberMe)
      });
      if (data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      set({
        user: data.user,
        activeTenant: data.active_tenant,
        role: data.role,
        permissions: data.permissions || null,
        userTenants: data.user_tenants || [],
        isPlatformAdmin: Boolean(data.user?.is_platform_admin),
        isAffiliate: Boolean(data.user?.is_affiliate),
        affiliateProfile: null,
        isLoading: false,
        hasResolvedAuth: true,
      });
      // Fetch full limits
      get().checkAuth();
    } catch (err: any) {
      set({ error: err.message || 'Login failed', isLoading: false });
      throw err;
    }
  },

  affiliateLogin: async (email, password, rememberMe = true) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.post('/api/affiliate/login', {
        email,
        password,
        remember_me: Boolean(rememberMe),
      });
      if (data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      set({
        user: data.user,
        activeTenant: null,
        role: null,
        permissions: null,
        userTenants: [],
        limits: null,
        features: null,
        isPlatformAdmin: false,
        isAffiliate: Boolean(data.is_affiliate ?? true),
        affiliateProfile: data.affiliate_profile || null,
        isLoading: false,
        hasResolvedAuth: true,
      });
    } catch (err: any) {
      set({ error: err.message || 'Affiliate login failed', isLoading: false });
      throw err;
    }
  },

  register: async (name, email, password, workspace) => {
    set({ isLoading: true, error: null });
    try {
      const referralCode = getStoredReferralCode();
      const data = await api.post('/api/auth/register', {
        name,
        email,
        password,
        workspace,
        ...(referralCode ? { referral_code: referralCode } : {}),
      });
      if (data.csrf_token) {
        setCsrfToken(data.csrf_token);
      }
      set({
        user: data.user,
        activeTenant: data.active_tenant,
        role: data.role,
        userTenants: data.user_tenants || [],
        isPlatformAdmin: false,
        isLoading: false,
        hasResolvedAuth: true,
      });
      get().checkAuth();
    } catch (err: any) {
      set({ error: err.message || 'Registration failed', isLoading: false });
      throw err;
    }
  },

  verifyOtp: async (otp: string) => {
    set({ isLoading: true, error: null });
    try {
      const data = await api.post('/api/auth/verify-otp', { otp });
      set({
        user: data.user,
        activeTenant: data.active_tenant || get().activeTenant,
        role: data.role || get().role,
        userTenants: data.user_tenants || get().userTenants,
        isPlatformAdmin: Boolean(data.user?.is_platform_admin),
        isLoading: false,
      });
      await get().checkAuth();
    } catch (err: any) {
      set({ error: err.message || 'Verification failed', isLoading: false });
      throw err;
    }
  },

  resendOtp: async () => {
    try {
      set({ error: null });
      const data = await api.post('/api/auth/resend-otp');
      return data;
    } catch (err: any) {
      set({ error: err.message || 'Failed to resend verification code' });
      throw err;
    }
  },

  switchWorkspace: async (tenantId: number) => {
    try {
      set({ isLoading: true });
      await api.post('/api/auth/switch-workspace', { tenant_id: tenantId });
      await get().checkAuth();
    } catch (err: any) {
      set({ error: err.message || 'Could not switch workspace', isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      set({
        user: null,
        activeTenant: null,
        role: null,
        permissions: null,
        userTenants: [],
        limits: null,
        features: null,
        isPlatformAdmin: false,
        isAffiliate: false,
        affiliateProfile: null,
        isLoading: false,
        hasResolvedAuth: true,
      });
    }
  },
}));

