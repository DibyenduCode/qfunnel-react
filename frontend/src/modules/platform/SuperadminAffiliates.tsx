import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { showConfirm, showAlert } from '../../utils/swal';
import {
  Award,
  Plus,
  Edit2,
  Trash2,
  KeyRound,
  CheckCircle,
  AlertTriangle,
  X,
  Copy,
  Tag,
  MousePointerClick,
  IndianRupee,
  Users,
  Sparkles,
  Power,
  Wallet,
  RefreshCw,
} from 'lucide-react';

export const SuperadminAffiliates: React.FC = () => {
  const [affiliates, setAffiliates] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [promoCodes, setPromoCodes] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [renewalEnabled, setRenewalEnabled] = useState(false);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'members' | 'commissions'>('members');
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [newlyProvisioned, setNewlyProvisioned] = useState<{
    name: string;
    email: string;
    password: string;
    referral_link: string;
    coupon_code?: string;
  } | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editId, setEditId] = useState<number | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [commissionPercent, setCommissionPercent] = useState('20');
  const [renewalMode, setRenewalMode] = useState<'inherit' | 'first_only' | 'all_renewals'>('inherit');
  const [status, setStatus] = useState<'active' | 'paused'>('active');
  const [notes, setNotes] = useState('');

  // Special coupon options
  const [promoMode, setPromoMode] = useState<'create' | 'link' | 'none' | 'keep' | 'unlink'>('create');
  const [selectedPromoId, setSelectedPromoId] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscountType, setCouponDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponDiscountValue, setCouponDiscountValue] = useState('15');
  const [couponPlanId, setCouponPlanId] = useState('');
  const [couponMaxUses, setCouponMaxUses] = useState('');

  // Reset password modal
  const [pwdModalAff, setPwdModalAff] = useState<any>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Mark paid modal
  const [payModalComm, setPayModalComm] = useState<any>(null);
  const [payoutRefInput, setPayoutRefInput] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [affData, planData] = await Promise.all([
        api.get('/api/platform/affiliates'),
        api.get('/api/platform/plans'),
      ]);
      setAffiliates(affData.affiliates || []);
      setCommissions(affData.commissions || []);
      setPromoCodes(affData.promo_codes || []);
      setRenewalEnabled(Boolean(affData.settings?.renewal_commission_enabled));
      setPlans(planData.plans || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load affiliate management console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const copyWithFeedback = (val: string, label: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
    let out = 'Aff!';
    for (let i = 0; i < 8; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  };

  const generateCodeFromName = (rawName: string, suffix = '') => {
    const base = rawName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'PARTNER';
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `${base}${suffix}${rand}`;
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditId(null);
    setName('');
    setEmail('');
    setPassword(generatePassword());
    setReferralCode('');
    setCommissionPercent('20');
    setRenewalMode('inherit');
    setStatus('active');
    setNotes('');
    setPromoMode('create');
    setSelectedPromoId('');
    setCouponCode('');
    setCouponDiscountType('percentage');
    setCouponDiscountValue('15');
    setCouponPlanId('');
    setCouponMaxUses('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (a: any) => {
    setModalMode('edit');
    setEditId(a.id);
    setName(a.name || '');
    setEmail(a.email || '');
    setPassword('');
    setReferralCode(a.referral_code || '');
    setCommissionPercent(String(a.commission_percent ?? 20));
    setRenewalMode(a.renewal_commission_mode || 'inherit');
    setStatus(a.status === 'paused' ? 'paused' : 'active');
    setNotes(a.notes || '');
    setPromoMode('keep');
    setSelectedPromoId(a.promo_code_id ? String(a.promo_code_id) : '');
    setCouponCode('');
    setCouponDiscountType('percentage');
    setCouponDiscountValue('15');
    setCouponPlanId('');
    setCouponMaxUses('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErrorMsg('');

    try {
      setActionLoading(true);
      const payload: any = {
        name: name.trim(),
        email: email.trim(),
        referral_code: referralCode.trim() || undefined,
        commission_percent: Number(commissionPercent),
        renewal_commission_mode: renewalMode,
        status,
        notes: notes.trim(),
        promo_mode: promoMode,
      };

      if (modalMode === 'create') {
        payload.password = password;
      }

      if (promoMode === 'create') {
        payload.coupon_code = couponCode.trim() || generateCodeFromName(name || 'PARTNER', 'SAVE');
        payload.coupon_discount_type = couponDiscountType;
        payload.coupon_discount_value = Number(couponDiscountValue);
        payload.coupon_plan_id = couponPlanId ? Number(couponPlanId) : null;
        payload.coupon_max_uses = couponMaxUses ? Number(couponMaxUses) : null;
      } else if (promoMode === 'link') {
        payload.promo_code_id = selectedPromoId ? Number(selectedPromoId) : null;
      }

      if (modalMode === 'create') {
        const res = await api.post('/api/platform/affiliates', payload);
        const created = res.affiliate;
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        setNewlyProvisioned({
          name: payload.name,
          email: payload.email,
          password: payload.password,
          referral_link: `${origin}/?ref=${encodeURIComponent(created.referral_code)}`,
          coupon_code: created.coupon?.code || undefined,
        });
        setMsg(`Affiliate '${created.name}' provisioned cleanly.`);
      } else if (editId) {
        await api.post(`/api/platform/affiliates/${editId}/update`, payload);
        setMsg(`Affiliate '${name}' updated.`);
      }

      setModalOpen(false);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not save affiliate member.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleGlobalRenewal = async () => {
    try {
      setActionLoading(true);
      const next = !renewalEnabled;
      await api.post('/api/platform/affiliates/settings', { renewal_commission_enabled: next });
      setRenewalEnabled(next);
      setMsg(
        next
          ? 'Renewal commissions ENABLED globally for affiliates set to Inherit.'
          : 'Renewal commissions set to First Paid Purchase Only globally.'
      );
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update renewal commission toggle.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (a: any) => {
    try {
      setActionLoading(true);
      await api.post(`/api/platform/affiliates/${a.id}/toggle`);
      setMsg(`Affiliate ${a.name} is now ${a.status === 'active' ? 'Paused' : 'Active'}.`);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to toggle status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (a: any) => {
    const confirmed = await showConfirm(
      'Delete Affiliate Member?',
      `Remove '${a.name}' (${a.email}) and revoke their /partner/login access?`,
      'Delete Affiliate'
    );
    if (!confirmed) return;

    try {
      setActionLoading(true);
      await api.post(`/api/platform/affiliates/${a.id}/delete`);
      setMsg(`Affiliate '${a.name}' deleted.`);
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not delete affiliate.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdModalAff) return;
    try {
      setActionLoading(true);
      await api.post(`/api/platform/affiliates/${pwdModalAff.id}/reset-password`, {
        password: newPasswordInput,
      });
      setMsg(`Password updated for ${pwdModalAff.name}.`);
      setPwdModalAff(null);
      setNewPasswordInput('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Password reset failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkPaidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalComm) return;
    try {
      setActionLoading(true);
      await api.post(`/api/platform/affiliate-commissions/${payModalComm.id}/mark-paid`, {
        payout_reference: payoutRefInput.trim(),
      });
      setMsg('Commission marked as Paid.');
      setPayModalComm(null);
      setPayoutRefInput('');
      await fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to mark commission as paid.');
    } finally {
      setActionLoading(false);
    }
  };

  const totalClicks = affiliates.reduce((s, a) => s + Number(a.total_clicks || 0), 0);
  const totalCouponUses = affiliates.reduce((s, a) => s + Number(a.coupon?.used_count || 0), 0);
  const totalPending = affiliates.reduce((s, a) => s + Number(a.pending_payout || 0), 0);
  const totalEarned = affiliates.reduce((s, a) => s + Number(a.total_earned || 0), 0);
  const paidPlans = plans.filter((pl) => Number(pl.price || 0) > 0);

  // Unassigned promo codes + currently assigned one when editing
  const linkedPromoIds = new Set(affiliates.map((a) => Number(a.promo_code_id)).filter(Boolean));
  const availablePromos = promoCodes.filter(
    (pc) => !linkedPromoIds.has(Number(pc.id)) || Number(pc.id) === Number(selectedPromoId)
  );

  const portalLoginUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/partner/login` : '/partner/login';

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="h-8 w-64 rounded-lg skeleton-shimmer" />
        <div className="h-64 rounded-2xl bg-white border border-[#e2e5e9] skeleton-shimmer" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#eef4ff] text-[#1d5fd6]">
              <Award className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#131416]">
              Affiliate Partners & Commissions
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#5d5f60] mt-1">
            Provision dedicated <code className="px-1.5 py-0.5 rounded bg-[#f1f5f9] font-mono text-[11px]">/partner/login</code> accounts, assign referral links & special coupon codes, and settle commissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={actionLoading}
            onClick={handleToggleGlobalRenewal}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
              renewalEnabled
                ? 'bg-[#dcfce7] border-[#86efac] text-[#166534]'
                : 'bg-white border-[#e2e5e9] text-[#5d5f60] hover:text-[#131416]'
            }`}
            title="Optional setting: whether affiliates also earn commission on customer renewals"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Renewal Commission: {renewalEnabled ? 'ON (All Renewals)' : 'OFF (First Purchase)'}</span>
          </button>

          <button
            type="button"
            onClick={() => copyWithFeedback(portalLoginUrl, 'portal')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e5e9] bg-white hover:bg-[#f8fafc] text-xs font-semibold text-[#131416] transition"
          >
            {copiedKey === 'portal' ? <CheckCircle className="w-3.5 h-3.5 text-[#15803d]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'portal' ? 'Login URL Copied!' : 'Copy /partner/login URL'}</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3] transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Affiliate Member</span>
          </button>
        </div>
      </div>

      {/* Newly Provisioned Credentials Helper Banner */}
      {newlyProvisioned && (
        <div className="p-4 rounded-2xl bg-[#eef4ff] border border-[#bfdbfe] text-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[#0a3a80]">
              <Sparkles className="w-4 h-4" />
              <span>Partner Credentials Ready for {newlyProvisioned.name}</span>
            </div>
            <button
              type="button"
              onClick={() => setNewlyProvisioned(null)}
              className="text-[#5d5f60] hover:text-[#131416]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px] bg-white/80 p-3 rounded-xl border border-[#bfdbfe]/60">
            <div>
              <span className="text-[#5d5f60] block">Login URL</span>
              <code className="font-mono font-bold text-[#131416] break-all">{portalLoginUrl}</code>
            </div>
            <div>
              <span className="text-[#5d5f60] block">Email / Password</span>
              <code className="font-mono font-bold text-[#131416] break-all">
                {newlyProvisioned.email} / {newlyProvisioned.password}
              </code>
            </div>
            <div>
              <span className="text-[#5d5f60] block">Referral Link</span>
              <code className="font-mono font-bold text-[#1d5fd6] break-all">{newlyProvisioned.referral_link}</code>
            </div>
            <div>
              <span className="text-[#5d5f60] block">Special Coupon</span>
              <code className="font-mono font-bold text-[#15803d]">
                {newlyProvisioned.coupon_code || 'None'}
              </code>
            </div>
          </div>
        </div>
      )}

      {msg && (
        <div className="p-3.5 rounded-xl bg-[#dcfae5] border border-[#bbf7d0] text-[#2f7a45] text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
          <button onClick={() => setMsg('')} className="p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg('')} className="p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d5f60]">
            <span>Affiliate Members</span>
            <Users className="w-4 h-4 text-[#1d5fd6]" />
          </div>
          <div className="text-2xl font-extrabold text-[#131416] mt-1">{affiliates.length}</div>
        </div>
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d5f60]">
            <span>Total Link Clicks</span>
            <MousePointerClick className="w-4 h-4 text-[#1d5fd6]" />
          </div>
          <div className="text-2xl font-extrabold text-[#131416] mt-1">{totalClicks.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d5f60]">
            <span>Coupon Code Uses</span>
            <Tag className="w-4 h-4 text-[#15803d]" />
          </div>
          <div className="text-2xl font-extrabold text-[#15803d] mt-1">{totalCouponUses.toLocaleString('en-IN')}</div>
        </div>
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#5d5f60]">
            <span>Total / Pending Commission</span>
            <IndianRupee className="w-4 h-4 text-[#b45309]" />
          </div>
          <div className="text-2xl font-extrabold text-[#131416] mt-1">
            ₹{totalEarned.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#b45309] font-semibold">
            ₹{totalPending.toLocaleString('en-IN')} pending payout
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#e2e5e9]">
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition ${
            activeTab === 'members'
              ? 'border-[#1d5fd6] text-[#1d5fd6]'
              : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
          }`}
        >
          Affiliate Members ({affiliates.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('commissions')}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition ${
            activeTab === 'commissions'
              ? 'border-[#1d5fd6] text-[#1d5fd6]'
              : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
          }`}
        >
          Commissions & Payouts ({commissions.length})
        </button>
      </div>

      {/* TAB 1: MEMBERS */}
      {activeTab === 'members' && (
        <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
          {affiliates.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[#f4f6f8] text-[#5d5f60] flex items-center justify-center mx-auto">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#131416]">No Affiliate Partners Yet</h3>
              <p className="text-xs text-[#5d5f60] max-w-sm mx-auto">
                Provision a dedicated partner account for any specific person with their own referral link, coupon code, and commission rate.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Affiliate Member</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                    <th className="py-3 px-4">Partner</th>
                    <th className="py-3 px-4">Referral Link & Clicks</th>
                    <th className="py-3 px-4">Special Coupon & Uses</th>
                    <th className="py-3 px-4">Commission Rate</th>
                    <th className="py-3 px-4">Earnings</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {affiliates.map((a) => {
                    const refLink =
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/?ref=${encodeURIComponent(a.referral_code)}`
                        : a.referral_link;
                    return (
                      <tr key={a.id} className="hover:bg-[#f8fafc] transition">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#131416]">{a.name}</p>
                          <p className="text-[11px] text-[#5d5f60]">{a.email}</p>
                          {a.payout_details && (
                            <p className="text-[10px] text-[#1d5fd6] mt-0.5 truncate max-w-[200px]" title={a.payout_details}>
                              Payout: {a.payout_details}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <code className="px-2 py-0.5 rounded bg-[#eef4ff] border border-[#bfdbfe] text-[#0a3a80] font-mono font-bold text-[11px]">
                              {a.referral_code}
                            </code>
                            <button
                              type="button"
                              onClick={() => copyWithFeedback(refLink, `ref-${a.id}`)}
                              title="Copy Referral Link"
                              className="p-1 rounded hover:bg-[#e2e5e9]/60 text-[#5d5f60]"
                            >
                              {copiedKey === `ref-${a.id}` ? (
                                <CheckCircle className="w-3.5 h-3.5 text-[#15803d]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] text-[#5d5f60]">
                            <strong>{a.total_clicks}</strong> clicks • <strong>{a.signups_count || 0}</strong> signups
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          {a.coupon ? (
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <code className="px-2 py-0.5 rounded bg-[#dcfce7] border border-[#bbf7d0] text-[#166534] font-mono font-bold text-[11px]">
                                  {a.coupon.code}
                                </code>
                                <span className="text-[10px] font-semibold text-[#15803d]">
                                  ({a.coupon.discount_type === 'percentage'
                                    ? `${a.coupon.discount_value}%`
                                    : `₹${a.coupon.discount_value}`})
                                </span>
                              </div>
                              <p className="text-[11px] text-[#5d5f60]">
                                Used <strong>{a.coupon.used_count}</strong>{' '}
                                {a.coupon.max_uses ? `/ ${a.coupon.max_uses}` : 'times'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#5d5f60]">No coupon linked</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-extrabold text-sm text-[#1d5fd6]">{a.commission_percent}%</span>
                          <p className="text-[10px] text-[#5d5f60] mt-0.5">
                            {a.effective_renewal_enabled ? 'Incl. Renewals' : '1st Purchase Only'}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-[#131416]">
                            ₹{Number(a.total_earned || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-[#b45309]">
                            Pending: ₹{Number(a.pending_payout || 0).toLocaleString('en-IN')}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {a.status === 'active' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0]">
                              Active
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f1f5f9] text-[#5d5f60] border border-[#cbd5e1]">
                              Paused
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(a)}
                              title="Edit affiliate"
                              className="p-1.5 rounded-lg border border-[#e2e5e9] text-[#131416] hover:bg-[#f1f5f9]"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPwdModalAff(a);
                                setNewPasswordInput(generatePassword());
                              }}
                              title="Reset partner password"
                              className="p-1.5 rounded-lg border border-[#e2e5e9] text-[#1d5fd6] hover:bg-[#eef4ff]"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(a)}
                              title={a.status === 'active' ? 'Pause affiliate' : 'Activate affiliate'}
                              className="p-1.5 rounded-lg border border-[#e2e5e9] text-[#5d5f60] hover:bg-[#f1f5f9]"
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(a)}
                              title="Delete affiliate"
                              className="p-1.5 rounded-lg border border-[#fecaca] text-[#991b1b] hover:bg-[#fef2f2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMMISSIONS & PAYOUTS */}
      {activeTab === 'commissions' && (
        <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
          {commissions.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#5d5f60]">
              No affiliate commissions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Affiliate</th>
                    <th className="py-3 px-4">Customer & Plan</th>
                    <th className="py-3 px-4">Net Paid</th>
                    <th className="py-3 px-4">Commission</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Payout Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {commissions.map((c) => (
                    <tr key={c.id} className="hover:bg-[#f8fafc] transition">
                      <td className="py-3 px-4 text-[#5d5f60] whitespace-nowrap">
                        {c.created_at ? new Date(c.created_at).toLocaleDateString() : ''}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#131416]">{c.affiliate_name}</p>
                        <p className="text-[11px] font-mono text-[#1d5fd6]">{c.affiliate_referral_code}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#131416]">
                          {c.tenant_name} • {c.plan_name || 'Plan'}
                          {Number(c.is_renewal) === 1 && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#eef4ff] text-[#1d5fd6] text-[10px]">
                              Renewal
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#5d5f60]">
                          Source:{' '}
                          {c.attribution_type === 'both'
                            ? `Link + Coupon (${c.coupon_code || ''})`
                            : c.attribution_type === 'coupon_code'
                            ? `Coupon (${c.coupon_code || ''})`
                            : 'Referral Link'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#131416]">
                        {c.currency} {Number(c.gross_amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-extrabold text-[#15803d]">
                          {c.currency} {Number(c.commission_amount || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="block text-[10px] text-[#5d5f60]">{Number(c.commission_percent)}%</span>
                      </td>
                      <td className="py-3 px-4">
                        {c.status === 'paid' ? (
                          <div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#166534]">
                              Paid
                            </span>
                            {c.payout_reference && (
                              <p className="text-[10px] font-mono text-[#5d5f60] mt-0.5">{c.payout_reference}</p>
                            )}
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e]">
                            Pending Payout
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {c.status === 'approved' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPayModalComm(c);
                              setPayoutRefInput('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-[11px] font-semibold"
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Mark Paid</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#5d5f60]">Settled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CREATE / EDIT AFFILIATE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="bg-white border border-[#e2e5e9] rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#edf0f3]">
              <h3 className="text-sm font-bold text-[#131416]">
                {modalMode === 'create' ? 'Provision Affiliate Partner Login' : `Edit Affiliate: ${name}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-[#5d5f60] hover:text-[#131416]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Partner"
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Partner Login Email *</label>
                  <input
                    type="email"
                    required
                    disabled={modalMode === 'edit'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="partner@domain.com"
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] disabled:bg-[#f8fafc]"
                  />
                </div>
              </div>

              {modalMode === 'create' && (
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Initial Password (min 8 chars) *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs font-mono text-[#131416]"
                    />
                    <button
                      type="button"
                      onClick={() => setPassword(generatePassword())}
                      className="px-3 py-2 rounded-xl border border-[#e2e5e9] bg-[#f8fafc] text-xs font-semibold text-[#1d5fd6]"
                    >
                      Regenerate
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Referral Code</label>
                  <input
                    type="text"
                    placeholder="Auto if empty"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs font-mono uppercase text-[#131416]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Commission % *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="100"
                    required
                    value={commissionPercent}
                    onChange={(e) => setCommissionPercent(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Renewal Commission</label>
                  <select
                    value={renewalMode}
                    onChange={(e) => setRenewalMode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] bg-white"
                  >
                    <option value="inherit">Inherit Global ({renewalEnabled ? 'ON' : 'OFF'})</option>
                    <option value="first_only">First Purchase Only</option>
                    <option value="all_renewals">Include All Renewals</option>
                  </select>
                </div>
              </div>

              {/* Special Coupon Code Section */}
              <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#e2e5e9] space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Special Affiliate Coupon Code</label>
                  <select
                    value={promoMode}
                    onChange={(e) => setPromoMode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] bg-white"
                  >
                    {modalMode === 'edit' && <option value="keep">Keep Current Linked Coupon</option>}
                    <option value="create">Auto-Create New Special Coupon Code</option>
                    <option value="link">Link an Existing Promo Code</option>
                    {modalMode === 'edit' ? (
                      <option value="unlink">Unlink Coupon (Referral Link Only)</option>
                    ) : (
                      <option value="none">No Coupon Code Now (Referral Link Only)</option>
                    )}
                  </select>
                </div>

                {promoMode === 'create' && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5d5f60] mb-1">Coupon Code *</label>
                        <input
                          type="text"
                          placeholder="e.g. RAHUL20"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs font-mono uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5d5f60] mb-1">Discount Type</label>
                        <select
                          value={couponDiscountType}
                          onChange={(e) => setCouponDiscountType(e.target.value === 'fixed' ? 'fixed' : 'percentage')}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs"
                        >
                          <option value="percentage">Percentage (% Off)</option>
                          <option value="fixed">Fixed Amount (₹ Off)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5d5f60] mb-1">
                          {couponDiscountType === 'percentage' ? 'Discount %' : 'Amount (₹)'}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          max={couponDiscountType === 'percentage' ? '100' : undefined}
                          value={couponDiscountValue}
                          onChange={(e) => setCouponDiscountValue(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5d5f60] mb-1">Applicable Plan</label>
                        <select
                          value={couponPlanId}
                          onChange={(e) => setCouponPlanId(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs"
                        >
                          <option value="">All Paid Plans</option>
                          {paidPlans.map((pl) => (
                            <option key={pl.id} value={pl.id}>
                              {pl.name} (₹{Number(pl.price).toLocaleString('en-IN')})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5d5f60] mb-1">
                          Max Accounts (blank = Unlimited)
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="Unlimited"
                          value={couponMaxUses}
                          onChange={(e) => setCouponMaxUses(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {promoMode === 'link' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5d5f60] mb-1">Select Existing Promo Code</label>
                    <select
                      value={selectedPromoId}
                      onChange={(e) => setSelectedPromoId(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs"
                    >
                      <option value="">-- Choose a Promo Code --</option>
                      {availablePromos.map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {pc.code} — {pc.discount_type === 'percentage' ? `${pc.discount_value}%` : `₹${pc.discount_value}`} OFF ({pc.plan_name || 'All Paid Plans'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#131416] mb-1">Admin Notes (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Agreement terms or partner note..."
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#edf0f3]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-[#e2e5e9] text-xs font-semibold text-[#5d5f60]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3] disabled:opacity-60"
                >
                  {actionLoading ? 'Saving...' : modalMode === 'create' ? 'Provision Affiliate Login' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {pwdModalAff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="bg-white border border-[#e2e5e9] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-[#131416]">Reset Password: {pwdModalAff.name}</h3>
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#131416] mb-1">New Password (min 8 chars)</label>
                <input
                  type="text"
                  required
                  minLength={8}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs font-mono"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPwdModalAff(null)} className="px-3 py-1.5 rounded-xl border border-[#e2e5e9] text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="px-3.5 py-1.5 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold">
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MARK COMMISSION PAID MODAL */}
      {payModalComm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="bg-white border border-[#e2e5e9] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-[#131416]">
              Mark Commission Paid ({payModalComm.currency} {Number(payModalComm.commission_amount).toLocaleString('en-IN')})
            </h3>
            <p className="text-xs text-[#5d5f60]">
              Affiliate: <strong>{payModalComm.affiliate_name}</strong> ({payModalComm.affiliate_email})
            </p>
            <form onSubmit={handleMarkPaidSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#131416] mb-1">Payout Transaction / UTR Reference</label>
                <input
                  type="text"
                  placeholder="e.g. UPI-PAYOUT-48291 or NEFT-991"
                  value={payoutRefInput}
                  onChange={(e) => setPayoutRefInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayModalComm(null)} className="px-3 py-1.5 rounded-xl border border-[#e2e5e9] text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={actionLoading} className="px-3.5 py-1.5 rounded-xl bg-[#15803d] text-white text-xs font-semibold">
                  Confirm Paid
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
