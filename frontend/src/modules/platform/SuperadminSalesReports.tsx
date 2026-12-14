import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import {
  TrendingUp,
  Calendar,
  IndianRupee,
  Download,
  RefreshCw,
  Receipt,
  Award,
  BarChart3,
  Clock,
  CheckCircle,
  Filter,
  ArrowUpRight,
} from 'lucide-react';

type PeriodType = 'all' | 'yearly' | 'monthly' | 'daily' | 'custom';

export const SuperadminSalesReports: React.FC = () => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonthIso = todayIso.slice(0, 7);
  const currentYear = String(new Date().getFullYear());
  const defaultFromIso = new Date(Date.now() - 29 * 86400 * 1000).toISOString().slice(0, 10);

  const [period, setPeriod] = useState<PeriodType>('all');
  const [dailyDate, setDailyDate] = useState(todayIso);
  const [monthlyValue, setMonthlyValue] = useState(currentMonthIso);
  const [yearlyValue, setYearlyValue] = useState(currentYear);
  const [fromDate, setFromDate] = useState(defaultFromIso);
  const [toDate, setToDate] = useState(todayIso);

  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState<'sales' | 'commissions' | 'daily'>('sales');

  const buildQueryString = (overridePeriod?: PeriodType) => {
    const p = overridePeriod ?? period;
    const params = new URLSearchParams();
    params.set('period', p);
    if (p === 'daily') params.set('date', dailyDate);
    if (p === 'monthly') params.set('month', monthlyValue);
    if (p === 'yearly') params.set('year', yearlyValue);
    if (p === 'custom') {
      params.set('from_date', fromDate);
      params.set('to_date', toDate);
    }
    return params.toString();
  };

  const fetchReport = async (overridePeriod?: PeriodType) => {
    try {
      setRefreshing(true);
      setErrorMsg('');
      const qs = buildQueryString(overridePeriod);
      const data = await api.get(`/api/platform/sales-report?${qs}`);
      setReport(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load sales and commission report.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [period, dailyDate, monthlyValue, yearlyValue]);

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    setPeriod('custom');
    fetchReport('custom');
  };

  const exportCsv = (type: 'sales' | 'commissions') => {
    if (!report) return;
    const rows: string[][] = [];

    if (type === 'sales') {
      rows.push([
        'Date',
        'Invoice #',
        'Workspace',
        'Customer Name',
        'Customer Email',
        'Plan',
        'Billing Interval',
        'Payment Method',
        'Transaction Ref',
        'Promo Code',
        'Discount',
        'Net Sale Amount',
        'Currency',
        'Affiliate Partner',
        'Affiliate Commission',
      ]);
      for (const s of report.sales || []) {
        rows.push([
          s.sale_at || '',
          s.invoice_number || '',
          s.tenant_name || '',
          s.customer_name || '',
          s.customer_email || '',
          s.plan_name || '',
          s.billing_interval || '',
          s.payment_method || '',
          s.transaction_reference || '',
          s.promo_code || '',
          String(s.discount_amount ?? 0),
          String(s.amount ?? 0),
          s.currency || 'INR',
          s.affiliate_name ? `${s.affiliate_name} (${s.affiliate_referral_code})` : '',
          String(s.commission_amount ?? 0),
        ]);
      }
    } else {
      rows.push([
        'Date',
        'Affiliate Name',
        'Affiliate Email',
        'Referral Code',
        'Customer Workspace',
        'Plan',
        'Source',
        'Renewal?',
        'Coupon Code',
        'Net Sale Amount',
        'Commission %',
        'Commission Amount',
        'Currency',
        'Payout Status',
        'Payout Reference',
        'Paid At',
      ]);
      for (const c of report.commissions || []) {
        rows.push([
          c.event_at || '',
          c.affiliate_name || '',
          c.affiliate_email || '',
          c.affiliate_referral_code || '',
          c.tenant_name || '',
          c.plan_name || '',
          c.attribution_type || '',
          Number(c.is_renewal) === 1 ? 'Yes' : 'No',
          c.coupon_code || '',
          String(c.gross_amount ?? 0),
          String(c.commission_percent ?? 0),
          String(c.commission_amount ?? 0),
          c.currency || 'INR',
          c.status === 'paid' ? 'Paid' : 'Pending Payout',
          c.payout_reference || '',
          c.paid_at || '',
        ]);
      }
    }

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filterfunnel_${type}_${period}_${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="h-8 w-64 rounded-xl skeleton-shimmer" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl skeleton-shimmer" />
          ))}
        </div>
        <div className="h-72 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  const snapshots = report?.snapshots || {};
  const summary = report?.summary || {};
  const salesList: any[] = report?.sales || [];
  const commissionsList: any[] = report?.commissions || [];
  const dailyList: any[] = report?.daily_breakdown || [];
  const activeFilter = report?.filter || {};

  const yearOptions = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - i));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#dcfce7] text-[#15803d]">
              <TrendingUp className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#131416]">
              Sales & Affiliate Commission Reports
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#5d5f60] mt-1">
            Inspect total platform sales, affiliate commissions, payouts, and day-by-day revenue across any date range.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportCsv(activeTab === 'commissions' ? 'commissions' : 'sales')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e5e9] bg-white hover:bg-[#f8fafc] text-xs font-semibold text-[#131416] transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export {activeTab === 'commissions' ? 'Commissions' : 'Sales'} CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fetchReport()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1d5fd6] hover:bg-[#154bb3] text-white text-xs font-semibold transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs">
          {errorMsg}
        </div>
      )}

      {/* 1. Quick Multi-Period Snapshots (Always Visible: Daily / Monthly / Yearly / All Time) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { key: 'daily' as PeriodType, label: "Today's Sales", data: snapshots.daily },
          { key: 'monthly' as PeriodType, label: 'This Month', data: snapshots.monthly },
          { key: 'yearly' as PeriodType, label: `This Year (${currentYear})`, data: snapshots.yearly },
          { key: 'all' as PeriodType, label: 'All-Time Total', data: snapshots.all },
        ].map((card) => {
          const isSelected = period === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setPeriod(card.key)}
              className={`text-left bg-white rounded-2xl p-4 border transition cursor-pointer ${
                isSelected
                  ? 'border-[#1d5fd6] ring-2 ring-[#1d5fd6]/15 shadow-xs'
                  : 'border-[#e2e5e9] hover:border-[#cbd5e1]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#5d5f60]">{card.label}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#334155]">
                  {card.data?.orders_count ?? 0} orders
                </span>
              </div>
              <div className="text-2xl font-extrabold text-[#131416] mt-2">
                ₹{Number(card.data?.sales_total || 0).toLocaleString('en-IN')}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5d5f60]">
                <span>
                  Commission:{' '}
                  <strong className="text-[#b45309]">
                    ₹{Number(card.data?.commission_total || 0).toLocaleString('en-IN')}
                  </strong>
                </span>
                <span className="text-[#15803d] font-semibold">
                  Net: ₹{Number(card.data?.net_after_commission || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Period Filter & Custom Date Range Bar */}
      <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#5d5f60] mr-1">
              <Filter className="w-3.5 h-3.5" /> Filter View:
            </span>
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'yearly', label: 'Yearly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'daily', label: 'Daily' },
                { id: 'custom', label: 'Custom Date Range' },
              ] as { id: PeriodType; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setPeriod(btn.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  period === btn.id
                    ? 'bg-[#1d5fd6] text-white'
                    : 'bg-[#f8fafc] border border-[#e2e5e9] text-[#5d5f60] hover:text-[#131416]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Contextual Date Input Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {period === 'daily' && (
              <div className="flex items-center gap-2 text-xs">
                <Calendar className="w-4 h-4 text-[#5d5f60]" />
                <span className="font-semibold text-[#5d5f60]">Select Day:</span>
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#e2e5e9] text-xs font-semibold text-[#131416]"
                />
              </div>
            )}

            {period === 'monthly' && (
              <div className="flex items-center gap-2 text-xs">
                <Calendar className="w-4 h-4 text-[#5d5f60]" />
                <span className="font-semibold text-[#5d5f60]">Select Month:</span>
                <input
                  type="month"
                  value={monthlyValue}
                  onChange={(e) => setMonthlyValue(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#e2e5e9] text-xs font-semibold text-[#131416]"
                />
              </div>
            )}

            {period === 'yearly' && (
              <div className="flex items-center gap-2 text-xs">
                <Calendar className="w-4 h-4 text-[#5d5f60]" />
                <span className="font-semibold text-[#5d5f60]">Select Year:</span>
                <select
                  value={yearlyValue}
                  onChange={(e) => setYearlyValue(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-[#e2e5e9] bg-white text-xs font-semibold text-[#131416]"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {period === 'custom' && (
              <form onSubmit={handleApplyCustomRange} className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#5d5f60]">From:</span>
                <input
                  type="date"
                  required
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                />
                <span className="font-semibold text-[#5d5f60]">To:</span>
                <input
                  type="date"
                  required
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-[#e2e5e9] text-xs text-[#131416]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-[#131416] hover:bg-[#2a2d33] text-white text-xs font-semibold cursor-pointer"
                >
                  Apply Date Range
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="text-[11px] text-[#5d5f60] pt-1 border-t border-[#f1f3f5]">
          Showing records for:{' '}
          <strong className="text-[#131416]">
            {period === 'all'
              ? 'All Time'
              : `${activeFilter.from_date || ''} to ${activeFilter.to_date || ''}`}
          </strong>
        </div>
      </div>

      {/* 3. Filtered Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Filtered Total Sales</span>
            <IndianRupee className="w-4 h-4 text-[#1d5fd6]" />
          </div>
          <div className="text-2xl font-extrabold text-[#131416]">
            ₹{Number(summary.sales_total || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#5d5f60]">
            {summary.orders_count || 0} paid orders • ₹
            {Number(summary.discount_total || 0).toLocaleString('en-IN')} coupon discounts
          </p>
        </div>

        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Total Commission Gone</span>
            <Award className="w-4 h-4 text-[#b45309]" />
          </div>
          <div className="text-2xl font-extrabold text-[#b45309]">
            ₹{Number(summary.commission_total || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#5d5f60]">
            {summary.commissions_count || 0} partner commissions credited
          </p>
        </div>

        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Commission Paid vs Pending</span>
            <Clock className="w-4 h-4 text-[#5d5f60]" />
          </div>
          <div className="text-lg font-extrabold text-[#131416]">
            Paid: ₹{Number(summary.commission_paid || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#b45309] font-semibold">
            Pending Payout: ₹{Number(summary.commission_pending || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white border border-[#e2e5e9] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d5f60] font-medium">
            <span>Net Revenue (After Comm.)</span>
            <CheckCircle className="w-4 h-4 text-[#15803d]" />
          </div>
          <div className="text-2xl font-extrabold text-[#15803d]">
            ₹{Number(summary.net_after_commission || 0).toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-[#5d5f60]">Platform net retention for period</p>
        </div>
      </div>

      {/* 4. Detail View Tabs */}
      <div className="flex items-center justify-between border-b border-[#e2e5e9] flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'sales'
                ? 'border-[#1d5fd6] text-[#1d5fd6]'
                : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Sale Details ({salesList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('commissions')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'commissions'
                ? 'border-[#1d5fd6] text-[#1d5fd6]'
                : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Commission Details ({commissionsList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
              activeTab === 'daily'
                ? 'border-[#1d5fd6] text-[#1d5fd6]'
                : 'border-transparent text-[#5d5f60] hover:text-[#131416]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Day-by-Day Summary ({dailyList.length})</span>
          </button>
        </div>

        <Link
          to="/admin/platform/affiliates"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d5fd6] hover:underline pb-2"
        >
          <span>Manage Partner Payouts</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* TAB 1: SALE DETAILS */}
      {activeTab === 'sales' && (
        <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
          {salesList.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#5d5f60]">
              No paid sales found in this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                    <th className="py-3 px-4">Date & Invoice</th>
                    <th className="py-3 px-4">Customer & Workspace</th>
                    <th className="py-3 px-4">Plan & Cycle</th>
                    <th className="py-3 px-4">Payment & Promo</th>
                    <th className="py-3 px-4">Partner Commission</th>
                    <th className="py-3 px-4 text-right">Sale Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {salesList.map((s) => (
                    <tr key={s.id} className="hover:bg-[#f8fafc] transition">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-mono font-bold text-[#131416]">#{s.invoice_number}</p>
                        <p className="text-[11px] text-[#5d5f60]">
                          {s.sale_at ? new Date(s.sale_at.replace(' ', 'T')).toLocaleString() : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#131416]">{s.tenant_name}</p>
                        <p className="text-[11px] text-[#5d5f60]">
                          {s.customer_name || 'Owner'} {s.customer_email ? `(${s.customer_email})` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#131416]">{s.plan_name || 'Plan'}</span>
                        <span className="block text-[11px] text-[#5d5f60] capitalize">
                          {s.billing_interval}
                        </span>
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded bg-[#f1f5f9] text-[#334155] font-semibold text-[10px] uppercase">
                          {String(s.payment_method || '').replace('_', ' ')}
                        </span>
                        {s.promo_code && (
                          <p className="text-[11px] text-[#15803d] font-mono">
                            Promo: {s.promo_code} (-₹{Number(s.discount_amount || 0).toLocaleString('en-IN')})
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {s.commission_amount ? (
                          <div>
                            <span className="font-bold text-[#b45309]">
                              -₹{Number(s.commission_amount).toLocaleString('en-IN')}
                            </span>
                            <p className="text-[10px] text-[#5d5f60]">
                              {s.affiliate_name} ({Number(s.commission_percent)}%)
                            </p>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#5d5f60]">Direct Sale (₹0)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#131416]">
                        {s.currency || 'INR'} {Number(s.amount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMMISSION DETAILS */}
      {activeTab === 'commissions' && (
        <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
          {commissionsList.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#5d5f60]">
              No affiliate commissions recorded in this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                    <th className="py-3 px-4">Date & Invoice</th>
                    <th className="py-3 px-4">Affiliate Partner</th>
                    <th className="py-3 px-4">Customer & Source</th>
                    <th className="py-3 px-4">Sale Amount</th>
                    <th className="py-3 px-4">Commission Gone</th>
                    <th className="py-3 px-4">Payout Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {commissionsList.map((c) => (
                    <tr key={c.id} className="hover:bg-[#f8fafc] transition">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-mono font-semibold text-[#131416]">
                          {c.invoice_number ? `#${c.invoice_number}` : `Comm #${c.id}`}
                        </p>
                        <p className="text-[11px] text-[#5d5f60]">
                          {c.event_at ? new Date(c.event_at.replace(' ', 'T')).toLocaleString() : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#131416]">{c.affiliate_name}</p>
                        <p className="text-[11px] text-[#5d5f60]">
                          {c.affiliate_email} •{' '}
                          <span className="font-mono text-[#1d5fd6]">{c.affiliate_referral_code}</span>
                        </p>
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
                          {c.attribution_type === 'both'
                            ? `Link + Coupon (${c.coupon_code || ''})`
                            : c.attribution_type === 'coupon_code'
                            ? `Coupon (${c.coupon_code || ''})`
                            : 'Referral Link'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#131416]">
                        {c.currency || 'INR'} {Number(c.gross_amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-extrabold text-[#b45309]">
                          {c.currency || 'INR'} {Number(c.commission_amount || 0).toLocaleString('en-IN')}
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DAY-BY-DAY SUMMARY */}
      {activeTab === 'daily' && (
        <div className="bg-white border border-[#e2e5e9] rounded-2xl shadow-xs overflow-hidden">
          {dailyList.length === 0 ? (
            <div className="p-12 text-center text-xs text-[#5d5f60]">
              No daily sales or commission entries found in this period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f8fafc] border-b border-[#e2e5e9] text-[#5d5f60] font-semibold">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Paid Orders</th>
                    <th className="py-3 px-4">Total Sales</th>
                    <th className="py-3 px-4">Discounts</th>
                    <th className="py-3 px-4">Commission Gone</th>
                    <th className="py-3 px-4 text-right">Net Retained</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {dailyList.map((d) => (
                    <tr key={d.date} className="hover:bg-[#f8fafc] transition">
                      <td className="py-3 px-4 font-bold text-[#131416]">
                        <button
                          type="button"
                          onClick={() => {
                            setDailyDate(d.date);
                            setPeriod('daily');
                          }}
                          className="text-[#1d5fd6] hover:underline cursor-pointer"
                          title="Click to inspect details for this exact day"
                        >
                          {d.date}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-[#131416]">{d.orders_count}</td>
                      <td className="py-3 px-4 font-bold text-[#131416]">
                        ₹{Number(d.sales_amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-[#5d5f60]">
                        ₹{Number(d.discount_amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#b45309]">
                        ₹{Number(d.commission_amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-[#15803d]">
                        ₹{Number(d.net_amount || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
