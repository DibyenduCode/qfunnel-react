import React from 'react';
import { TrendingUp, AlertTriangle } from 'lucide-react';

interface AudienceSummaryHeaderProps {
  summary: any;
  audience: string;
}

export const AudienceSummaryHeader: React.FC<AudienceSummaryHeaderProps> = ({
  summary,
  audience,
}) => {
  const totalVisitors = Number(summary?.total_visitors ?? 0);
  const qualifiedLeads = Number(summary?.qualified_leads ?? 0);
  const completedCount = Number(summary?.completed_count ?? 0);
  const captureRate = Number(summary?.lead_capture_rate ?? 0);
  const completionRate = Number(summary?.completion_rate ?? 0);
  const topPref = summary?.top_preference || null;
  const biggestDrop = summary?.biggest_dropoff || null;
  const audienceBase = Number(summary?.audience_base ?? 0);

  const audienceLabel =
    audience === 'qualified'
      ? 'qualified leads'
      : audience === 'completed'
      ? 'completed respondents'
      : 'visitors';

  return (
    <div className="space-y-4">
      {/* 1-Line Majority Finding Banner */}
      {audienceBase > 0 && topPref ? (
        <div className="bg-white border border-[#e8eaec] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#131416]">
            <span className="w-2 h-2 rounded-full bg-[#1d5fd6] shrink-0 mt-1 sm:mt-0" />
            <p className="leading-relaxed">
              Out of <strong className="font-semibold tabular-nums">{audienceBase.toLocaleString()}</strong> {audienceLabel}, the strongest preference is{' '}
              <strong className="text-[#1d5fd6] font-semibold">“{topPref.option_label}”</strong>{' '}
              (<span className="font-semibold tabular-nums">{topPref.pct_of_audience}%</span> • {topPref.count.toLocaleString()} selected on{' '}
              <span className="text-[#5d5f60]">“{topPref.question_text}”</span>).
            </p>
          </div>
          {biggestDrop && biggestDrop.drop_pct > 15 && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#92400e] bg-[#fffbeb] border border-[#fde68a] px-2.5 py-1 rounded-lg shrink-0 self-start sm:self-auto">
              <AlertTriangle className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
              <span>Highest drop-off at {biggestDrop.step_label} ({biggestDrop.drop_pct}%)</span>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#e8eaec] rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-[#5d5f60]">
          <TrendingUp className="w-4 h-4 text-[#94a3b8] shrink-0" />
          <span>Share your funnel link to start collecting audience preferences and lead statistics.</span>
        </div>
      )}

      {/* Unified Hairline KPI Strip (Flat, no icon-in-circle tiles) */}
      <div className="bg-white border border-[#e8eaec] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e8eaec]">
        <div className="p-4 sm:px-5 space-y-1">
          <span className="text-xs font-medium text-[#5d5f60] block">Total Visitors</span>
          <div className="text-2xl font-semibold text-[#131416] tabular-nums tracking-tight">
            {totalVisitors.toLocaleString()}
          </div>
          <span className="text-[11px] text-[#5d5f60] block">Funnel page views & sessions</span>
        </div>

        <div className="p-4 sm:px-5 space-y-1">
          <span className="text-xs font-medium text-[#5d5f60] block">Qualified Leads</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[#131416] tabular-nums tracking-tight">
              {qualifiedLeads.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-[#2f7a45] tabular-nums">
              {captureRate}% capture
            </span>
          </div>
          <span className="text-[11px] text-[#5d5f60] block">Submitted contact form details</span>
        </div>

        <div className="p-4 sm:px-5 space-y-1">
          <span className="text-xs font-medium text-[#5d5f60] block">Completed Funnel</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-[#131416] tabular-nums tracking-tight">
              {completedCount.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-[#1d5fd6] tabular-nums">
              {completionRate}% rate
            </span>
          </div>
          <span className="text-[11px] text-[#5d5f60] block">Reached final outcome step</span>
        </div>

        <div className="p-4 sm:px-5 space-y-1">
          <span className="text-xs font-medium text-[#5d5f60] block">Dominant Preference</span>
          {topPref ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-[#1d5fd6] tabular-nums tracking-tight">
                  {topPref.pct_of_audience}%
                </span>
                <span className="text-xs font-medium text-[#131416] truncate max-w-[140px]" title={topPref.option_label}>
                  {topPref.option_label}
                </span>
              </div>
              <span className="text-[11px] text-[#5d5f60] truncate block" title={topPref.question_text}>
                {topPref.count.toLocaleString()} of {audienceBase.toLocaleString()} {audienceLabel}
              </span>
            </>
          ) : (
            <>
              <div className="text-2xl font-semibold text-[#94a3b8] tabular-nums">—</div>
              <span className="text-[11px] text-[#5d5f60] block">Awaiting question responses</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
