import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import {
  User,
  Mail,
  KeyRound,
  Save,
  Loader2,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

export const AffiliateProfilePage: React.FC = () => {
  const { user, checkAuth } = useAuthStore();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdError, setPwdError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
    }
  }, [user?.name, user?.email]);

  const emailChanged =
    email.trim().toLowerCase() !== (user?.email || '').trim().toLowerCase();

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileError('');

    if (emailChanged && !emailConfirmPassword) {
      setProfileError('Please enter your current password to confirm changing your email ID.');
      return;
    }

    try {
      setSavingProfile(true);
      await api.post('/api/affiliate/profile', {
        name: name.trim(),
        email: email.trim(),
        current_password: emailConfirmPassword,
      });
      await checkAuth();
      setEmailConfirmPassword('');
      setProfileMsg('Profile updated successfully.');
    } catch (err: any) {
      setProfileError(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdError('');

    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    try {
      setSavingPassword(true);
      await api.post('/api/affiliate/profile/password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdMsg('Password changed successfully.');
    } catch (err: any) {
      setPwdError(err.message || 'Failed to change password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Link
            to="/partner/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d5fd6] hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Partner Dashboard</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold text-[#131416]">
            Partner Profile & Security
          </h1>
          <p className="text-xs sm:text-sm text-[#5d5f60] mt-0.5">
            Update your partner account name, login email ID, or password.
          </p>
        </div>
      </div>

      {/* Section 1: Name & Email ID */}
      <form
        onSubmit={handleProfileSave}
        className="bg-white border border-[#e2e5e9] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf0f3]">
          <span className="p-2 rounded-xl bg-[#eef4ff] text-[#1d5fd6]">
            <User className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#131416]">Account Details & Email ID</h2>
            <p className="text-[11px] text-[#5d5f60]">
              Your email ID is used to sign in at /partner/login and receive password reset codes.
            </p>
          </div>
        </div>

        {profileMsg && (
          <div className="p-3 bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl flex items-center gap-2 text-xs text-[#166534]">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{profileMsg}</span>
          </div>
        )}

        {profileError && (
          <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-xl flex items-center gap-2 text-xs text-[#991b1b]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#e2e5e9] text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">
              Login Email ID *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#5d5f60] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#e2e5e9] text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6]"
              />
            </div>
          </div>
        </div>

        {emailChanged && (
          <div className="p-3.5 rounded-xl bg-[#fffbeb] border border-[#fde68a] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#92400e]">
              <ShieldCheck className="w-4 h-4" />
              <span>Security Verification Required for Email Change</span>
            </div>
            <input
              type="password"
              required
              value={emailConfirmPassword}
              onChange={(e) => setEmailConfirmPassword(e.target.value)}
              placeholder="Enter your current password to confirm new email"
              className="w-full px-3.5 py-2 rounded-xl border border-[#fcd34d] bg-white text-xs text-[#131416] focus:outline-none focus:border-[#b45309]"
            />
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1d5fd6] hover:bg-[#154bb3] disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
          >
            {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{savingProfile ? 'Saving...' : 'Save Profile Changes'}</span>
          </button>
        </div>
      </form>

      {/* Section 2: Change Password */}
      <form
        onSubmit={handlePasswordSave}
        className="bg-white border border-[#e2e5e9] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf0f3]">
          <span className="p-2 rounded-xl bg-[#f1f5f9] text-[#131416]">
            <KeyRound className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#131416]">Change Password</h2>
            <p className="text-[11px] text-[#5d5f60]">
              Choose a strong password (minimum 8 characters) to keep your partner portal secure.
            </p>
          </div>
        </div>

        {pwdMsg && (
          <div className="p-3 bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl flex items-center gap-2 text-xs text-[#166534]">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{pwdMsg}</span>
          </div>
        )}

        {pwdError && (
          <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-xl flex items-center gap-2 text-xs text-[#991b1b]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pwdError}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#131416] mb-1">Current Password *</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Enter current password"
            className="w-full px-3.5 py-2 rounded-xl border border-[#e2e5e9] text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">
              New Password (min 8 chars) *
            </label>
            <div className="relative">
              <input
                type={showNewPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full pl-3.5 pr-10 py-2 rounded-xl border border-[#e2e5e9] text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6]"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd(!showNewPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5d5f60] hover:text-[#131416]"
                title={showNewPwd ? 'Hide password' : 'Show password'}
              >
                {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#131416] mb-1">
              Confirm New Password *
            </label>
            <input
              type={showNewPwd ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3.5 py-2 rounded-xl border border-[#e2e5e9] text-sm text-[#131416] focus:outline-none focus:border-[#1d5fd6]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#131416] hover:bg-[#2a2d33] disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
          >
            {savingPassword ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
            <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
