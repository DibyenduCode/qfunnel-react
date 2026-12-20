import React, { useState } from 'react';
import { Doughnut, Bar } from 'react-chartjs-2';
import { ChartOptions } from 'chart.js';
import { PieChart, BarChart3, List } from 'lucide-react';

export interface PreferenceOptionItem {
  id?: number;
  label: string;
  count: number;
  pct_of_audience: number;
  pct_of_question?: number;
  pct_of_field?: number;
  pct_of_form_leads?: number;
  is_top?: boolean;
}

interface QuestionPreferenceCardProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  respondentsCount: number;
  audienceBase: number;
  audienceLabel?: string;
  options: PreferenceOptionItem[];
  emptyMessage?: string;
  secondaryPctLabel?: string;
}

// Cohesive hierarchy palette: Dominant #1d5fd6, then calm stepped shades (no rainbow clutter)
const HIERARCHY_COLORS = [
  '#1d5fd6',
  '#5b8def',
  '#93b4f6',
  '#cbd5e1',
  '#e2e8f0',
  '#f1f5f9',
];

export const QuestionPreferenceCard: React.FC<QuestionPreferenceCardProps> = ({
  title,
  subtitle,
  badgeText,
  respondentsCount,
  audienceBase,
  audienceLabel = 'leads',
  options,
  emptyMessage = 'No responses recorded in this filter range.',
  secondaryPctLabel = 'of answers',
}) => {
  const [viewMode, setViewMode] = useState<'ring' | 'bar' | 'list'>('ring');

  const sorted = [...(options || [])].sort((a, b) => b.count - a.count);
  const totalCount = sorted.reduce((acc, o) => acc + Number(o.count || 0), 0);
  const topOption = sorted.find((o) => o.count > 0) || null;

  // Group slices beyond top 5 into "Other" for clean Ring visualization
  const chartItems = (() => {
    const nonZero = sorted.filter((o) => o.count > 0);
    if (nonZero.length <= 5) return nonZero;
    const head = nonZero.slice(0, 4);
    const tail = nonZero.slice(4);
    const tailSum = tail.reduce((acc, t) => acc + t.count, 0);
    return [
      ...head,
      {
        label: `Other (${tail.length})`,
        count: tailSum,
        pct_of_audience: audienceBase > 0 ? Number(((tailSum / audienceBase) * 100).toFixed(1)) : 0,
        pct_of_question: respondentsCount > 0 ? Number(((tailSum / respondentsCount) * 100).toFixed(1)) : 0,
      },
    ];
  })();

  const ringData = {
    labels: chartItems.map((o) => o.label),
    datasets: [
      {
        data: chartItems.map((o) => o.count),
        backgroundColor: chartItems.map((_, idx) => HIERARCHY_COLORS[Math.min(idx, HIERARCHY_COLORS.length - 1)]),
        borderColor: '#ffffff',
        borderWidth: 2,
        hoverOffset: 2,
      },
    ],
  };

  const ringOptions: ChartOptions<'doughnut'> = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#131416',
        padding: 8,
        titleFont: { size: 11, family: '"IBM Plex Sans", sans-serif' },
        bodyFont: { size: 11, family: '"IBM Plex Mono", monospace' },
        cornerRadius: 6,
        callbacks: {
          label: (ctx) => {
            const item = chartItems[ctx.dataIndex];
            const pct = item?.pct_of_audience ?? 0;
            return ` ${item?.count ?? 0} selected (${pct}% of ${audienceLabel})`;
          },
        },
      },
    },
  };

  const barItems = sorted.slice(0, 6);
  const barData = {
    labels: barItems.map((o) => (o.label.length > 26 ? `${o.label.slice(0, 25)}…` : o.label)),
    datasets: [
      {
        label: `% of ${audienceLabel}`,
        data: barItems.map((o) => o.pct_of_audience),
        backgroundColor: barItems.map((_, idx) => (idx === 0 ? '#1d5fd6' : '#cbd5e1')),
        borderRadius: 4,
        barThickness: 18,
      },
    ],
  };

  const barOptions: ChartOptions<'bar'> = {
    indexAxis: 'y' as const,
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#131416',
        padding: 8,
        titleFont: { size: 11, family: '"IBM Plex Sans", sans-serif' },
        bodyFont: { size: 11, family: '"IBM Plex Mono", monospace' },
        cornerRadius: 6,
        callbacks: {
          label: (ctx) => {
            const item = barItems[ctx.dataIndex];
            return ` ${item?.pct_of_audience ?? 0}% (${item?.count ?? 0} ${audienceLabel})`;
          },
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        max: 100,
        grid: { color: '#f0f1f2' },
        border: { display: false },
        ticks: {
          font: { size: 10, family: '"IBM Plex Mono", monospace' },
          color: '#5d5f60',
          callback: (val) => `${val}%`,
        },
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          font: { size: 11, family: '"IBM Plex Sans", sans-serif' },
          color: '#131416',
        },
      },
    },
  };

  return (
    <div className="bg-white border border-[#e8eaec] rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {badgeText && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#f4f6f8] text-[#5d5f60] border border-[#e8eaec]">
                  {badgeText}
                </span>
              )}
              <span className="text-[11px] text-[#5d5f60] tabular-nums">
                {respondentsCount.toLocaleString()} / {audienceBase.toLocaleString()} {audienceLabel} answered
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#131416] leading-snug">{title}</h3>
            {subtitle && <p className="text-xs text-[#5d5f60]">{subtitle}</p>}
          </div>

          {/* View Switcher */}
          <div className="flex items-center bg-[#f4f6f8] p-0.5 rounded-lg border border-[#e8eaec] shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('ring')}
              title="Ring & Breakdown View"
              className={`p-1.5 rounded-md transition ${
                viewMode === 'ring' ? 'bg-white text-[#1d5fd6] border border-[#e8eaec]' : 'text-[#5d5f60] hover:text-[#131416]'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('bar')}
              title="Bar Chart View"
              className={`p-1.5 rounded-md transition ${
                viewMode === 'bar' ? 'bg-white text-[#1d5fd6] border border-[#e8eaec]' : 'text-[#5d5f60] hover:text-[#131416]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Full Ranked List View"
              className={`p-1.5 rounded-md transition ${
                viewMode === 'list' ? 'bg-white text-[#1d5fd6] border border-[#e8eaec]' : 'text-[#5d5f60] hover:text-[#131416]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Majority Callout + 8px Proportional Balance Strip */}
        {totalCount > 0 && topOption ? (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5d5f60]">Majority leans toward:</span>
              <span className="font-semibold text-[#1d5fd6] truncate max-w-[65%]" title={topOption.label}>
                {topOption.label} ({topOption.pct_of_audience}% {audienceLabel})
              </span>
            </div>

            <div className="h-2 w-full rounded-full overflow-hidden bg-[#f1f5f9] flex gap-[2px]">
              {chartItems.map((seg, idx) => {
                const widthPct = totalCount > 0 ? Math.max(2, (seg.count / totalCount) * 100) : 0;
                return (
                  <div
                    key={idx}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: HIERARCHY_COLORS[Math.min(idx, HIERARCHY_COLORS.length - 1)],
                    }}
                    title={`${seg.label}: ${seg.count} (${seg.pct_of_audience}% of ${audienceLabel})`}
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-[#5d5f60] border border-dashed border-[#e8eaec] rounded-lg">
            {emptyMessage}
          </div>
        )}

        {/* Main Visualization */}
        {totalCount > 0 && viewMode === 'ring' && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-1">
            {/* Thin Doughnut Ring with Center Stat */}
            <div className="sm:col-span-4 relative h-36 flex items-center justify-center">
              <Doughnut data={ringData} options={ringOptions} />
              {topOption && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-lg font-bold text-[#131416] tabular-nums leading-none">
                    {topOption.pct_of_audience}%
                  </span>
                  <span className="text-[10px] text-[#5d5f60] mt-0.5">Top pick</span>
                </div>
              )}
            </div>

            {/* Ranked Breakdown Table */}
            <div className="sm:col-span-8 space-y-2">
              {sorted.slice(0, 5).map((opt, idx) => {
                const secondaryPct = opt.pct_of_question ?? opt.pct_of_field ?? 0;
                const dotColor = HIERARCHY_COLORS[Math.min(idx, HIERARCHY_COLORS.length - 1)];
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span className={`truncate ${idx === 0 && opt.count > 0 ? 'font-semibold text-[#131416]' : 'text-[#131416]'}`} title={opt.label}>
                          {opt.label}
                        </span>
                        {idx === 0 && opt.count > 0 && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-[#dcf1ff] text-[#1d5fd6] shrink-0">
                            Top
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-2 shrink-0 tabular-nums text-right">
                        <span className="font-semibold text-[#131416]">{opt.pct_of_audience}%</span>
                        <span className="text-[11px] text-[#5d5f60] w-10 text-right">
                          ({opt.count})
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-[#f1f5f9] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(opt.count > 0 ? 3 : 0, opt.pct_of_audience))}%`,
                            backgroundColor: idx === 0 ? '#1d5fd6' : '#94a3b8',
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-[#94a3b8] tabular-nums w-24 text-right shrink-0">
                        {secondaryPct}% {secondaryPctLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
              {sorted.length > 5 && (
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="text-[11px] font-medium text-[#1d5fd6] hover:underline pt-1"
                >
                  View all {sorted.length} options
                </button>
              )}
            </div>
          </div>
        )}

        {totalCount > 0 && viewMode === 'bar' && (
          <div className="h-44 pt-1">
            <Bar data={barData} options={barOptions} />
          </div>
        )}

        {totalCount > 0 && viewMode === 'list' && (
          <div className="space-y-1.5 pt-1 max-h-56 overflow-y-auto pr-1">
            <div className="grid grid-cols-12 text-[11px] text-[#5d5f60] pb-1 px-2">
              <span className="col-span-6">Option</span>
              <span className="col-span-3 text-right">% of {audienceLabel}</span>
              <span className="col-span-3 text-right">Count</span>
            </div>
            {sorted.map((opt, idx) => (
              <div
                key={idx}
                className="relative h-9 px-2.5 rounded-lg flex items-center overflow-hidden border border-[#f0f1f2]"
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-lg"
                  style={{
                    width: `${Math.min(100, Math.max(opt.count > 0 ? 3 : 0, opt.pct_of_audience))}%`,
                    backgroundColor: idx === 0 ? 'rgba(29, 95, 214, 0.12)' : 'rgba(148, 163, 184, 0.14)',
                  }}
                />
                <div className="relative z-10 grid grid-cols-12 w-full items-center text-xs">
                  <span className="col-span-6 font-medium text-[#131416] truncate pr-2" title={opt.label}>
                    {opt.label}
                  </span>
                  <span className="col-span-3 text-right font-semibold text-[#131416] tabular-nums">
                    {opt.pct_of_audience}%
                  </span>
                  <span className="col-span-3 text-right text-[#5d5f60] tabular-nums">
                    {opt.count.toLocaleString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
