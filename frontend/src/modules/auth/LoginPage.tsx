import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { LogIn, AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';
import { SeoHelmet } from '../../components/SeoHelmet';
import { getDefaultWorkspaceHomeRoute } from '../../utils/permissions';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { user, role, permissions, isPlatformAdmin, isAffiliate, isLoading, checkAuth, login } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const intendedPlan = (searchParams.get('plan') || '').trim();

  // If already authenticated, redirect straight to the appropriate dashboard
  useEffect(() => {
    if (intendedPlan) {
      sessionStorage.setItem('qfunnel_intended_plan', intendedPlan);
    }
    const targetPlan = intendedPlan || sessionStorage.getItem('qfunnel_intended_plan') || '';

    if (user) {
      const homeRoute = getDefaultWorkspaceHomeRoute(role, isPlatformAdmin, permissions);
      if (isAffiliate) {
        navigate('/partner/dashboard', { replace: true });
      } else if (!user.email_verified_at) {
        navigate(targetPlan ? `/verify-email?plan=${encodeURIComponent(targetPlan)}` : '/verify-email', { replace: true });
      } else {
        navigate(
          isPlatformAdmin
            ? '/admin/platform'
            : targetPlan && role !== 'telecaller'
            ? `/admin/billing?plan=${encodeURIComponent(targetPlan)}`
            : homeRoute,
          { replace: true }
        );
      }
    } else {
      checkAuth().then((isAuthed) => {
        if (isAuthed) {
          const st = useAuthStore.getState();
          const u = st.user;
          const isSuper = st.isPlatformAdmin;
          const isAff = st.isAffiliate;
          const homeRoute = getDefaultWorkspaceHomeRoute(st.role, isSuper, st.permissions);
          if (isAff) {
            navigate('/partner/dashboard', { replace: true });
          } else if (u && !u.email_verified_at) {
            navigate(targetPlan ? `/verify-email?plan=${encodeURIComponent(targetPlan)}` : '/verify-email', { replace: true });
          } else {
            navigate(
              isSuper
                ? '/admin/platform'
                : targetPlan && st.role !== 'telecaller'
                ? `/admin/billing?plan=${encodeURIComponent(targetPlan)}`
                : homeRoute,
              { replace: true }
            );
          }
        }
      });
    }
  }, [user, role, permissions, isPlatformAdmin, isAffiliate, intendedPlan]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      await login(email, password, rememberMe);
      const st = useAuthStore.getState();
      const u = st.user;
      const isSuper = st.isPlatformAdmin;
      const homeRoute = getDefaultWorkspaceHomeRoute(st.role, isSuper, st.permissions);
      const targetPlan = intendedPlan || sessionStorage.getItem('qfunnel_intended_plan') || '';
      if (u && !u.email_verified_at) {
        navigate(targetPlan ? `/verify-email?plan=${encodeURIComponent(targetPlan)}` : '/verify-email');
      } else if (isSuper) {
        navigate('/admin/platform');
      } else if (targetPlan && st.role !== 'telecaller') {
        navigate(`/admin/billing?plan=${encodeURIComponent(targetPlan)}`);
      } else {
        navigate(homeRoute);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <SeoHelmet
        title="Sign In — FilterFunnel.in"
        description="Sign in to your FilterFunnel account to access workspaces and visual funnel analytics."
        noindex
      />
      <div>
        <h2 className="text-base font-bold text-[#131416]">Sign in to your account</h2>
        <p className="text-xs text-[#5d5f60] mt-1">Access your workspaces and funnel analytics</p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-[#131416] mb-1.5">Email address</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="owner@filterfunnel.in"
          className="w-full px-3.5 py-2.5 rounded-xl border border-[#e2e5e9] bg-[#f8fafc] text-xs text-[#131416] focus:bg-white focus:border-[#1d5fd6] focus:ring-1 focus:ring-[#1d5fd6] outline-hidden transition"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-xs font-semibold text-[#131416]">Password</label>
        </div>
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e2e5e9] bg-[#f8fafc] text-xs text-[#131416] focus:bg-white focus:border-[#004cfd] focus:ring-2 focus:ring-[#004cfd]/15 outline-hidden transition"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            tabIndex={-1}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8b919a] hover:text-[#131416] transition-colors rounded-md"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs pt-1">
        <label className="flex items-center gap-2 cursor-pointer select-none text-[#131416] font-medium">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="rounded border-[#e2e5e9] text-[#1d5fd6] focus:ring-0"
          />
          <span>Remember me</span>
        </label>
        <Link to="/support" className="text-[#1d5fd6] hover:underline font-medium">
          Need help?
        </Link>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full h-10 px-4 rounded-xl bg-[#1d5fd6] hover:bg-[#1853bf] text-white text-xs font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-xs cursor-pointer"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <LogIn className="w-4 h-4" />
            <span>Sign in to Dashboard</span>
          </>
        )}
      </button>

      <div className="text-center pt-2">
        <p className="text-xs text-[#5d5f60]">
          Don't have an account?{' '}
          <Link
            to={intendedPlan ? `/register?plan=${encodeURIComponent(intendedPlan)}` : '/register'}
            className="text-[#1d5fd6] font-semibold hover:underline"
          >
            Start free trial
          </Link>
        </p>
      </div>
    </form>
  );
};
