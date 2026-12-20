import React from 'react';
import { Bar } from 'react-chartjs-2';
import { ChartOptions } from 'chart.js';

interface SliderStatsCardProps {
  title: string;
  respondentsCount: number;
  audienceBase: number;
  audienceLabel?: string;
  stats: {
    min: number;
    max: number;
    avg: number;
    median: number;
    unit?: string;
  };
  bins: Array<{
    label: string;
    count: number;
    pct_of_audience: number;
    pct_of_question: number;
    is_top?: boolean;
  }>;
}

export const SliderStatsCard: React.FC<SliderStatsCardProps> = ({
  title,
  respondentsCount,
  audienceBase,
  audienceLabel = 'leads',
  stats,
  bins,
}) => {
  const unit = stats?.unit ? ` ${stats.unit}` : '';
  const hasData = respondentsCount > 0 && bins.length > 0;
  const topBin = bins.find((b) => b.is_top) || null;

  const chartData = {
    labels: bins.map((b) => b.label),
    datasets: [
      {
        label: 'Respondents',
        data: bins.map((b) => b.count),
        backgroundColor: bins.map((b) => (b.is_top ? '#1d5fd6' : '#cbd5e1')),
        borderRadius: 4,
        barPercentage: 0.65,
      },
    ],
  };

  const chartOptions: ChartOptions<'bar'> = {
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
            return ` ${b.count} ${audienceLabel} (${b.pct_of_audience}% of ${audienceLabel})`;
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

  return (
    <div className="bg-white border border-[#e8eaec] rounded-xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#f4f6f8] text-[#5d5f60] border border-[#e8eaec]">
              Numeric Slider
            </span>
            <span className="text-[11px] text-[#5d5f60] tabular-nums">
              {respondentsCount.toLocaleString()} / {audienceBase.toLocaleString()} {audienceLabel} answered
            </span>
          </div>
          <h3 className="text-sm font-semibold text-[#131416] leading-snug">{title}</h3>
        </div>
        {topBin && (
          <span className="text-[11px] font-semibold text-[#1d5fd6] shrink-0">
            Cluster: {topBin.label} ({topBin.pct_of_audience}%)
          </span>
        )}
      </div>

      {/* Min / Avg / Median / Max Strip */}
      <div className="grid grid-cols-4 border border-[#e8eaec] rounded-lg divide-x divide-[#e8eaec] bg-[#fafbfc]">
        <div className="p-2.5 text-center">
          <span className="text-[10px] text-[#5d5f60] block">Min</span>
          <span className="text-xs font-semibold text-[#131416] tabular-nums">{stats.min}{unit}</span>
        </div>
        <div className="p-2.5 text-center">
          <span className="text-[10px] text-[#5d5f60] block">Average</span>
          <span className="text-xs font-semibold text-[#1d5fd6] tabular-nums">{stats.avg}{unit}</span>
        </div>
        <div className="p-2.5 text-center">
          <span className="text-[10px] text-[#5d5f60] block">Median</span>
          <span className="text-xs font-semibold text-[#131416] tabular-nums">{stats.median}{unit}</span>
        </div>
        <div className="p-2.5 text-center">
          <span className="text-[10px] text-[#5d5f60] block">Max</span>
          <span className="text-xs font-semibold text-[#131416] tabular-nums">{stats.max}{unit}</span>
        </div>
      </div>

      {hasData ? (
        <div className="h-36">
          <Bar data={chartData} options={chartOptions} />
        </div>
      ) : (
        <div className="py-6 text-center text-xs text-[#5d5f60] border border-dashed border-[#e8eaec] rounded-lg">
          No slider values submitted in this filter range.
        </div>
      )}
    </div>
  );
};
