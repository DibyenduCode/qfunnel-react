import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getPlanOfferExpiresMs, usePlanOfferState } from './OfferCountdownBadge';

interface HeroOfferBannerProps {
  plans: any[];
  user: any;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function pickFeaturedOfferPlan(plans: any[], nowMs: number = Date.now()): any | null {
  if (!Array.isArray(plans) || plans.length === 0) return null;

  const activePlans = plans.filter((p) => {
    const exp = getPlanOfferExpiresMs(p);
    return exp !== null && exp > nowMs;
  });

  if (activePlans.length === 0) return null;

  // Prefer lifetime deal offers first, then soonest-expiring active offer
  activePlans.sort((a, b) => {
    const aLifetime = a.billing_interval === 'lifetime' ? 0 : 1;
    const bLifetime = b.billing_interval === 'lifetime' ? 0 : 1;
    if (aLifetime !== bLifetime) return aLifetime - bLifetime;
    return (getPlanOfferExpiresMs(a) ?? 0) - (getPlanOfferExpiresMs(b) ?? 0);
  });

  return activePlans[0];
}

export const HeroOfferBanner: React.FC<HeroOfferBannerProps> = ({ plans, user }) => {
  const featuredPlan = pickFeaturedOfferPlan(plans);
  const offer = usePlanOfferState(featuredPlan);

  if (!featuredPlan || !offer.isOfferActive) {
    return null;
  }

  const isLifetime = featuredPlan.billing_interval === 'lifetime';
  const targetHref = user
    ? `/admin/billing?plan=${encodeURIComponent(featuredPlan.slug)}`
    : `/register?plan=${encodeURIComponent(featuredPlan.slug)}`;

  const timerCells = [
    ...(offer.days > 0 ? [{ value: String(offer.days), unit: offer.days === 1 ? 'Day' : 'Days' }] : []),
    { value: pad2(offer.hours), unit: 'Hours' },
    { value: pad2(offer.minutes), unit: 'Min' },
    { value: pad2(offer.seconds), unit: 'Sec' },
  ];

  const billingSummary = isLifetime
    ? 'One-time payment, lifetime access.'
    : featuredPlan.billing_interval === 'yearly'
    ? 'Annual subscription offer.'
    : featuredPlan.billing_interval === 'semi_annual'
    ? '6-month billing offer.'
    : featuredPlan.billing_interval === 'quarterly'
    ? '3-month billing offer.'
    : 'Limited-time subscription rate.';

  return (
    <div className="pt-6 sm:pt-8 px-4 sm:px-8 max-w-6xl mx-auto">
      <div
        role="region"
        aria-label={`${featuredPlan.name} limited time offer`}
        className="offer-banner-enter rounded-2xl bg-[#131416] text-white px-5 py-5 sm:px-8 sm:py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6"
      >
        {/* Left: Clear Headline & Offer Price Statement */}
        <div
          className="offer-item-enter space-y-1.5 min-w-0 lg:max-w-md text-left"
          style={{ animationDelay: '70ms' }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#fbbf24]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#fbbf24] shrink-0" />
            <span>{offer.offerLabel}</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-tight">
            {featuredPlan.name} at ₹{offer.displayPrice.toLocaleString('en-IN')}
            {offer.hasDiscount && (
              <span className="ml-2.5 text-base sm:text-lg font-medium text-[#9ca3af] line-through">
                ₹{offer.regularPrice.toLocaleString('en-IN')}
              </span>
            )}
          </h2>

          <p className="text-sm text-[#d1d5db] leading-snug">
            {billingSummary} Offer closes when the countdown ends.
          </p>
        </div>

        {/* Center/Right: Prominent Tabular Countdown Blocks + Direct CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 shrink-0">
          <div
            aria-live="off"
            className="grid grid-flow-col auto-cols-fr gap-2 sm:gap-2.5"
          >
            {timerCells.map((cell, idx) => (
              <div
                key={cell.unit}
                style={{ animationDelay: `${130 + idx * 65}ms` }}
                className="offer-item-enter min-w-[60px] sm:min-w-[68px] rounded-xl bg-[#202329] px-3 py-2.5 text-center transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="overflow-hidden h-[28px] sm:h-[30px] flex items-center justify-center">
                  <span
                    key={`${cell.unit}-${cell.value}`}
                    className="offer-digit-slide text-2xl sm:text-[26px] leading-none font-bold text-white tabular-nums tracking-tight"
                  >
                    {cell.value}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-[#d1d5db]">
                  {cell.unit}
                </div>
              </div>
            ))}
          </div>

          <Link
            to={targetHref}
            style={{ animationDelay: `${130 + timerCells.length * 65}ms` }}
            className={`offer-item-enter group inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold text-white transition-colors duration-200 active:scale-[0.98] whitespace-nowrap ${
              isLifetime
                ? 'bg-[#d97706] hover:bg-[#b45309]'
                : 'bg-[#1d5fd6] hover:bg-[#1853bf]'
            }`}
          >
            <span>Claim ₹{offer.displayPrice.toLocaleString('en-IN')} Offer</span>
            <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </div>
  );
};
