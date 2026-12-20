import React from 'react';
import { Bar } from 'react-chartjs-2';
import { ChartOptions } from 'chart.js';
import { QuestionPreferenceCard } from './QuestionPreferenceCard';

interface QuoteOutcomesSectionProps {
  quoteDistribution: {
    enabled: boolean;
    count: number;
    min: number;
    max: number;
    avg: number;
    median: number;
    total_value: number;
    bins: Array<{
      label: string;
      count: number;
      pct_of_audience: number;
      is_top?: boolean;
    }>;
  } | null;
  destinations: Array<{
    id: number;
    name: string;
    reach_count: number;
    pct_of_completed?: number;
    pct_of_audience?: number;
  }>;
  completedCount: number;
  audienceBase: number;
  audienceLabel?: string;
}

export const QuoteOutcomesSection: React.FC<QuoteOutcomesSectionProps> = ({
  quoteDistribution,
  destinations,
  completedCount,
  audienceBase,
  audienceLabel = 'leads',
}) => {
  const showQuotes = Boolean(quoteDistribution && (quoteDistribution.enabled || quoteDistribution.count > 0));
  const bins = quoteDistribution?.bins || [];

  const quoteChartData = {
    labels: bins.map((b) => b.label),
    datasets: [
      {
        label: 'Leads in Bracket',
        data: bins.map((b) => b.count),
        backgroundColor: bins.map((b) => (b.is_top ? '#1d5fd6' : '#cbd5e1')),
        borderRadius: 4,
        barPercentage: 0.6,
      },
    ],
  };

  const quoteChartOptions: ChartOptions<'bar'> = {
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
            const b = bins[ctx.dataIndex];
            return ` ${b.count} quotes (${b.pct_of_audience}%)`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: '#e5e5e5' },
        ticks: { font: { size: 10, family: '"IBM Plex Mono", monospace' }, color: '#5d5f60' },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#f0f1f2' },
        border: { display: false },
        ticks: {
          precision: 0,
          font: { size: 10, family: '"IBM Plex Mono", monospace' },
          color: '#5d5f60',
        },
      },
    },
  };

  const destOptions = (destinations || []).map((d, idx) => ({
    id: d.id,
    label: d.name || `Outcome ${idx + 1}`,
    count: Number(d.reach_count || 0),
    pct_of_audience: Number(d.pct_of_audience ?? 0),
    pct_of_question: Number(d.pct_of_completed ?? 0),
  }));

  return (
    <div className={`grid grid-cols-1 ${showQuotes ? 'lg:grid-cols-2' : ''} gap-4`}>
      {showQuotes && quoteDistribution && (
        <div className="bg-white border border-[#e8eaec] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#f4f6f8] text-[#5d5f60] border border-[#e8eaec]">
                Calculator Quotes
              </span>
              <h3 className="text-sm font-semibold text-[#131416] mt-1">Quote Value Distribution</h3>
            </div>
            <span className="text-xs font-semibold text-[#1d5fd6] tabular-nums">
              {quoteDistribution.count.toLocaleString()} quotes generated
            </span>
          </div>

          <div className="grid grid-cols-4 border border-[#e8eaec] rounded-lg divide-x divide-[#e8eaec] bg-[#fafbfc]">
            <div className="p-2.5 text-center">
              <span className="text-[10px] text-[#5d5f60] block">Min</span>
              <span className="text-xs font-semibold text-[#131416] tabular-nums">
                {quoteDistribution.min.toLocaleString()}
              </span>
            </div>
            <div className="p-2.5 text-center">
              <span className="text-[10px] text-[#5d5f60] block">Average</span>
              <span className="text-xs font-semibold text-[#1d5fd6] tabular-nums">
                {quoteDistribution.avg.toLocaleString()}
              </span>
            </div>
            <div className="p-2.5 text-center">
              <span className="text-[10px] text-[#5d5f60] block">Median</span>
              <span className="text-xs font-semibold text-[#131416] tabular-nums">
                {quoteDistribution.median.toLocaleString()}
              </span>
            </div>
            <div className="p-2.5 text-center">
              <span className="text-[10px] text-[#5d5f60] block">Max</span>
              <span className="text-xs font-semibold text-[#131416] tabular-nums">
                {quoteDistribution.max.toLocaleString()}
              </span>
            </div>
          </div>

          {bins.length > 0 ? (
            <div className="h-44">
              <Bar data={quoteChartData} options={quoteChartOptions} />
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-[#5d5f60] border border-dashed border-[#e8eaec] rounded-lg">
              No calculated quotes recorded in this period yet.
            </div>
          )}
        </div>
      )}

      <QuestionPreferenceCard
        title="Final Destination Outcomes"
        subtitle="Which result or redirect path completed leads reached."
        badgeText="Outcomes"
        respondentsCount={completedCount}
        audienceBase={audienceBase > 0 ? audienceBase : completedCount}
        audienceLabel={audienceLabel}
        secondaryPctLabel="of completed"
        options={destOptions}
        emptyMessage="No completed destination outcomes recorded yet."
      />
    </div>
  );
};
