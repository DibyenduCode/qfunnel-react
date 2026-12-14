import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { getDefaultWorkspaceHomeRoute, getRoleDisplayLabel } from '../utils/permissions';

interface AccessRestrictedCardProps {
  title?: string;
  description: string;
  role?: string | null;
  backTo?: string;
  backLabel?: string;
}

export const AccessRestrictedCard: React.FC<AccessRestrictedCardProps> = ({
  title = 'Access Restricted',
  description,
  role,
  backTo,
  backLabel,
}) => {
  const { role: storeRole, isPlatformAdmin, permissions } = useAuthStore();
  const effectiveRole = role ?? storeRole;
  const defaultHome = getDefaultWorkspaceHomeRoute(effectiveRole, isPlatformAdmin, permissions);
  const resolvedBackTo = backTo ?? defaultHome;
  const resolvedBackLabel =
    backLabel ?? (resolvedBackTo === '/admin/submissions' ? 'Go to Leads & Submissions' : 'Back to Dashboard');

  return (
    <div className="max-w-lg mx-auto my-8 bg-white border border-[#e2e5e9] rounded-2xl p-8 text-center shadow-xs space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5" />
      </div>
      <div className="space-y-1.5">
        <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
          Current Role: {getRoleDisplayLabel(effectiveRole, isPlatformAdmin)}
        </div>
        <h2 className="text-base font-bold text-[#131416] pt-1">{title}</h2>
        <p className="text-xs text-[#5d5f60] leading-relaxed">{description}</p>
      </div>
      <div className="pt-2">
        <Link
          to={resolvedBackTo}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1d5fd6] text-white text-xs font-semibold hover:bg-[#1853bf] transition shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{resolvedBackLabel}</span>
        </Link>
      </div>
    </div>
  );
};
