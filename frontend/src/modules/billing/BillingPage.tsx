import React, { useEffect, useState, useRef } from 'react';
import { api, resolveMediaUrl } from '../../api/client';
import { showAlert, showConfirm } from '../../utils/swal';
import { OfferCountdownBadge, getEffectivePlanPriceClient, usePlanOfferState } from '../../components/OfferCountdownBadge';
import { useAuthStore } from '../../store/authStore';
import { AccessRestrictedCard } from '../../components/AccessRestrictedCard';
import { resolveWorkspacePermissions } from '../../utils/permissions';
import {
  CreditCard,
  Check,
  Sparkles,
  ArrowUpRight,
  Loader2,
  QrCode,
  Landmark,
  CheckCircle2,
  AlertTriangle,
  Lock,
  X,
  Clock,
  Upload,
  ShieldCheck,
  Receipt,
  XCircle,
  Crown,
  Tag,
} from 'lucide-react';

const loadCashfreeSdk = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).Cashfree) {
      resolve((window as any).Cashfree);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve((window as any).Cashfree);
    script.onerror = () => reject(new Error('Failed to load Cashfree payment SDK.'));
    document.body.appendChild(script);
  });
};

const loadRazorpaySdk = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).Razorpay) {
      resolve((window as any).Razorpay);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve((window as any).Razorpay);
    script.onerror = () => reject(new Error('Failed to load Razorpay payment SDK.'));
    document.body.appendChild(script);
  });
};

const formatInterval = (interval?: string) => {
  switch (interval) {
    case 'lifetime':
      return 'one-time';
    case 'quarterly':
      return '3mo';
    case 'semi_annual':
      return '6mo';
    case 'yearly':
      return 'yr';
    case 'monthly':
    default:
      return 'mo';
  }
};

type PaymentMethodKey = 'cashfree' | 'stripe' | 'razorpay' | 'paypal' | 'manual_custom' | 'bank_transfer';

