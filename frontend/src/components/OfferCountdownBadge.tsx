import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export interface PlanOfferState {
  isOfferActive: boolean;
  hasDiscount: boolean;
  regularPrice: number;
  displayPrice: number;
  offerPrice: number | null;
  offerLabel: string;
  expiresAtMs: number | null;
  remainingMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function getPlanOfferExpiresMs(plan: any): number | null {
  const iso = plan?.offer_expires_at_iso;
  if (iso && typeof iso === 'string') {
    const t = Date.parse(iso);
    if (!Number.isNaN(t)) return t;
  }
  const raw = plan?.offer_expires_at;
  if (raw && typeof raw === 'string') {
    const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T') + 'Z';
    const t = Date.parse(normalized);
    if (!Number.isNaN(t)) return t;
  }
  return null;
}

export function getEffectivePlanPriceClient(plan: any, nowMs: number = Date.now()): number {
  const regularPrice = Number(plan?.price || 0);
  const offerPrice = plan?.offer_price !== null && plan?.offer_price !== undefined && plan?.offer_price !== ''
    ? Number(plan.offer_price)
    : null;
  const expiresAtMs = getPlanOfferExpiresMs(plan);
  const isActive = expiresAtMs !== null && expiresAtMs > nowMs;
  if (isActive && offerPrice !== null && offerPrice > 0) {
    return offerPrice;
  }
  return regularPrice;
}

export function usePlanOfferState(plan: any): PlanOfferState {
  const expiresAtMs = getPlanOfferExpiresMs(plan);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    if (!expiresAtMs || expiresAtMs <= Date.now()) {
      return;
    }
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expiresAtMs) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtMs]);

  const remainingMs = expiresAtMs && expiresAtMs > nowMs ? expiresAtMs - nowMs : 0;
  const isOfferActive = remainingMs > 0;

  const regularPrice = Number(plan?.price || 0);
  const rawOfferPrice = plan?.offer_price !== null && plan?.offer_price !== undefined && plan?.offer_price !== ''
    ? Number(plan.offer_price)
    : null;
  const offerPrice = rawOfferPrice !== null && rawOfferPrice > 0 ? rawOfferPrice : null;

  const displayPrice = isOfferActive && offerPrice !== null ? offerPrice : regularPrice;
  const hasDiscount = isOfferActive && offerPrice !== null && offerPrice < regularPrice;
  const offerLabel = (plan?.offer_label && String(plan.offer_label).trim()) || 'Limited Offer';

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    isOfferActive,
    hasDiscount,
    regularPrice,
    displayPrice,
    offerPrice,
    offerLabel,
    expiresAtMs,
    remainingMs,
    days,
    hours,
    minutes,
    seconds,
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

interface OfferCountdownBadgeProps {
  offer: PlanOfferState;
  variant?: 'lifetime' | 'default' | 'compact';
  showOfferPriceCallout?: boolean;
}

export const OfferCountdownBadge: React.FC<OfferCountdownBadgeProps> = ({
  offer,
  variant = 'lifetime',
  showOfferPriceCallout = true,
}) => {
  if (!offer.isOfferActive) {
    return null;
  }

  const timeParts: string[] = [];
  if (offer.days > 0) {
    timeParts.push(`${offer.days}d`);
  }
  timeParts.push(`${pad2(offer.hours)}h`);
  timeParts.push(`${pad2(offer.minutes)}m`);
  timeParts.push(`${pad2(offer.seconds)}s`);

  const activeOfferAmount = offer.offerPrice ?? offer.displayPrice;

  if (variant === 'compact') {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#fffbeb] to-[#fef3c7] border border-[#f59e0b]/45 text-[10px] font-semibold text-[#92400e] shadow-2xs">
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d97706] opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#d97706]" />
        </span>
        <span className="truncate max-w-[110px]">{offer.offerLabel}</span>
        <span className="font-mono font-bold tabular-nums text-[#78350f]">
          {offer.days > 0 ? `${offer.days}d ` : ''}
          {pad2(offer.hours)}:{pad2(offer.minutes)}:{pad2(offer.seconds)}
        </span>
      </div>
    );
  }

  const isLifetime = variant === 'lifetime';

  return (
    <div
      className={`offer-timer-glaze rounded-xl border px-3 py-2.5 transition-all ${
        isLifetime
          ? 'border-[#f59e0b]/50 bg-gradient-to-r from-[#fffbeb] via-[#fef3c7]/75 to-[#fffbeb] shadow-[0_2px_10px_-3px_rgba(217,119,6,0.22)]'
          : 'border-[#93c5fd]/60 bg-gradient-to-r from-[#eff6ff] via-[#f8fafc] to-[#eff6ff] shadow-[0_2px_10px_-3px_rgba(29,95,214,0.16)]'
      }`}
    >
      <div className="relative z-[2] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                isLifetime ? 'bg-[#d97706]' : 'bg-[#1d5fd6]'
              }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                isLifetime ? 'bg-[#d97706]' : 'bg-[#1d5fd6]'
              }`}
            />
          </span>
          <Clock className={`w-3 h-3 shrink-0 ${isLifetime ? 'text-[#b45309]' : 'text-[#1d5fd6]'}`} />
          <span
            className={`text-[11px] font-bold tracking-tight truncate ${
              isLifetime ? 'text-[#92400e]' : 'text-[#0a3a80]'
            }`}
          >
            {offer.offerLabel}
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tracking-tight tabular-nums shadow-2xs shrink-0 ${
            isLifetime ? 'bg-[#78350f] text-[#fef3c7]' : 'bg-[#0a3a80] text-white'
          }`}
        >
          {timeParts.map((part, idx) => (
            <React.Fragment key={part + idx}>
              {idx > 0 && <span className="opacity-60 text-[10px]">:</span>}
              <span>{part}</span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {showOfferPriceCallout && activeOfferAmount > 0 && (
        <div
          className={`relative mt-1.5 flex items-center justify-between text-[10px] font-semibold ${
            isLifetime ? 'text-[#92400e]/90' : 'text-[#1e40af]/90'
          }`}
        >
          <span>Special Offer Price</span>
          <span className="font-bold">
            ₹{activeOfferAmount.toLocaleString('en-IN')}
            {offer.hasDiscount && (
              <span className="ml-1.5 line-through opacity-60 font-normal">
                ₹{offer.regularPrice.toLocaleString('en-IN')}
              </span>
            )}
          </span>
        </div>
      )}
    </div>
  );
};
