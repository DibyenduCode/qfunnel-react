import React from 'react';
import { Bar } from 'react-chartjs-2';
import { ChartOptions } from 'chart.js';

interface FunnelDropoffChartProps {
  steps: Array<{
    label: string;
    count: number;
    pct_of_top: number;
    drop_pct: number;
  }>;
  hasDropoffFeature: boolean;
  onUpgradeClick: () => void;
}

export const FunnelDropoffChart: React.FC<FunnelDropoffChartProps> = ({
  steps,
  hasDropoffFeature,
  onUpgradeClick,
}) => {
  const safeSteps = steps || [];
  const data = {
    labels: safeSteps.map((s) => s.label),
    datasets: [
      {
        label: 'Visitors Retained (%)',
        data: safeSteps.map((s) => s.pct_of_top),
        backgroundColor: safeSteps.map((s, idx) =>
          idx === 0 || idx === safeSteps.length - 1
            ? '#1d5fd6'
            : s.drop_pct > 25
            ? '#e11d48'
            : '#60a5fa'
        ),
        borderRadius: 4,
        barThickness: 18,
      },
    ],
  };

  const options: ChartOptions<'bar'> = {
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
            const st = safeSteps[ctx.dataIndex];
            const dropTxt = st.drop_pct > 0 ? ` • Drop: ${st.drop_pct}%` : '';
            return ` ${st.count.toLocaleString()} (${st.pct_of_top}%)${dropTxt}`;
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
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#131416]">Step-by-Step Audience Drop-Off</h2>
            {!hasDropoffFeature && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#dcf1ff] text-[#1d5fd6]">
                PRO
              </span>
            )}
          </div>
          <p className="text-xs text-[#5d5f60] mt-0.5">
            Percentage of funnel visitors retained through each checkpoint.
          </p>
        </div>

        {!hasDropoffFeature && (
          <button
            type="button"
            onClick={onUpgradeClick}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#1d5fd6] text-white hover:bg-[#1853bf] transition shrink-0"
          >
            Upgrade to Unlock
          </button>
        )}
      </div>

      {!hasDropoffFeature ? (
        <div className="h-52 border border-dashed border-[#e8eaec] rounded-lg flex flex-col items-center justify-center text-center p-6 space-y-2 bg-[#fafbfc]">
          <p className="text-xs font-semibold text-[#131416]">Step-by-step drop-off chart is a Pro feature</p>
          <p className="text-[11px] text-[#5d5f60] max-w-xs">
            Upgrade to see exact step-by-step retention percentages and identify where leads drop out.
          </p>
        </div>
      ) : safeSteps.length === 0 ? (
        <div className="h-52 border border-dashed border-[#e8eaec] rounded-lg flex items-center justify-center text-xs text-[#5d5f60]">
          No progression steps recorded yet.
        </div>
      ) : (
        <div className="h-56">
          <Bar data={data} options={options} />
        </div>
      )}
    </div>
  );
};