const BillingPlanCard: React.FC<{
  p: any;
  plans: any[];
  currentPlanId: any;
  pendingRequest: any;
  upgradingPlanId: number | null;
  hasAutomatedGateway: boolean;
  formatInterval: (interval?: string) => string;
  onUpgrade: (plan: any) => void;
}> = ({
  p,
  plans,
  currentPlanId,
  pendingRequest,
  upgradingPlanId,
  hasAutomatedGateway,
  formatInterval,
  onUpgrade,
}) => {
  const offer = usePlanOfferState(p);
  const currentPlan = plans.find((pl: any) => pl.id === currentPlanId);
  const currentPlanPrice = Number(currentPlan?.price ?? 0);
  const isCurrent = p.id === currentPlanId;
  const planPrice = offer.displayPrice;
  const isDowngrade = !isCurrent && currentPlanPrice > 0 && planPrice < currentPlanPrice;
  const isPendingThisPlan = Boolean(pendingRequest && pendingRequest.plan_id === p.id);
  const limits = typeof p.limits_json === 'string' ? JSON.parse(p.limits_json || '{}') : p.limits_json || {};
  const feats = typeof p.features_json === 'string' ? JSON.parse(p.features_json || '{}') : p.features_json || {};
  const isPro = ['pro', 'enterprise'].includes(p.slug);
  const isLifetime = p.billing_interval === 'lifetime';

  const premiumHighlights = [
    { key: 'white_label', label: '100% White-Label (No Branding)' },
    { key: 'calculator_mode', label: 'Quote & Math Formula Engine' },
    { key: 'webhooks', label: 'HTTP Webhooks & Zapier/Make' },
    { key: 'csv_export', label: '1-Click CSV Lead Export' },
    { key: 'api_access', label: 'Developer REST API Keys' },
    { key: 'funnel_cloning', label: '1-Click Funnel Duplication' },
    { key: 'step_dropoff_analytics', label: 'Step Drop-Off Analytics' },
    { key: 'funnel_insights_analytics', label: 'Statistical Insights & Preference Charts' },
    { key: 'custom_tracking_pixels', label: 'Meta & TikTok Ad Pixels' },
  ];

  return (
    <div
      className={`w-full rounded-[12px] border p-5 flex flex-col justify-between transition-colors ${
        isCurrent
          ? 'bg-white border-[#1d5fd6] ring-1 ring-[#1d5fd6]'
          : isLifetime
          ? 'bg-gradient-to-b from-[#fffbeb] to-white border-[#f59e0b]/70 hover:border-[#d97706] hover:shadow-xs'
          : 'bg-white border-[#e8eaec] hover:border-[#1d5fd6]/40 hover:shadow-xs'
      }`}
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-[#131416]">{p.name}</h3>
          <div className="flex items-center gap-1.5">
            {isLifetime && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#fef3c7] text-[#b45309] border border-[#fde68a]">
                Lifetime Deal
              </span>
            )}
            {isCurrent && (
              <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-medium bg-[#dcfae5] text-[#04250e] border border-[#bbf7d0]">
                Active
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2 my-3">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl font-bold text-[#131416]">₹{planPrice.toLocaleString('en-IN')}</span>
            {offer.hasDiscount && (
              <span className="text-xs font-medium text-[#6b7280] line-through">
                ₹{offer.regularPrice.toLocaleString('en-IN')}
              </span>
            )}
            <span className="text-xs text-[#5d5f60]">
              {isLifetime ? ' / one-time' : `/${formatInterval(p.billing_interval)}`}
            </span>
          </div>

          {offer.isOfferActive && (
            <OfferCountdownBadge
              offer={offer}
              variant={isLifetime ? 'lifetime' : 'default'}
              showOfferPriceCallout={true}
            />
          )}
        </div>

        <p className="text-[11px] text-[#5d5f60] mb-4 min-h-[32px]">{p.description}</p>

        <div className="space-y-2 pt-2 border-t border-[#f0f1f2] text-xs">
          <div className="flex items-center gap-2 text-[#131416]">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{Number(limits.max_funnels || 0) <= 0 ? 'Unlimited' : limits.max_funnels} Funnels</span>
          </div>
          <div className="flex items-center gap-2 text-[#131416]">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {Number(limits.max_submissions_per_month || 0) <= 0
                ? 'Unlimited Leads'
                : `${Number(limits.max_submissions_per_month).toLocaleString()} Leads/mo`}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#131416]">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {Number(limits.max_team_members || 0) <= 0
                ? 'Unlimited Team Seats'
                : `${limits.max_team_members} Team Member${Number(limits.max_team_members) > 1 ? 's' : ''}`}
            </span>
          </div>

          {premiumHighlights.map(({ key, label }) => {
            const hasIt = feats[key] !== undefined ? Boolean(feats[key]) : (isPro || isLifetime);
            if (!hasIt) return null;
            return (
              <div key={key} className="flex items-center gap-2 text-[#131416]">
                <Check className="w-3.5 h-3.5 text-[#1d5fd6] shrink-0" />
                <span className="font-medium text-[#131416]">{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-6">
        {isCurrent ? (
          <button
            disabled
            className="w-full py-2.5 rounded-xl border border-[#e8eaec] bg-[#f4f6f8] text-xs font-semibold text-[#5d5f60] cursor-not-allowed"
          >
            Current Plan
          </button>
        ) : isDowngrade ? (
          <div className="space-y-1.5">
            <button
              disabled
              title="Downgrading to a lower plan tier is not permitted. You can only upgrade to a higher tier plan."
              className="w-full py-2.5 rounded-xl border border-[#e2e5e9] bg-[#f8fafc] text-xs font-semibold text-[#8c919a] cursor-not-allowed flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Downgrade Not Available</span>
            </button>
            <p className="text-[10px] text-center text-[#8c919a]">You can only upgrade to a higher tier plan</p>
          </div>
        ) : isPendingThisPlan ? (
          <button
            disabled
            className="w-full py-2.5 rounded-xl border border-[#fde68a] bg-[#fffbeb] text-[#b45309] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-not-allowed"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Pending Verification</span>
          </button>
        ) : (
          <div className="space-y-1.5">
            <button
              onClick={() => onUpgrade(p)}
              disabled={upgradingPlanId !== null || (Boolean(pendingRequest) && !hasAutomatedGateway)}
              className={`w-full py-2.5 rounded-xl text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50 ${
                isLifetime ? 'bg-[#d97706] hover:bg-[#b45309]' : 'bg-[#1d5fd6] hover:bg-[#1853bf]'
              }`}
            >
              {upgradingPlanId === p.id ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>
                    {planPrice <= 0
                      ? `Switch to ${p.name}`
                      : isLifetime
                      ? `Get Lifetime Access • ₹${planPrice.toLocaleString('en-IN')}`
                      : `Upgrade to ${p.name} • ₹${planPrice.toLocaleString('en-IN')}`}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
            {planPrice > 0 && (
              <p className="text-[10px] text-center text-[#5d5f60]">
                {hasAutomatedGateway
                  ? 'Instant Gateway or Manual QR/Bank Payment'
                  : 'Requires Payment & Super Admin Confirmation'}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const BillingPage: React.FC = () => {
  const { role, isPlatformAdmin, permissions } = useAuthStore();
  const perms = resolveWorkspacePermissions(role, isPlatformAdmin, permissions);
  const canManageBilling = perms.can_manage_billing;
  const [billingData, setBillingData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [upgradingPlanId, setUpgradingPlanId] = useState<number | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<string>('all');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Checkout Modal State
  const [checkoutPlan, setCheckoutPlan] = useState<any | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodKey | null>(null);
  const [txnRef, setTxnRef] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [qrImgError, setQrImgError] = useState(false);
  const [modalQrImgError, setModalQrImgError] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<any | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [promoError, setPromoError] = useState('');
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const intendedPlanHandledRef = useRef(false);

  useEffect(() => {
    if (!canManageBilling) {
      setLoading(false);
      return;
    }
    loadBilling();

    const params = new URLSearchParams(window.location.search);

    // Cashfree return verification
    const cfOrderId = params.get('cashfree_order_id');
    const cfPlanId = Number(params.get('plan_id')) || 0;
    if (cfOrderId && cfPlanId > 0) {
      verifyCashfreePayment(cfOrderId, cfPlanId);
      return;
    }

    // Stripe Checkout return verification
    const stripeSessionId = params.get('stripe_session_id');
    const stripePlanId = Number(params.get('plan_id')) || 0;
    if (stripeSessionId && stripePlanId > 0) {
      verifyStripePayment(stripeSessionId, stripePlanId);
      return;
    }

    // PayPal Checkout return capture & verification
    const paypalToken = params.get('token');
    const paypalPlanId = Number(params.get('paypal_plan_id')) || 0;
    if (paypalToken && paypalPlanId > 0) {
      verifyPayPalPayment(paypalToken, paypalPlanId);
      return;
    }

    if (params.get('stripe_cancelled') === '1' || params.get('paypal_cancelled') === '1') {
      setErr('Checkout was cancelled before payment completed. Your subscription has not changed.');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    setQrImgError(false);
    setModalQrImgError(false);
  }, [billingData?.gateways?.manual_custom?.qr_code_url, checkoutPlan]);

  // Auto-open checkout when redirected from Homepage pricing CTA (?plan=<slug>)
  useEffect(() => {
    if (!canManageBilling || intendedPlanHandledRef.current || !billingData?.plans?.length) return;

    const params = new URLSearchParams(window.location.search);
    const urlPlan = (params.get('plan') || '').trim();
    const storedPlan = (sessionStorage.getItem('qfunnel_intended_plan') || '').trim();
    const intendedSlug = urlPlan || storedPlan;
    const urlPromo = (params.get('promo') || '').trim();
    const storedPromo = (sessionStorage.getItem('qfunnel_intended_promo') || '').trim();
    const intendedPromo = (urlPromo || storedPromo).toUpperCase();
    if (!intendedSlug) return;

    // Ignore gateway verification callbacks
    if (params.get('cashfree_order_id') || params.get('stripe_session_id') || params.get('token')) {
      return;
    }

    intendedPlanHandledRef.current = true;
    sessionStorage.removeItem('qfunnel_intended_plan');
    sessionStorage.removeItem('qfunnel_intended_promo');
    if (urlPlan || urlPromo) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const plansList = billingData.plans || [];
    const targetPlan = plansList.find((pl: any) => pl.slug === intendedSlug);
    if (!targetPlan) return;

    if (targetPlan.billing_interval) {
      setSelectedCycle(targetPlan.billing_interval);
    }

    const activePlanId = billingData?.subscription?.plan_id;
    const hasPending = (billingData?.upgrade_requests || []).some((r: any) => r.status === 'pending');
    if (targetPlan.id !== activePlanId && !hasPending) {
      handleUpgrade(targetPlan, intendedPromo);
    }
  }, [billingData]);

  const loadBilling = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/billing');
      setBillingData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const verifyCashfreePayment = async (orderId: string, planId: number) => {
    try {
      setUpgradingPlanId(planId);
      setMsg('');
      setErr('');
      const res = await api.post('/api/billing/cashfree/verify', {
        order_id: orderId,
        plan_id: planId,
      });
      setMsg(res?.message || 'Cashfree payment verified! Your subscription is now active.');
      window.history.replaceState({}, document.title, window.location.pathname);
      await loadBilling();
    } catch (e: any) {
      setErr(e.message || 'Failed to verify Cashfree payment.');
    } finally {
      setUpgradingPlanId(null);
    }
  };

  const verifyStripePayment = async (sessionId: string, planId: number) => {
    try {
      setUpgradingPlanId(planId);
      setMsg('');
      setErr('');
      const res = await api.post('/api/billing/stripe/verify', {
        session_id: sessionId,
        plan_id: planId,
      });
      setMsg(res?.message || 'Stripe payment verified! Your subscription is now active.');
      window.history.replaceState({}, document.title, window.location.pathname);
      await loadBilling();
    } catch (e: any) {
      setErr(e.message || 'Failed to verify Stripe payment.');
    } finally {
      setUpgradingPlanId(null);
    }
  };

  const verifyPayPalPayment = async (orderId: string, planId: number) => {
    try {
      setUpgradingPlanId(planId);
      setMsg('');
      setErr('');
      const res = await api.post('/api/billing/paypal/verify', {
        order_id: orderId,
        plan_id: planId,
      });
      setMsg(res?.message || 'PayPal payment verified! Your subscription is now active.');
      window.history.replaceState({}, document.title, window.location.pathname);
      await loadBilling();
    } catch (e: any) {
      setErr(e.message || 'Failed to verify PayPal payment.');
    } finally {
      setUpgradingPlanId(null);
    }
  };

  const getAvailableMethods = (): { key: PaymentMethodKey; label: string; badge: string; isManual: boolean }[] => {
    const gw = billingData?.gateways || {};
    const list: { key: PaymentMethodKey; label: string; badge: string; isManual: boolean }[] = [];
    if (gw.cashfree?.enabled) list.push({ key: 'cashfree', label: 'Cashfree (UPI / Cards / NetBanking)', badge: 'Instant Verification', isManual: false });
    if (gw.stripe?.enabled) list.push({ key: 'stripe', label: 'Stripe (Credit / Debit Card)', badge: 'Instant Verification', isManual: false });
    if (gw.razorpay?.enabled) list.push({ key: 'razorpay', label: 'Razorpay (UPI / Cards / NetBanking)', badge: 'Instant Verification', isManual: false });
    if (gw.paypal?.enabled) list.push({ key: 'paypal', label: 'PayPal Express Checkout', badge: 'Instant Verification', isManual: false });
    if (gw.manual_custom?.enabled) {
      list.push({
        key: 'manual_custom',
        label: gw.manual_custom.title || 'UPI QR / Offline Payment',
        badge: 'Admin Approval Required',
        isManual: true,
      });
    }
    if (gw.bank_transfer?.enabled) {
      list.push({
        key: 'bank_transfer',
        label: 'Bank Wire / NEFT / IMPS',
        badge: 'Admin Approval Required',
        isManual: true,
      });
    }
    return list;
  };

  const applyPromoCode = async (targetPlan: any, rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!targetPlan || !clean) {
      setPromoError('Please enter a promo code.');
      return;
    }
    try {
      setValidatingPromo(true);
      setPromoError('');
      const res = await api.post('/api/billing/validate-promo', {
        plan_id: targetPlan.id,
        code: clean,
      });
      if (res?.promo) {
        setAppliedPromo(res.promo);
        setPromoInput(res.promo.code);
      }
    } catch (e: any) {
      setAppliedPromo(null);
      setPromoError(e.message || 'Invalid or expired promo code.');
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleActivateFreeWithPromo = async () => {
    if (!checkoutPlan || !appliedPromo) return;
    try {
      setSubmittingCheckout(true);
      setErr('');
      const res = await api.post('/api/billing/upgrade', {
        plan_id: checkoutPlan.id,
        promo_code: appliedPromo.code,
      });
      setCheckoutPlan(null);
      setAppliedPromo(null);
      setPromoInput('');
      setMsg(res?.message || `Successfully upgraded to ${checkoutPlan.name} with promo ${appliedPromo.code}!`);
      await loadBilling();
    } catch (e: any) {
      await showAlert('Activation Failed', e.message || 'Could not activate plan with promo code.', 'error');
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handleUpgrade = async (plan: any, prefillPromo: string = '') => {
    const planId = plan.id;
    const planPrice = getEffectivePlanPriceClient(plan);
    const currentPlan = (billingData?.plans || []).find((pl: any) => pl.id === billingData?.subscription?.plan_id);
    const currentPlanPrice = Number(currentPlan?.price ?? 0);

    if (currentPlanPrice > 0 && planPrice < currentPlanPrice) {
      setErr('Downgrading to a lower tier plan is not permitted. You can only upgrade to a higher tier plan.');
      return;
    }

    // Free plans activate directly without payment
    if (planPrice <= 0) {
      try {
        setUpgradingPlanId(planId);
        setMsg('');
        setErr('');
        await api.post('/api/billing/upgrade', { plan_id: planId });
        setMsg(`Subscription plan updated successfully to ${plan.name}!`);
        await loadBilling();
      } catch (e: any) {
        setErr(e.message || 'Subscription update failed.');
      } finally {
        setUpgradingPlanId(null);
      }
      return;
    }

    // Paid plan: open Checkout Modal requiring payment / Super Admin confirmation
    const methods = getAvailableMethods();
    setCheckoutPlan(plan);
    setSelectedMethod(methods.length > 0 ? methods[0].key : null);
    setTxnRef('');
    setCustomerNotes('');
    setProofUrl('');
    setPromoInput(prefillPromo || '');
    setAppliedPromo(null);
    setPromoError('');
    setMsg('');
    setErr('');
    if (prefillPromo) {
      applyPromoCode(plan, prefillPromo);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      await showAlert('File Too Large', 'Payment receipt image must be under 5MB.', 'warning');
      return;
    }
    try {
      setUploadingProof(true);
      const formData = new FormData();
      formData.append('proof_file', file);
      const res = await api.post('/api/billing/manual-request/upload-proof', formData);
      if (res?.proof_image_url) {
        setProofUrl(res.proof_image_url);
      }
    } catch (e: any) {
      await showAlert('Upload Failed', e.message || 'Failed to upload receipt image.', 'error');
    } finally {
      setUploadingProof(false);
      if (proofInputRef.current) proofInputRef.current.value = '';
    }
  };

  const handleOnlineCheckout = async () => {
    if (!checkoutPlan || !selectedMethod) return;
    const planId = checkoutPlan.id;
    const billingBaseUrl = `${window.location.origin}${window.location.pathname}`;

    try {
      setSubmittingCheckout(true);
      setErr('');

      if (selectedMethod === 'cashfree') {
        const orderRes = await api.post('/api/billing/cashfree/create-order', {
          plan_id: planId,
          promo_code: appliedPromo?.code || undefined,
          return_url: `${billingBaseUrl}?cashfree_order_id={order_id}&plan_id=${planId}`,
        });
        if (orderRes.payment_session_id) {
          const CashfreeFactory = await loadCashfreeSdk();
          const cashfree = CashfreeFactory({
            mode: orderRes.mode === 'production' ? 'production' : 'sandbox',
          });
          setCheckoutPlan(null);
          cashfree.checkout({
            paymentSessionId: orderRes.payment_session_id,
            redirectTarget: '_modal',
          }).then(async (result: any) => {
            if (result.error) {
              setErr(result.error.message || 'Cashfree payment was cancelled or failed.');
            } else if (result.paymentDetails) {
              await verifyCashfreePayment(orderRes.order_id, planId);
            }
          });
        }
        return;
      }

      if (selectedMethod === 'stripe') {
        const sessionRes = await api.post('/api/billing/stripe/create-session', {
          plan_id: planId,
          promo_code: appliedPromo?.code || undefined,
          success_url: `${billingBaseUrl}?stripe_session_id={CHECKOUT_SESSION_ID}&plan_id=${planId}`,
          cancel_url: `${billingBaseUrl}?stripe_cancelled=1`,
        });
        if (sessionRes.checkout_url) {
          window.location.href = sessionRes.checkout_url;
        }
        return;
      }

      if (selectedMethod === 'paypal') {
        const orderRes = await api.post('/api/billing/paypal/create-order', {
          plan_id: planId,
          promo_code: appliedPromo?.code || undefined,
          return_url: `${billingBaseUrl}?paypal_plan_id=${planId}`,
          cancel_url: `${billingBaseUrl}?paypal_cancelled=1`,
        });
        if (orderRes.approve_url) {
          window.location.href = orderRes.approve_url;
        }
        return;
      }

      if (selectedMethod === 'razorpay') {
        const orderRes = await api.post('/api/billing/razorpay/create-order', {
          plan_id: planId,
          promo_code: appliedPromo?.code || undefined,
        });
        const RazorpayCtor = await loadRazorpaySdk();
        setCheckoutPlan(null);
        const rzp = new RazorpayCtor({
          key: orderRes.key_id,
          amount: orderRes.amount_subunits,
          currency: orderRes.currency,
          name: 'FilterFunnel Subscription',
          description: `${orderRes.plan_name} Plan Upgrade`,
          order_id: orderRes.order_id,
          prefill: orderRes.prefill || {},
          handler: async (response: any) => {
            try {
              setUpgradingPlanId(planId);
              const verifyRes = await api.post('/api/billing/razorpay/verify', {
                plan_id: planId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              setMsg(verifyRes?.message || 'Razorpay payment verified! Subscription is now active.');
              await loadBilling();
            } catch (errVerify: any) {
              setErr(errVerify.message || 'Razorpay verification failed.');
            } finally {
              setUpgradingPlanId(null);
            }
          },
          modal: {
            ondismiss: () => {
              setErr('Razorpay checkout was closed before payment completed.');
            },
          },
        });
        rzp.open();
      }
    } catch (e: any) {
      await showAlert('Checkout Failed', e.message || 'Unable to start payment checkout.', 'error');
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan || !selectedMethod) return;
    if (txnRef.trim().length < 3) {
      await showAlert('Reference Required', 'Please enter a valid Transaction ID / UTR / Cheque Reference after making payment.', 'warning');
      return;
    }

    try {
      setSubmittingCheckout(true);
      const res = await api.post('/api/billing/manual-request', {
        plan_id: checkoutPlan.id,
        payment_method: selectedMethod,
        transaction_reference: txnRef.trim(),
        proof_image_url: proofUrl || null,
        customer_notes: customerNotes.trim(),
        promo_code: appliedPromo?.code || undefined,
      });
      setCheckoutPlan(null);
      await loadBilling();
      await showAlert(
        'Payment Submitted for Review',
        res?.message || 'Your payment confirmation has been sent to Super Admin. Your plan will upgrade automatically once verified.',
        'success'
      );
    } catch (e: any) {
      await showAlert('Submission Failed', e.message || 'Failed to submit manual payment confirmation.', 'error');
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handleCancelPendingRequest = async (reqId: number) => {
    const confirmed = await showConfirm(
      'Cancel Pending Payment Request?',
      'Your workspace will remain on its current plan and you can submit a new payment request afterwards.',
      'Yes, Cancel Request',
      true
    );
    if (!confirmed) return;

    try {
      await api.post(`/api/billing/manual-request/${reqId}/cancel`, {});
      setMsg('Pending payment request cancelled.');
      await loadBilling();
    } catch (e: any) {
      await showAlert('Cancel Failed', e.message || 'Could not cancel pending request.', 'error');
    }
  };

  if (!canManageBilling) {
    return (
      <AccessRestrictedCard
        title="Billing & Subscription Restricted"
        description="Only workspace owners and admins can view billing cycles, manage plans, or submit upgrades."
        role={role}
      />
    );
  }

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="bg-white border border-[#e8eaec] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-28 rounded-md skeleton-shimmer" />
            <div className="h-6 w-48 rounded-md skeleton-shimmer" />
            <div className="h-3 w-32 rounded-md skeleton-shimmer" />
          </div>
          <div className="flex-1 max-w-md grid grid-cols-2 gap-4">
            <div className="h-10 rounded-xl skeleton-shimmer" />
            <div className="h-10 rounded-xl skeleton-shimmer" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-[#e8eaec] rounded-2xl p-6 space-y-4">
              <div className="h-4 w-24 rounded-md skeleton-shimmer" />
              <div className="h-8 w-20 rounded-md skeleton-shimmer" />
              <div className="h-3 w-full rounded-md skeleton-shimmer" />
              <div className="h-9 w-full rounded-xl skeleton-shimmer pt-2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const sub = billingData?.subscription || {};
  const usage = billingData?.usage || {};
  const plans = billingData?.plans || [];
  const invoices = billingData?.invoices || [];
  const upgradeRequests = billingData?.upgrade_requests || [];
  const pendingRequest = upgradeRequests.find((r: any) => r.status === 'pending');
  const latestRejected = !pendingRequest && upgradeRequests[0]?.status === 'rejected' ? upgradeRequests[0] : null;
  const currentPlanId = sub.plan_id;
  const availableMethods = getAvailableMethods();
  const hasAutomatedGateway = availableMethods.some((m) => !m.isManual);
  const selectedMethodMeta = availableMethods.find((m) => m.key === selectedMethod) || null;

  return (
    <div className="space-y-8">
      {msg && (
        <div className="p-3.5 rounded-xl bg-[#dcfae5] border border-[#bbf7d0] text-[#2f7a45] text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
          <button onClick={() => setMsg('')} className="text-xs font-bold opacity-75 hover:opacity-100 p-1">
            Dismiss
          </button>
        </div>
      )}

      {err && (
        <div className="p-3.5 rounded-xl bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{err}</span>
          </div>
          <button onClick={() => setErr('')} className="text-xs font-bold opacity-75 hover:opacity-100 p-1">
            Dismiss
          </button>
        </div>
      )}

      {/* Pending Manual Payment Verification Banner */}
      {pendingRequest && (
        <div className="p-4 rounded-xl bg-[#fffbeb] border border-[#fde68a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#fef3c7] text-[#b45309] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-bold text-[#92400e]">
                  Upgrade Payment Pending Super Admin Verification
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef3c7] text-[#b45309] border border-[#fcd34d]">
                  Pending Approval
                </span>
              </div>
              <p className="text-xs text-[#92400e]/90">
                Requested <strong>{pendingRequest.plan_name}</strong> ({pendingRequest.currency || 'INR'}{' '}
                {Number(pendingRequest.amount || 0).toLocaleString('en-IN')}) • Reference:{' '}
                <code className="px-1.5 py-0.5 rounded bg-white border border-[#fde68a] font-mono text-[11px]">
                  {pendingRequest.transaction_reference}
                </code>
              </p>
              <p className="text-[11px] text-[#92400e]/80">
                Your current plan stays active until Super Admin verifies your payment receipt.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleCancelPendingRequest(pendingRequest.id)}
            className="px-3 py-1.5 rounded-lg border border-[#fcd34d] bg-white hover:bg-[#fef3c7]/50 text-[#92400e] text-xs font-semibold shrink-0 transition"
          >
            Cancel Request
          </button>
        </div>
      )}

      {/* Rejected Request Notice */}
      {latestRejected && (
        <div className="p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] flex items-start gap-3">
          <XCircle className="w-5 h-5 text-[#b91c1c] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <p className="font-bold text-[#991b1b]">
              Previous payment request for {latestRejected.plan_name} (Ref: {latestRejected.transaction_reference}) was declined
            </p>
            <p className="text-[#991b1b]/90">
              Reason: {latestRejected.admin_notes || 'Payment could not be verified. Please verify your UTR/reference and submit again.'}
            </p>
          </div>
        </div>
      )}

      {/* Monthly Lead Quota Exhausted Blocker Banner */}
      {usage?.is_lead_quota_exhausted && (
        <div className="p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center gap-3 shadow-xs">
          <AlertTriangle className="w-5 h-5 shrink-0 text-[#dc2626]" />
          <div>
            <strong className="block">Monthly Lead Quota Reached ({usage.submissions?.used ?? 0} / {usage.submissions?.limit ?? 100})</strong>
            <span>Your live funnels are paused from accepting new visitor submissions this month until you upgrade to a higher plan.</span>
          </div>
        </div>
      )}

      {/* Current Plan Overview Card */}
      <div className="bg-white border border-[#e8eaec] rounded-[12px] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-medium text-[#004cfd] block mb-1">
            Current Subscription
          </span>
          <h1 className="text-xl font-semibold text-[#131416]">
            {sub.plan_name || 'Free Plan'}
          </h1>
          <p className="text-xs text-[#687080] mt-1 flex items-center gap-2 flex-wrap">
            <span>
              Status:{' '}
              <span className="capitalize font-semibold text-emerald-600">
                {sub.status || 'Active'}
              </span>
            </span>
            {sub.billing_interval === 'lifetime' ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#fef3c7] text-[#b45309] border border-[#fde68a]">
                Lifetime Access • Never Expires
              </span>
            ) : sub.ends_at ? (
              <span className="text-[11px] text-[#5d5f60]">
                Renews/Expires:{' '}
                {new Date(sub.ends_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            ) : null}
          </p>
        </div>

        {/* Quota Usage Bars */}
        <div className="flex-1 max-w-md grid grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#687080]">Funnels</span>
              <span className="font-bold text-[#171A21]">
                {usage.funnels?.used ?? 0} / {usage.funnels?.is_unlimited || !usage.funnels?.limit || usage.funnels?.limit <= 0 ? '∞' : usage.funnels.limit}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#5B5BD6] rounded-full"
                style={{ width: `${usage.funnels?.is_unlimited ? 15 : Math.min(100, Number(usage.funnels?.percentage ?? 0))}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[#687080]">Monthly Leads</span>
              <span className={`font-bold ${usage.is_lead_quota_exhausted ? 'text-[#dc2626]' : 'text-[#171A21]'}`}>
                {usage.submissions?.used ?? 0} / {usage.submissions?.is_unlimited || !usage.submissions?.limit || usage.submissions?.limit <= 0 ? '∞' : usage.submissions.limit}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${usage.is_lead_quota_exhausted ? 'bg-[#dc2626]' : 'bg-emerald-500'}`}
                style={{ width: `${usage.submissions?.is_unlimited ? 15 : Math.min(100, Number(usage.submissions?.percentage ?? 0))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Subscription Plans Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#171A21]">Available Plans</h2>
            <p className="text-xs text-[#687080]">Upgrade or switch your tier for higher limits and pro features</p>
          </div>

          {(() => {
            const cycleDefs = [
              { id: 'monthly', label: 'Monthly' },
              { id: 'quarterly', label: '3 Months' },
              { id: 'semi_annual', label: '6 Months' },
              { id: 'yearly', label: 'Annual (1 Yr)' },
              { id: 'lifetime', label: 'Lifetime Deals' },
            ];
            const activeCycles = cycleDefs.filter((tab) =>
              plans.some((p: any) => (p.billing_interval || 'monthly') === tab.id)
            );
            if (activeCycles.length <= 1) return null;

            const tabsToShow = [{ id: 'all', label: 'All Cycles' }, ...activeCycles];
            return (
              <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-[#f4f6f8] border border-[#e2e5e9] flex-wrap">
                {tabsToShow.map((tab) => {
                  const isLifetimeTab = tab.id === 'lifetime';
                  const isActive = selectedCycle === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedCycle(tab.id)}
                      className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
                        isLifetimeTab
                          ? isActive
                            ? 'lifetime-tab-glossy lifetime-tab-glossy--active'
                            : 'lifetime-tab-glossy'
                          : isActive
                          ? 'bg-[#1d5fd6] text-white shadow-xs'
                          : 'text-[#5d5f60] hover:text-[#131416] hover:bg-white/70'
                      }`}
                    >
                      {isLifetimeTab && <Crown className="w-3.5 h-3.5 lifetime-crown-icon relative z-10" />}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>

        {(() => {
          const filteredBillingPlans = plans.filter(
            (p: any) => selectedCycle === 'all' || (p.billing_interval || 'monthly') === selectedCycle
          );
          const count = filteredBillingPlans.length;
          const useCenteredFlex = count >= 5;
          const gridClass =
            count === 1
              ? 'max-w-sm mx-auto grid grid-cols-1 gap-5'
              : count === 2
              ? 'max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5'
              : count === 3
              ? 'max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5'
              : count === 4
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4'
              : 'flex flex-wrap justify-center gap-4 items-stretch';

          return (
            <div className={gridClass}>
              {filteredBillingPlans.map((p: any) => {
                const card = (
                  <BillingPlanCard
                    key={p.id}
                    p={p}
                    plans={plans}
                    currentPlanId={currentPlanId}
                    pendingRequest={pendingRequest}
                    upgradingPlanId={upgradingPlanId}
                    hasAutomatedGateway={hasAutomatedGateway}
                    formatInterval={formatInterval}
                    onUpgrade={handleUpgrade}
                  />
                );
                if (useCenteredFlex) {
                  return (
                    <div key={p.id} className="w-full md:w-[calc(50%-8px)] xl:w-[calc(25%-12px)] flex">
                      {card}
                    </div>
                  );
                }
                return card;
              })}
            </div>
          );
        })()}
      </div>

      {/* Direct & Offline Payment Options Preview (UPI QR / Bank Wire) */}
      {(billingData?.gateways?.manual_custom?.enabled || billingData?.gateways?.bank_transfer?.enabled) && (
        <div className="bg-white border border-[#e8eaec] rounded-[12px] p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#171A21]">Direct & Offline Payment Options</h2>
            <p className="text-xs text-[#687080]">
              Click any plan's Upgrade button above to pay via UPI QR scan or Bank Transfer and submit your UTR/Transaction reference for Super Admin verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {billingData?.gateways?.manual_custom?.enabled && (
              <div className="p-5 rounded-xl border border-[#e2e5e9] bg-[#fcfdfe] space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#eef4ff] text-[#1d5fd6] flex items-center justify-center font-bold shrink-0">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-[#131416]">
                      {billingData.gateways.manual_custom.title || 'UPI & Offline Payment'}
                    </h3>
                    <p className="text-[11px] text-[#5d5f60]">Scan and pay directly or follow instructions</p>
                  </div>
                </div>

                {billingData.gateways.manual_custom.qr_code_url && (
                  <div className="flex flex-col sm:flex-row items-center gap-4 p-3 bg-white rounded-xl border border-[#e2e5e9]">
                    <div className="w-32 h-32 bg-white rounded-lg border border-[#e2e5e9] p-2 flex items-center justify-center shrink-0 overflow-hidden">
                      {!qrImgError ? (
                        <img
                          key={billingData.gateways.manual_custom.qr_code_url}
                          src={resolveMediaUrl(billingData.gateways.manual_custom.qr_code_url)}
                          alt="Company Payment QR Code"
                          className="max-w-full max-h-full object-contain"
                          onError={() => setQrImgError(true)}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center text-[#991b1b] p-1">
                          <AlertTriangle className="w-5 h-5 mb-1 opacity-75" />
                          <span className="text-[10px]">QR unavailable</span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 text-center sm:text-left">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#eef4ff] text-[#1d5fd6]">
                        Scan & Submit UTR
                      </span>
                      <p className="text-xs font-semibold text-[#131416]">Company Payment QR Code</p>
                      <p className="text-[11px] text-[#5d5f60]">
                        Open Google Pay, PhonePe, Paytm, BHIM, or any banking app to scan, then click Upgrade to submit your UTR.
                      </p>
                    </div>
                  </div>
                )}

                {billingData.gateways.manual_custom.instructions && (
                  <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e8eaec] text-xs text-[#131416] whitespace-pre-line leading-relaxed">
                    {billingData.gateways.manual_custom.instructions}
                  </div>
                )}
              </div>
            )}

            {billingData?.gateways?.bank_transfer?.enabled && (
              <div className="p-5 rounded-xl border border-[#e2e5e9] bg-[#fcfdfe] space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#f0fdf4] text-[#15803d] flex items-center justify-center font-bold shrink-0">
                    <Landmark className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-[#131416]">Bank Wire Transfer (NEFT / IMPS / RTGS)</h3>
                    <p className="text-[11px] text-[#5d5f60]">Direct corporate bank settlement</p>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-xl border border-[#e2e5e9] space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-[#f1f3f5]">
                    <span className="text-[#5d5f60]">Bank Name</span>
                    <span className="font-semibold text-[#131416]">{billingData.gateways.bank_transfer.bank_name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#f1f3f5]">
                    <span className="text-[#5d5f60]">Account Name</span>
                    <span className="font-semibold text-[#131416]">{billingData.gateways.bank_transfer.account_holder}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#f1f3f5]">
                    <span className="text-[#5d5f60]">Account Number</span>
                    <span className="font-semibold text-[#131416]">{billingData.gateways.bank_transfer.account_number}</span>
                  </div>
                  {billingData.gateways.bank_transfer.routing_code && (
                    <div className="flex justify-between py-1">
                      <span className="text-[#5d5f60]">Routing / IFSC Code</span>
                      <span className="font-semibold text-[#131416]">{billingData.gateways.bank_transfer.routing_code}</span>
                    </div>
                  )}
                </div>

                {billingData.gateways.bank_transfer.instructions && (
                  <div className="p-3 rounded-lg bg-[#f8fafc] border border-[#e8eaec] text-xs text-[#131416] whitespace-pre-line leading-relaxed">
                    {billingData.gateways.bank_transfer.instructions}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payment Requests & Invoices History */}
      {(upgradeRequests.length > 0 || invoices.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {upgradeRequests.length > 0 && (
            <div className="bg-white border border-[#e8eaec] rounded-[12px] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#b45309]" />
                <h3 className="text-sm font-bold text-[#131416]">Manual Payment Requests</h3>
              </div>
              <div className="divide-y divide-[#f1f3f5] text-xs">
                {upgradeRequests.slice(0, 6).map((req: any) => (
                  <div key={req.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#131416] truncate">
                        {req.plan_name} • {req.currency || 'INR'} {Number(req.amount || 0).toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-[#5d5f60] font-mono truncate">
                        Ref: {req.transaction_reference}
                        {req.promo_code ? ` • Promo: ${req.promo_code}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize shrink-0 ${
                        req.status === 'approved'
                          ? 'bg-[#dcfae5] text-[#166534]'
                          : req.status === 'pending'
                          ? 'bg-[#fef3c7] text-[#b45309]'
                          : req.status === 'rejected'
                          ? 'bg-[#fee2e2] text-[#991b1b]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {invoices.length > 0 && (
            <div className="bg-white border border-[#e8eaec] rounded-[12px] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#1d5fd6]" />
                <h3 className="text-sm font-bold text-[#131416]">Billing Invoices</h3>
              </div>
              <div className="divide-y divide-[#f1f3f5] text-xs">
                {invoices.slice(0, 6).map((inv: any) => (
                  <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#131416] font-mono">#{inv.invoice_number}</p>
                      <p className="text-[11px] text-[#5d5f60] capitalize">
                        {inv.payment_method?.replace('_', ' ')} • {inv.created_at ? new Date(inv.created_at).toLocaleDateString() : ''}
                        {inv.promo_code ? ` • Promo: ${inv.promo_code}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-[#131416]">
                        {inv.currency || 'INR'} {Number(inv.amount || 0).toLocaleString('en-IN')}
                      </p>
                      <span className="text-[10px] font-semibold text-[#166534] uppercase">{inv.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CHECKOUT & PAYMENT CONFIRMATION MODAL */}
      {checkoutPlan && (() => {
        const basePayable = getEffectivePlanPriceClient(checkoutPlan);
        const finalPayable = appliedPromo ? Number(appliedPromo.final_amount) : basePayable;
        const isZeroAfterPromo = Boolean(appliedPromo) && finalPayable <= 0;

        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs">
          <div className="bg-white border border-[#e2e5e9] rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#edf0f3]">
              <div>
                <h3 className="text-sm font-bold text-[#131416]">Complete Plan Upgrade Payment</h3>
                <p className="text-[11px] text-[#5d5f60]">
                  Upgrading to <strong>{checkoutPlan.name}</strong> ({checkoutPlan.billing_interval || 'monthly'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="p-1.5 rounded-lg text-[#5d5f60] hover:text-[#131416] hover:bg-[#f8fafc]"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Amount Summary */}
            <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#e2e5e9] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-[#5d5f60] block">Total Payable Amount</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-[#131416]">
                      ₹{finalPayable.toLocaleString('en-IN')}
                    </span>
                    {appliedPromo && appliedPromo.discount_amount > 0 && (
                      <span className="text-xs font-medium text-[#6b7280] line-through">
                        ₹{basePayable.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#e2e5e9] text-[11px] font-semibold text-[#131416] capitalize">
                  {checkoutPlan.billing_interval === 'lifetime' ? 'One-Time Lifetime' : `${checkoutPlan.billing_interval || 'monthly'} billing`}
                </span>
              </div>

              {/* Promo Code Input */}
              <div className="pt-2.5 border-t border-[#e2e5e9] space-y-1.5">
                {appliedPromo ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0] text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Tag className="w-3.5 h-3.5 text-[#15803d] shrink-0" />
                      <span className="font-bold text-[#166534] font-mono">{appliedPromo.code}</span>
                      <span className="text-[#15803d] truncate">
                        Applied (-₹{Number(appliedPromo.discount_amount || 0).toLocaleString('en-IN')})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoInput('');
                        setPromoError('');
                      }}
                      className="text-[11px] font-semibold text-[#991b1b] hover:underline shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[#5d5f60] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Have a promo code? Enter code"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoError) setPromoError('');
                        }}
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#e2e5e9] bg-white text-xs text-[#131416] font-mono uppercase focus:outline-hidden focus:border-[#1d5fd6]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={validatingPromo || !promoInput.trim()}
                      onClick={() => applyPromoCode(checkoutPlan, promoInput)}
                      className="px-3 py-1.5 rounded-lg border border-[#1d5fd6] bg-[#eef4ff] hover:bg-[#dbeafe] text-[#1d5fd6] text-xs font-semibold transition disabled:opacity-50"
                    >
                      {validatingPromo ? 'Checking...' : 'Apply'}
                    </button>
                  </div>
                )}
                {promoError && (
                  <p className="text-[11px] font-medium text-[#991b1b]">{promoError}</p>
                )}
              </div>
            </div>

            {isZeroAfterPromo ? (
              <div className="p-4 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] space-y-3 text-xs">
                <div className="flex items-start gap-2 text-[#166534]">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">100% Discount Applied!</p>
                    <p className="mt-0.5">
                      No payment is required with promo code <strong>{appliedPromo.code}</strong>. Click below to activate {checkoutPlan.name} immediately.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckoutPlan(null)}
                    className="px-4 py-2 rounded-xl border border-[#e2e5e9] bg-white text-xs font-semibold text-[#5d5f60]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submittingCheckout}
                    onClick={handleActivateFreeWithPromo}
                    className="px-4 py-2 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{submittingCheckout ? 'Activating...' : `Activate ${checkoutPlan.name} Free`}</span>
                  </button>
                </div>
              </div>
            ) : availableMethods.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-xs text-[#92400e] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">No Payment Gateway Enabled</p>
                  <p className="mt-0.5">
                    The platform administrator has not enabled any online or manual payment mode yet. Please contact support to activate your upgrade.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#131416]">Select Payment Method</label>
                  <div className="grid grid-cols-1 gap-2">
                    {availableMethods.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setSelectedMethod(m.key)}
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                          selectedMethod === m.key
                            ? 'border-[#1d5fd6] bg-[#eef4ff]/60 ring-1 ring-[#1d5fd6]'
                            : 'border-[#e2e5e9] bg-white hover:bg-[#f8fafc]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {m.isManual ? (
                            m.key === 'bank_transfer' ? (
                              <Landmark className="w-4 h-4 text-[#15803d] shrink-0" />
                            ) : (
                              <QrCode className="w-4 h-4 text-[#1d5fd6] shrink-0" />
                            )
                          ) : (
                            <CreditCard className="w-4 h-4 text-[#1d5fd6] shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-[#131416]">{m.label}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            m.isManual
                              ? 'bg-[#fef3c7] text-[#b45309]'
                              : 'bg-[#dcfae5] text-[#166534]'
                          }`}
                        >
                          {m.badge}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Automated Gateway Action */}
                {selectedMethodMeta && !selectedMethodMeta.isManual && (
                  <div className="space-y-4 pt-2 border-t border-[#edf0f3]">
                    <div className="p-3.5 rounded-xl bg-[#f0fdf4] border border-[#bbf7d0] text-xs text-[#166534] flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        You will be taken to <strong>{selectedMethodMeta.label}</strong>. After your payment completes, we automatically verify the transaction with the gateway and upgrade your plan immediately.
                      </span>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setCheckoutPlan(null)}
                        className="px-4 py-2 rounded-xl border border-[#e2e5e9] text-xs font-semibold text-[#5d5f60] hover:bg-[#f8fafc]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleOnlineCheckout}
                        disabled={submittingCheckout}
                        className="px-5 py-2 rounded-xl bg-[#1d5fd6] hover:bg-[#1853bf] text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                      >
                        {submittingCheckout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />}
                        <span>
                          {submittingCheckout
                            ? 'Connecting...'
                            : `Proceed to Pay ₹${finalPayable.toLocaleString('en-IN')}`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Manual / QR / Bank Transfer Submission Form */}
                {selectedMethodMeta && selectedMethodMeta.isManual && (
                  <form onSubmit={handleManualSubmit} className="space-y-4 pt-2 border-t border-[#edf0f3]">
                    {selectedMethod === 'manual_custom' && (
                      <div className="p-3.5 rounded-xl border border-[#e2e5e9] bg-[#fcfdfe] space-y-3">
                        {billingData?.gateways?.manual_custom?.qr_code_url && (
                          <div className="flex flex-col sm:flex-row items-center gap-4">
                            <div className="w-32 h-32 bg-white rounded-lg border border-[#e2e5e9] p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                              {!modalQrImgError ? (
                                <img
                                  key={billingData.gateways.manual_custom.qr_code_url}
                                  src={resolveMediaUrl(billingData.gateways.manual_custom.qr_code_url)}
                                  alt="Scan QR to Pay"
                                  className="max-w-full max-h-full object-contain"
                                  onError={() => setModalQrImgError(true)}
                                />
                              ) : (
                                <span className="text-[10px] text-[#991b1b] text-center">QR image unavailable</span>
                              )}
                            </div>
                            <div className="text-xs space-y-1 text-center sm:text-left">
                              <p className="font-bold text-[#131416]">
                                Step 1: Scan QR & Pay ₹{finalPayable.toLocaleString('en-IN')}
                              </p>
                              <p className="text-[11px] text-[#5d5f60]">
                                Pay using any UPI app (GPay, PhonePe, Paytm, BHIM), then enter your Transaction UTR below for Super Admin verification.
                              </p>
                            </div>
                          </div>
                        )}
                        {billingData?.gateways?.manual_custom?.instructions && (
                          <div className="p-2.5 rounded-lg bg-[#f8fafc] border border-[#e8eaec] text-xs text-[#131416] whitespace-pre-line">
                            {billingData.gateways.manual_custom.instructions}
                          </div>
                        )}
                      </div>
                    )}

                    {selectedMethod === 'bank_transfer' && billingData?.gateways?.bank_transfer && (
                      <div className="p-3.5 rounded-xl border border-[#e2e5e9] bg-[#fcfdfe] space-y-2 text-xs">
                        <p className="font-bold text-[#131416]">
                          Step 1: Transfer ₹{finalPayable.toLocaleString('en-IN')} to Bank Account
                        </p>
                        <div className="grid grid-cols-2 gap-1.5 bg-white p-2.5 rounded-lg border border-[#e2e5e9]">
                          <span className="text-[#5d5f60]">Bank:</span>
                          <span className="font-semibold text-[#131416]">{billingData.gateways.bank_transfer.bank_name}</span>
                          <span className="text-[#5d5f60]">Account Holder:</span>
                          <span className="font-semibold text-[#131416]">{billingData.gateways.bank_transfer.account_holder}</span>
                          <span className="text-[#5d5f60]">Account No:</span>
                          <span className="font-semibold font-mono text-[#131416]">{billingData.gateways.bank_transfer.account_number}</span>
                          {billingData.gateways.bank_transfer.routing_code && (
                            <>
                              <span className="text-[#5d5f60]">IFSC / Routing:</span>
                              <span className="font-semibold font-mono text-[#131416]">{billingData.gateways.bank_transfer.routing_code}</span>
                            </>
                          )}
                        </div>
                        {billingData.gateways.bank_transfer.instructions && (
                          <p className="text-[11px] text-[#5d5f60] whitespace-pre-line">
                            {billingData.gateways.bank_transfer.instructions}
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-[#131416] mb-1">
                        Transaction ID / UTR / Cheque Reference *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={txnRef}
                        onChange={(e) => setTxnRef(e.target.value)}
                        placeholder="e.g. UTR412345678901 or NEFT-REF-8821"
                        className="w-full px-3 py-2 rounded-xl border border-[#e2e5e9] bg-white text-xs text-[#131416] font-mono focus:outline-hidden focus:border-[#1d5fd6]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#131416] mb-1">
                        Upload Payment Screenshot / Receipt (Optional)
                      </label>
                      <input
                        ref={proofInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleProofUpload}
                        className="hidden"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => proofInputRef.current?.click()}
                          disabled={uploadingProof}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e5e9] bg-[#f8fafc] hover:bg-[#eef4ff] text-xs font-semibold text-[#131416] transition disabled:opacity-50"
                        >
                          {uploadingProof ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                          <span>{proofUrl ? 'Replace Receipt Image' : 'Attach Screenshot'}</span>
                        </button>
                        {proofUrl && (
                          <span className="text-[11px] text-[#166534] font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Uploaded
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#131416] mb-1">Notes for Admin (Optional)</label>
                      <textarea
                        rows={2}
                        value={customerNotes}
                        onChange={(e) => setCustomerNotes(e.target.value)}
                        placeholder="e.g. Paid from Google Pay (+91 98...) or corporate account"
                        className="w-full p-2.5 rounded-xl border border-[#e2e5e9] bg-white text-xs text-[#131416]"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setCheckoutPlan(null)}
                        className="px-4 py-2 rounded-xl border border-[#e2e5e9] text-xs font-semibold text-[#5d5f60] hover:bg-[#f8fafc]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submittingCheckout || Boolean(pendingRequest)}
                        className="px-5 py-2 rounded-xl bg-[#1d5fd6] hover:bg-[#1853bf] text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-60"
                      >
                        {submittingCheckout ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
                        <span>{submittingCheckout ? 'Submitting...' : 'Submit for Super Admin Confirmation'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
        );
      })()}
    </div>
  );
};
