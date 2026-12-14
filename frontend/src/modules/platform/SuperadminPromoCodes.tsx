import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { showConfirm, showAlert } from '../../utils/swal';
import {
  Tag,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  AlertTriangle,
  X,
  Clock,
  Users,
  Copy,
  Sparkles,
  Power,
} from 'lucide-react';

const toLocalDatetimeInput = (isoOrSql?: string | null): string => {
  if (!isoOrSql) return '';
  const normalized = isoOrSql.includes('T') ? isoOrSql : isoOrSql.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const SuperadminPromoCodes: React.FC = () => {
  const [promoCodes, setPromoCodes] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form fields
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState<string>('20');
  const [planId, setPlanId] = useState<string>('');
  const [maxUses, setMaxUses] = useState<string>('0');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/platform/promo-codes');
      setPromoCodes(res.promo_codes || []);
      setPlans(res.plans || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load promo codes');
    } finally {
      setLoading(false);
    }
  };

  const applyExpiryPreset = (hours: number) => {
    if (hours <= 0) {
      setExpiresAt('');
      return;
    }
    const target = new Date(Date.now() + hours * 3600 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    setExpiresAt(
      `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`
    );
  };

  const generateRandomCode = () => {
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const prefix = discountType === 'percentage' ? `SAVE${Math.round(Number(discountValue) || 20)}` : `FLAT${Math.round(Number(discountValue) || 500)}`;
    setCode(`${prefix}-${suffix}`);
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setCode('');
    setDescription('');
    setDiscountType('percentage');
    setDiscountValue('20');
    setPlanId('');
    setMaxUses('0');
    applyExpiryPreset(24 * 7);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (p: any) => {
    setModalMode('edit');
    setEditingId(p.id);
    setCode(p.code || '');
    setDescription(p.description || '');
    setDiscountType(p.discount_type === 'fixed' ? 'fixed' : 'percentage');
    setDiscountValue(String(p.discount_value ?? 0));
    setPlanId(p.plan_id ? String(p.plan_id) : '');
    setMaxUses(p.max_uses ? String(p.max_uses) : '0');
    setExpiresAt(toLocalDatetimeInput(p.expires_at_iso || p.expires_at));
    setIsActive(Boolean(p.is_active));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      const parsedExpiresAt =
        expiresAt.trim() !== '' && !Number.isNaN(new Date(expiresAt).getTime())
          ? new Date(expiresAt).toISOString()
          : null;

      const payload = {
        code: code.trim().toUpperCase(),
        description: description.trim(),
        discount_type: discountType,
        discount_value: Number(discountValue || 0),
        plan_id: planId ? Number(planId) : null,
        max_uses: maxUses.trim() !== '' && Number(maxUses) > 0 ? Number(maxUses) : null,
        expires_at: parsedExpiresAt,
        is_active: isActive ? 1 : 0,
      };

      if (modalMode === 'create') {
        const res = await api.post('/api/platform/promo-codes', payload);
        setMsg(res.message || `Promo code '${payload.code}' created.`);
      } else if (editingId) {
        const res = await api.post(`/api/platform/promo-codes/${editingId}/update`, payload);
        setMsg(res.message || `Promo code '${payload.code}' updated.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      await showAlert('Save Promo Code Failed', err.message || 'Could not save promo code.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggle = async (p: any) => {
    try {
      setActionLoading(true);
      const res = await api.post(`/api/platform/promo-codes/${p.id}/toggle`, {});
      setMsg(res.message || 'Status updated');
      await loadData();
    } catch (err: any) {
      await showAlert('Action Failed', err.message || 'Failed to update status', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (p: any) => {
    const ok = await showConfirm(
      `Delete Promo Code '${p.code}'?`,
      'Existing invoices will remain intact, but customers will no longer be able to redeem this code.',
      'Yes, Delete',
      true
    );
    if (!ok) return;

    try {
      setActionLoading(true);
      const res = await api.post(`/api/platform/promo-codes/${p.id}/delete`, {});
      setMsg(res.message || 'Promo code deleted.');
      await loadData();
    } catch (err: any) {
      await showAlert('Delete Failed', err.message || 'Failed to delete promo code', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopy = (p: any) => {
    navigator.clipboard.writeText(p.code);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const activeCount = promoCodes.filter((p) => p.is_active && !p.is_expired && !p.is_exhausted).length;
  const totalRedemptions = promoCodes.reduce((acc, p) => acc + Number(p.used_count || 0), 0);
  const paidPlans = plans.filter((pl) => Number(pl.price || 0) > 0);

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="h-8 w-56 rounded-lg skeleton-shimmer" />
        <div className="h-64 rounded-2xl bg-white border border-[#e2e5e9] skeleton-shimmer" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#dcfce7] text-[#15803d]">
              <Tag className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#131416]">Promo Codes & Discount Campaigns</h1>
          </div>
          <p className="text-xs sm:text-sm text-[#5d5f60] mt-1">
            Create percentage or fixed-amount coupons for any plan with custom expiry dates and account redemption limits.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3] transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create Promo Code</span>
        </button>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-[#dcfae5] border border-[#bbf7d0] text-[#2f7a45] text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
          <button onClick={() => setMsg('')} className="text-xs opacity-70 hover:opacity-100 p-1">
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
          <button onClick={() => setErrorMsg('')} className="text-xs opacity-70 hover:opacity-100 p-1">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <span className="text-xs text-[#5d5f60] font-medium">Total Promo Codes</span>
          <div className="text-2xl font-extrabold text-[#131416] mt-1">{promoCodes.length}</div>
        </div>
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <span className="text-xs text-[#5d5f60] font-medium">Active & Redeemable</span>
          <div className="text-2xl font-extrabold text-[#15803d] mt-1">{activeCount}</div>
        </div>
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4">
          <span className="text-xs text-[#5d5f60] font-medium">Total Account Redemptions</span>
          <div className="text-2xl font-extrabold text-[#1d5fd6] mt-1">{totalRedemptions}</div>
        </div>
      </div>

      {/* Promo Codes Table */}
      <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
        {promoCodes.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#f4f6f8] text-[#5d5f60] flex items-center justify-center mx-auto">
              <Tag className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-[#131416]">No Promo Codes Yet</h3>
            <p className="text-xs text-[#5d5f60] max-w-sm mx-auto">
              Create your first discount code (percentage or fixed ₹ off) for Lifetime Deal or monthly plans.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3] transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Promo Code</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Target Plan</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Accounts Used</th>
                  <th className="py-3 px-4">Expiry</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf0f3]">
                {promoCodes.map((p) => {
                  const isValid = Boolean(p.is_active) && !p.is_expired && !p.is_exhausted;
                  return (
                    <tr key={p.id} className="hover:bg-[#f8fafc] transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <code className="px-2 py-0.5 rounded-md bg-[#eef4ff] border border-[#bfdbfe] text-[#0a3a80] font-mono font-bold text-xs">
                            {p.code}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopy(p)}
                            title="Copy code"
                            className="p-1 rounded hover:bg-[#e2e5e9]/60 text-[#5d5f60]"
                          >
                            {copiedId === p.id ? (
                              <CheckCircle className="w-3.5 h-3.5 text-[#15803d]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {p.description && (
                          <p className="text-[11px] text-[#5d5f60] mt-1">{p.description}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {p.plan_id ? (
                          <span className="px-2 py-0.5 rounded-md bg-[#fffbeb] border border-[#fde68a] text-[#92400e] font-semibold text-[11px]">
                            {p.plan_name || `Plan #${p.plan_id}`}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-[#f1f5f9] text-[#334155] font-semibold text-[11px]">
                            All Paid Plans
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-[#131416]">
                        {p.discount_type === 'percentage'
                          ? `${Number(p.discount_value)}% OFF`
                          : `₹${Number(p.discount_value).toLocaleString('en-IN')} OFF`}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 text-[#131416] font-semibold">
                          <Users className="w-3.5 h-3.5 text-[#5d5f60]" />
                          <span>
                            {p.used_count} / {p.max_uses ? `${p.max_uses} accounts` : 'Unlimited'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {p.expires_at_iso ? (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <Clock className="w-3.5 h-3.5 text-[#5d5f60] shrink-0" />
                            <span className={p.is_expired ? 'text-[#991b1b] font-semibold' : 'text-[#131416]'}>
                              {new Date(p.expires_at_iso).toLocaleString()}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#5d5f60]">No Expiry</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {p.is_expired ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef2f2] text-[#991b1b] border border-[#fecaca]">
                            Expired
                          </span>
                        ) : p.is_exhausted ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]">
                            Limit Reached
                          </span>
                        ) : isValid ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#dcfae5] text-[#166534] border border-[#bbf7d0]">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            Paused
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleToggle(p)}
                            title={p.is_active ? 'Pause Promo Code' : 'Activate Promo Code'}
                            className={`p-1.5 rounded-lg border transition ${
                              p.is_active
                                ? 'border-[#bbf7d0] bg-[#dcfae5] text-[#166534] hover:bg-[#bbf7d0]'
                                : 'border-[#e2e5e9] bg-white text-[#5d5f60] hover:bg-[#f8fafc]'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            title="Edit Promo Code"
                            className="p-1.5 rounded-lg border border-[#e2e5e9] text-[#5d5f60] hover:text-[#1d5fd6] hover:bg-[#f0f9ff] transition"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleDelete(p)}
                            title="Delete Promo Code"
                            className="p-1.5 rounded-lg border border-[#fecaca] text-[#991b1b] hover:bg-[#fef2f2] transition"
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

      {/* Create / Edit Promo Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="bg-white border border-[#e2e5e9] rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#edf0f3]">
              <h3 className="text-sm font-bold text-[#131416]">
                {modalMode === 'create' ? 'Create New Promo Code' : `Edit Promo Code: ${code}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-[#5d5f60] hover:text-[#131416] hover:bg-[#f8fafc]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#131416] mb-1">Promo Code *</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. LIFETIME20 or FLAT500"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={generateRandomCode}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#e2e5e9] bg-[#f8fafc] hover:bg-[#eef4ff] text-xs font-semibold text-[#1d5fd6]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#131416] mb-1">Applicable Plan</label>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] bg-white"
                >
                  <option value="">All Paid Plans (Starter, Standard, Pro, Lifetime)</option>
                  {paidPlans.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.name} — ₹{Number(pl.price).toLocaleString('en-IN')} ({pl.billing_interval})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Discount Type *</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value === 'fixed' ? 'fixed' : 'percentage')}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] bg-white"
                  >
                    <option value="percentage">Percentage (% Off)</option>
                    <option value="fixed">Fixed Amount (₹ Off)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">
                    {discountType === 'percentage' ? 'Discount % (1 - 100) *' : 'Discount Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={discountType === 'percentage' ? '100' : undefined}
                    required
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">
                    Account Usage Limit (0 = Unlimited)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0 for unlimited accounts"
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                  />
                  <p className="text-[10px] text-[#5d5f60] mt-1">
                    Each workspace account can redeem a code once. Use 0 for unlimited accounts.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#131416] mb-1">Expires At</label>
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                  />
                  <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                    {[
                      { label: '24h', h: 24 },
                      { label: '7d', h: 24 * 7 },
                      { label: '30d', h: 24 * 30 },
                      { label: 'No Expiry', h: 0 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyExpiryPreset(preset.h)}
                        className="px-2 py-0.5 rounded bg-[#f8fafc] border border-[#e2e5e9] text-[10px] font-semibold text-[#5d5f60] hover:text-[#131416]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#131416] mb-1">Description / Campaign Note</label>
                <input
                  type="text"
                  maxLength={255}
                  placeholder="e.g. Early-bird launch discount for lifetime buyers"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#131416]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-[#e2e5e9] text-[#1d5fd6] focus:ring-0"
                />
                <span>Promo code active</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#edf0f3]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-[#e2e5e9] text-xs font-semibold text-[#5d5f60] hover:bg-[#f8fafc]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#154bb3] disabled:opacity-60"
                >
                  {actionLoading ? 'Saving...' : modalMode === 'create' ? 'Create Promo Code' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
