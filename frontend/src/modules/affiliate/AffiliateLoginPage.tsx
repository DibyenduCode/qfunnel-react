import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { api } from '../../api/client';
import {
  LogIn,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  Award,
  ShieldCheck,
  KeyRound,
  ArrowLeft,
  CheckCircle,
  Mail,
} from 'lucide-react';
import { SeoHelmet } from '../../components/SeoHelmet';

export const AffiliateLoginPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'forgot_request' | 'forgot_reset'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { user, isAffiliate, isPlatformAdmin, checkAuth, affiliateLogin } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      if (isAffiliate) {
        navigate('/partner/dashboard', { replace: true });
      } else if (isPlatformAdmin) {
        navigate('/admin/platform', { replace: true });
      }
      return;
    }

    checkAuth().then((isAuthed) => {
      if (isAuthed) {
        const st = useAuthStore.getState();
        if (st.isAffiliate) {
          navigate('/partner/dashboard', { replace: true });
        } else if (st.isPlatformAdmin) {
          navigate('/admin/platform', { replace: true });
        }
      }
    });
  }, [user, isAffiliate, isPlatformAdmin]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await affiliateLogin(email, password, rememberMe);
      navigate('/partner/dashboard', { replace: true });
    } catch (err: any) {
      setErrorMsg(err.message || 'Affiliate sign in failed. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await api.post('/api/affiliate/forgot-password', { email: resetEmail.trim() });
      setSuccessMsg(
        res?.message ||
          `If an active affiliate account exists for ${resetEmail.trim()}, a 6-digit reset code has been sent.`
      );
      setMode('forgot_reset');
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not send reset code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/api/affiliate/reset-password', {
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        password: newPassword,
        confirm_password: confirmNewPassword,
      });
      setEmail(resetEmail.trim());
      setPassword('');
      setResetOtp('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('login');
      setSuccessMsg('Password reset successful! Sign in below with your new password.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset password. Check your code and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SeoHelmet
        title="Affiliate Partner Login | FilterFunnel"
        description="Dedicated login portal for authorized FilterFunnel affiliate partners."
        noindex
      />

      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eef4ff] text-[#1d5fd6] border border-[#bfdbfe]">
          <Award className="w-3 h-3" />
          Affiliate Partner Portal
        </div>
        <h2 className="text-xl font-bold text-[#131416] pt-1">
          {mode === 'login'
            ? 'Partner Sign In'
            : mode === 'forgot_request'
            ? 'Reset Partner Password'
            : 'Enter Reset Code & New Password'}
        </h2>
        <p className="text-xs text-[#5d5f60]">
          {mode === 'login'
            ? 'Access your referral link, click analytics, special coupon usage, and commission earnings.'
            : mode === 'forgot_request'
            ? 'Enter your affiliate partner email to receive a 6-digit password reset code.'
            : `Enter the 6-digit code sent to ${resetEmail} and choose a new password.`}
        </p>
      </div>

      {successMsg && (
        <div className="p-3 bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl flex items-center gap-2 text-xs text-[#166534]">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-xl flex items-center gap-2 text-xs text-[#991b1b]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* MODE 1: AFFILIATE SIGN IN */}
      {mode === 'login' && (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">Partner Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@domain.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#e2e5e9] bg-white text-sm text-[#131416] placeholder-[#5d5f60]/50 focus:outline-none focus:border-[#1d5fd6] focus:ring-2 focus:ring-[#1d5fd6]/15 transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#131416]">Password</label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email.trim());
                  setErrorMsg('');
                  setSuccessMsg('');
                  setMode('forgot_request');
                }}
                className="text-xs font-semibold text-[#1d5fd6] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e2e5e9] bg-white text-sm text-[#131416] placeholder-[#5d5f60]/50 focus:outline-none focus:border-[#1d5fd6] focus:ring-2 focus:ring-[#1d5fd6]/15 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5d5f60] hover:text-[#131416] transition"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer select-none group">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-[#e2e5e9] text-[#1d5fd6] focus:ring-[#1d5fd6]/20"
              />
              <span className="text-xs text-[#5d5f60] group-hover:text-[#131416] transition">
                Keep me signed in
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-[#1d5fd6] hover:bg-[#154bb3] disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            <span>{isSubmitting ? 'Signing in...' : 'Sign in to Affiliate Portal'}</span>
          </button>
        </form>
      )}

      {/* MODE 2: REQUEST PASSWORD RESET CODE */}
      {mode === 'forgot_request' && (
        <form onSubmit={handleRequestResetSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">Partner Email</label>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="partner@domain.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#e2e5e9] bg-white text-sm text-[#131416] placeholder-[#5d5f60]/50 focus:outline-none focus:border-[#1d5fd6] focus:ring-2 focus:ring-[#1d5fd6]/15 transition"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-[#1d5fd6] hover:bg-[#154bb3] disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            <span>{isSubmitting ? 'Sending Code...' : 'Send Reset Code'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setSuccessMsg('');
              setMode('login');
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5d5f60] hover:text-[#131416] py-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Partner Sign In</span>
          </button>
        </form>
      )}

      {/* MODE 3: VERIFY CODE & SET NEW PASSWORD */}
      {mode === 'forgot_reset' && (
        <form onSubmit={handleCompleteResetSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">6-Digit Reset Code</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={resetOtp}
              onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#e2e5e9] bg-white text-sm font-mono tracking-widest text-[#131416] placeholder-[#5d5f60]/50 focus:outline-none focus:border-[#1d5fd6] focus:ring-2 focus:ring-[#1d5fd6]/15 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">New Password (min 8 chars)</label>
            <div className="relative">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#e2e5e9] bg-white text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6] focus:ring-2 focus:ring-[#1d5fd6]/15 transition"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5d5f60] hover:text-[#131416] transition"
                title={showNewPassword ? 'Hide password' : 'Show password'}
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">Confirm New Password</label>
            <input
              type={showNewPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#e2e5e9] bg-white text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6] focus:ring-2 focus:ring-[#1d5fd6]/15 transition"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-[#1d5fd6] hover:bg-[#154bb3] disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            <span>{isSubmitting ? 'Updating Password...' : 'Reset Password'}</span>
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setSuccessMsg('');
                setMode('forgot_request');
              }}
              className="text-[#1d5fd6] font-semibold hover:underline cursor-pointer"
            >
              Resend / change email
            </button>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setSuccessMsg('');
                setMode('login');
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#5d5f60] hover:text-[#131416] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        </form>
      )}

      <div className="pt-3 border-t border-[#e2e5e9] flex items-center justify-center gap-1.5 text-[11px] text-[#5d5f60]">
        <ShieldCheck className="w-3.5 h-3.5 text-[#15803d]" />
        <span>Invite-only partner access provisioned by the platform administrator.</span>
      </div>
    </div>
  );
};
