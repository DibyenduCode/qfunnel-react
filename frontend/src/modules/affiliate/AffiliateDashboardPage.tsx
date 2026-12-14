import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import {
  Link2,
  MousePointerClick,
  Tag,
  Percent,
  IndianRupee,
  Copy,
  CheckCircle,
  Users,
  Wallet,
  Clock,
  Save,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export const AffiliateDashboardPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<'link' | 'coupon' | null>(null);

  const [payoutDetails, setPayoutDetails] = useState('');
  const [savingPayout, setSavingPayout] = useState(false);
  const [payoutMsg, setPayoutMsg] = useState('');

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const res = await api.get('/api/affiliate/dashboard');
      setData(res);
      setPayoutDetails(res?.affiliate?.payout_details || '');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load affiliate dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const copyText = (text: string, which: 'link' | 'coupon') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(which);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingPayout(true);
      setPayoutMsg('');
      await api.post('/api/affiliate/payout-details', { payout_details: payoutDetails });
      setPayoutMsg('Payout details saved.');
      setTimeout(() => setPayoutMsg(''), 3000);
    } catch (err: any) {
      setPayoutMsg(err.message || 'Failed to save payout details.');
    } finally {
      setSavingPayout(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 rounded-lg skeleton-shimmer" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-36 rounded-2xl bg-white border border-[#e2e5e9] skeleton-shimmer" />
          <div className="h-36 rounded-2xl bg-white border border-[#e2e5e9] skeleton-shimmer" />
        </div>
        <div className="h-64 rounded-2xl bg-white border border-[#e2e5e9] skeleton-shimmer" />
      </div>
    );
  }

  if (errorMsg || !data?.affiliate) {
    return (
      <div className="bg-white border border-[#fecaca] rounded-2xl p-6 text-sm text-[#991b1b]">
        {errorMsg || 'Affiliate profile unavailable.'}
      </div>
    );
  }

  const aff = data.affiliate;
  const stats = data.stats || {};
  const coupon = aff.coupon || null;
  const commissions: any[] = data.commissions || [];
  const signups: any[] = data.referred_signups || [];

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const referralUrl = `${shareOrigin}/?ref=${encodeURIComponent(aff.referral_code)}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#131416]">
            Welcome back, {aff.name}
          </h1>
          <p className="text-xs sm:text-sm text-[#5d5f60] mt-0.5">
            Share your referral link and special coupon code to earn{' '}
            <strong className="text-[#131416]">{stats.commission_percent}% commission</strong> on referred net purchases.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchDashboard}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e5e9] bg-white hover:bg-[#f8fafc] text-xs font-semibold text-[#131416] transition self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Stats</span>
        </button>
      </div>

      {/* Referral Link & Special Coupon Code Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Referral Link */}
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[#eef4ff] text-[#1d5fd6]">
                <Link2 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#131416]">Your Referral Link</h2>
                <p className="text-[11px] text-[#5d5f60]">Every click & signup from this URL is tracked to you</p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#f1f5f9] text-[#334155]">
              {aff.referral_code}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={referralUrl}
              className="flex-1 px-3 py-2 rounded-xl border border-[#e2e5e9] bg-[#f8fafc] text-xs font-mono text-[#131416]"
            />
            <button
              type="button"
              onClick={() => copyText(referralUrl, 'link')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1d5fd6] hover:bg-[#154bb3] text-white text-xs font-semibold transition shrink-0"
            >
              {copiedKey === 'link' ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'link' ? 'Copied!' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        {/* Special Coupon Code */}
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[#dcfce7] text-[#15803d]">
                <Tag className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-[#131416]">Your Special Coupon Code</h2>
                <p className="text-[11px] text-[#5d5f60]">
                  Buyers who enter this code at checkout earn you commission
                </p>
              </div>
            </div>
            {coupon && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#dcfce7] text-[#15803d] border border-[#bbf7d0]">
                {coupon.discount_type === 'percentage'
                  ? `${coupon.discount_value}% OFF`
                  : `₹${Number(coupon.discount_value).toLocaleString('en-IN')} OFF`}
              </span>
            )}
          </div>

          {coupon ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex-1 px-3 py-2 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] text-sm font-mono font-extrabold text-[#166534] tracking-wider flex items-center justify-between">
                  <span>{coupon.code}</span>
                  <span className="text-[11px] font-sans font-semibold text-[#15803d]">
                    Used {coupon.used_count} {coupon.max_uses ? `/ ${coupon.max_uses}` : 'times'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(coupon.code, 'coupon')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold transition shrink-0"
                >
                  {copiedKey === 'coupon' ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'coupon' ? 'Copied!' : 'Copy Code'}</span>
                </button>
              </div>
              <p className="text-[11px] text-[#5d5f60]">
                Valid on: <strong>{coupon.plan_name || 'All Paid Plans'}</strong> •{' '}
                {coupon.expires_at_iso ? `Expires ${new Date(coupon.expires_at_iso).toLocaleDateString()}` : 'No Expiry'}
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#f8fafc] border border-[#e2e5e9] text-xs text-[#5d5f60]">
              No special coupon code is currently linked to your account. Your referral link still tracks all purchases.
            </div>
          )}
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Link Clicks</span>
            <MousePointerClick className="w-4 h-4 text-[#1d5fd6]" />
          </div>
          <div className="text-2xl font-extrabold text-[#131416]">
            {Number(stats.total_clicks || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#5d5f60]">{stats.signups_count || 0} referred signups</p>
        </div>

        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Coupon Code Used</span>
            <Tag className="w-4 h-4 text-[#15803d]" />
          </div>
          <div className="text-2xl font-extrabold text-[#131416]">
            {Number(stats.coupon_used_count || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#5d5f60]">{stats.conversions_count || 0} paid conversions</p>
        </div>

        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Commission Rate</span>
            <Percent className="w-4 h-4 text-[#b45309]" />
          </div>
          <div className="text-2xl font-extrabold text-[#1d5fd6]">
            {Number(stats.commission_percent || 0)}%
          </div>
          <p className="text-[11px] text-[#5d5f60]">
            {stats.renewal_commission_enabled ? 'First purchase + renewals' : 'First paid purchase only'}
          </p>
        </div>

        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Total Commission Earned</span>
            <IndianRupee className="w-4 h-4 text-[#15803d]" />
          </div>
          <div className="text-2xl font-extrabold text-[#15803d]">
            ₹{Number(stats.total_earned || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#5d5f60]">
            Pending: ₹{Number(stats.pending_payout || 0).toLocaleString('en-IN')} • Paid: ₹
            {Number(stats.paid_payout || 0).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Payout Info + Referred Signups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={handleSavePayout} className="bg-white border border-[#e2e5e9] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#1d5fd6]" />
            <h3 className="text-sm font-bold text-[#131416]">Payout Account Details</h3>
          </div>
          <p className="text-[11px] text-[#5d5f60]">
            Add your UPI ID or Bank account details so Super Admin can settle your commissions.
          </p>
          <textarea
            rows={3}
            value={payoutDetails}
            onChange={(e) => setPayoutDetails(e.target.value)}
            placeholder="e.g. UPI: partner@okhdfcbank or Bank A/C & IFSC..."
            className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] text-xs text-[#131416] focus:outline-none focus:border-[#1d5fd6]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#15803d] font-medium">{payoutMsg}</span>
            <button
              type="submit"
              disabled={savingPayout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#131416] hover:bg-[#2a2d33] text-white text-xs font-semibold disabled:opacity-60 transition"
            >
              {savingPayout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Details</span>
            </button>
          </div>
        </form>

        <div className="lg:col-span-2 bg-white border border-[#e2e5e9] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1d5fd6]" />
              <h3 className="text-sm font-bold text-[#131416]">Referred Signups ({stats.signups_count || 0})</h3>
            </div>
          </div>

          {signups.length === 0 ? (
            <p className="text-xs text-[#5d5f60] py-6 text-center">
              No referred signups recorded yet. Share your referral link to start tracking signups.
            </p>
          ) : (
            <div className="divide-y divide-[#f1f3f5] max-h-48 overflow-y-auto text-xs">
              {signups.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#131416]">{s.workspace_name}</p>
                    <p className="text-[11px] text-[#5d5f60]">
                      Joined {s.created_at ? new Date(s.created_at).toLocaleDateString() : ''}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#f1f5f9] text-[#334155]">
                    {s.current_plan || 'Free'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Commission History Table */}
      <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e2e5e9] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#131416]">Commission & Conversion History</h3>
            <p className="text-[11px] text-[#5d5f60]">
              Calculated strictly on net paid amount after discounts.
            </p>
          </div>
        </div>

        {commissions.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#5d5f60]">
            No paid conversions yet. When a referred buyer completes a paid plan upgrade, your commission appears here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Customer Workspace</th>
                  <th className="py-3 px-4">Plan & Source</th>
                  <th className="py-3 px-4">Net Paid</th>
                  <th className="py-3 px-4">Your Commission</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf0f3]">
                {commissions.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f8fafc] transition">
                    <td className="py-3 px-4 text-[#5d5f60] whitespace-nowrap">
                      {c.created_at ? new Date(c.created_at).toLocaleDateString() : ''}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#131416]">
                      {c.customer_workspace}
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <div className="font-semibold text-[#131416]">
                        {c.plan_name || 'Plan Upgrade'}
                        {Number(c.is_renewal) === 1 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#eef4ff] text-[#1d5fd6] text-[10px]">
                            Renewal
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#5d5f60]">
                        {c.attribution_type === 'both'
                          ? `Link + Coupon (${c.coupon_code || ''})`
                          : c.attribution_type === 'coupon_code'
                          ? `Coupon (${c.coupon_code || ''})`
                          : 'Referral Link'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#131416]">
                      {c.currency || 'INR'} {Number(c.gross_amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-[#15803d]">
                        {c.currency || 'INR'} {Number(c.commission_amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-[#5d5f60]">{Number(c.commission_percent)}% rate</div>
                    </td>
                    <td className="py-3 px-4">
                      {c.status === 'paid' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#dcfce7] text-[#166534] border border-[#bbf7d0]">
                            <CheckCircle className="w-3 h-3" /> Paid
                          </span>
                          {c.payout_reference && (
                            <p className="text-[10px] text-[#5d5f60] mt-0.5 font-mono">{c.payout_reference}</p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]">
                          <Clock className="w-3 h-3" /> Pending Payout
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
