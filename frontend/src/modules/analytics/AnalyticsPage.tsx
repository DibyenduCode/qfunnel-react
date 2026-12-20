import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { UpgradeModal } from '../../components/UpgradeModal';
import { AccessRestrictedCard } from '../../components/AccessRestrictedCard';
import { resolveWorkspacePermissions } from '../../utils/permissions';
import { AudienceSummaryHeader } from './components/AudienceSummaryHeader';
import { FunnelDropoffChart } from './components/FunnelDropoffChart';
import { QuestionPreferenceCard } from './components/QuestionPreferenceCard';
import { SliderStatsCard } from './components/SliderStatsCard';
import { FormFieldsAnalyticsCard } from './components/FormFieldsAnalyticsCard';
import { QuoteOutcomesSection } from './components/QuoteOutcomesSection';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { BarChart3, Download, Lock, Sparkles } from 'lucide-react';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export const AnalyticsPage: React.FC = () => {
  const { features, isPlatformAdmin, role, permissions } = useAuthStore();
  const perms = resolveWorkspacePermissions(role, isPlatformAdmin, permissions);
  const canViewAnalytics = perms.can_view_analytics;
  const canExport = perms.can_export_submissions;
  const hasDropoff = Boolean(features?.step_dropoff_analytics || isPlatformAdmin);

  const [searchParams, setSearchParams] = useSearchParams();
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeFeatureMeta, setUpgradeFeatureMeta] = useState<{ title: string; description: string }>({
    title: 'Funnel Statistical Insights & Preference Charts',
    description:
      'Unlock visual quiz preference charts (% of leads), slider response histograms, form field breakdowns, calculator quote brackets, and CSV insights export.',
  });
  const [hasInsightsFromApi, setHasInsightsFromApi] = useState<boolean | null>(null);
  const hasInsights = Boolean(
    isPlatformAdmin || (hasInsightsFromApi !== null ? hasInsightsFromApi : features?.funnel_insights_analytics)
  );

  const openUpgradeModal = (title: string, description: string) => {
    setUpgradeFeatureMeta({ title, description });
    setUpgradeModalOpen(true);
  };

  const [funnels, setFunnels] = useState<any[]>([]);
  const [selectedFunnelId, setSelectedFunnelId] = useState<string>(searchParams.get('funnel_id') || '');
  const [dateRange, setDateRange] = useState<string>('all');
  const [audience, setAudience] = useState<string>('all');
  const [leadStatus, setLeadStatus] = useState<string>('');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (canViewAnalytics) {
      loadAnalytics();
    } else {
      setLoading(false);
    }
  }, [selectedFunnelId, dateRange, audience, leadStatus, customStart, customEnd, canViewAnalytics]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const params: Record<string, any> = {
        date_range: dateRange,
        audience,
      };
      if (selectedFunnelId) params.funnel_id = selectedFunnelId;
      if (leadStatus) params.lead_status = leadStatus;
      if (dateRange === 'custom' && customStart) params.start_date = customStart;
      if (dateRange === 'custom' && customEnd) params.end_date = customEnd;

      const res = await api.get('/api/analytics', params);
      setFunnels(res.funnels || []);
      if (typeof res.has_insights_feature === 'boolean') {
        setHasInsightsFromApi(res.has_insights_feature);
      }
      if (!selectedFunnelId && res.selected_funnel_id) {
        setSelectedFunnelId(String(res.selected_funnel_id));
      }
      setAnalytics(res.analytics);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFunnelChange = (newId: string) => {
    setSelectedFunnelId(newId);
    const next = new URLSearchParams(searchParams);
    if (newId) next.set('funnel_id', newId);
    else next.delete('funnel_id');
    setSearchParams(next, { replace: true });
  };

  if (!canViewAnalytics) {
    return (
      <AccessRestrictedCard
        title="Analytics Access Restricted"
        description="Your current role is scoped to Leads & Submissions only and does not include funnel analytics."
        role={role}
      />
    );
  }

  const summary = analytics?.summary || {};
  const audienceBase = Number(summary?.audience_base ?? 0);
  const audienceLabel =
    audience === 'qualified' ? 'leads' : audience === 'completed' ? 'completed' : 'visitors';

  const trendLabels = analytics?.activity_trend?.labels || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const trendStarts = analytics?.activity_trend?.starts || [0, 0, 0, 0, 0, 0, 0];
  const trendCompletions = analytics?.activity_trend?.completions || [0, 0, 0, 0, 0, 0, 0];

  const trendData = {
    labels: trendLabels,
    datasets: [
      {
        label: 'Quiz starts',
        data: trendStarts,
        borderColor: '#1d5fd6',
        backgroundColor: '#1d5fd6',
        tension: 0,
        borderWidth: 2,
        pointRadius: trendLabels.length > 20 ? 1.5 : 3,
        pointHoverRadius: 5,
        fill: false,
      },
      {
        label: 'Completions',
        data: trendCompletions,
        borderColor: '#2a8798',
        backgroundColor: '#2a8798',
        tension: 0,
        borderWidth: 2,
        pointRadius: trendLabels.length > 20 ? 1.5 : 3,
        pointHoverRadius: 5,
        fill: false,
      },
    ],
  };

  const trendOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        align: 'start' as const,
        labels: {
          boxWidth: 8,
          boxHeight: 8,
          usePointStyle: true,
          font: { size: 11, family: '"IBM Plex Sans", sans-serif' },
          color: '#5d5f60',
        },
      },
      tooltip: {
        backgroundColor: '#131416',
        padding: 8,
        titleFont: { size: 11, family: '"IBM Plex Sans", sans-serif' },
        bodyFont: { size: 11, family: '"IBM Plex Mono", monospace' },
        cornerRadius: 6,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: '#e5e5e5' },
        ticks: {
          maxTicksLimit: 8,
          font: { size: 11, family: '"IBM Plex Sans", sans-serif' },
          color: '#5d5f60',
        },
      },
      y: {
        beginAtZero: true,
        grid: { color: '#f0f1f2' },
        border: { display: false },
        ticks: {
          precision: 0,
          maxTicksLimit: 5,
          font: { size: 11, family: '"IBM Plex Mono", monospace' },
          color: '#5d5f60',
        },
      },
    },
  };

  const questionCharts: any[] = analytics?.question_charts || [];
  const leadStages: any[] = analytics?.lead_stages || [];
  const progressionSteps: any[] = analytics?.progression_steps || [];

  const exportQs = new URLSearchParams({
    funnel_id: selectedFunnelId || '',
    date_range: dateRange,
    audience,
    ...(leadStatus ? { lead_status: leadStatus } : {}),
    ...(dateRange === 'custom' && customStart ? { start_date: customStart } : {}),
    ...(dateRange === 'custom' && customEnd ? { end_date: customEnd } : {}),
  }).toString();

  return (
    <div className="max-w-[1280px] mx-auto space-y-6">
      {/* Top Header + Compound Filter Bar */}
      <div className="flex flex-col gap-4 pb-4 border-b border-[#e8eaec]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[#131416] tracking-tight">Funnel Insights & Lead Preferences</h1>
            <p className="text-xs text-[#5d5f60] mt-0.5">
              See how your total audience and qualified leads respond across quiz steps, forms, and outcomes.
            </p>
          </div>

          {canExport && selectedFunnelId && (
            hasInsights ? (
              <a
                href={`/admin/analytics/export?${exportQs}`}
                download
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e8eaec] bg-white text-xs font-medium text-[#131416] hover:bg-[#f4f6f8] transition self-start sm:self-auto"
              >
                <Download className="w-3.5 h-3.5 text-[#5d5f60]" />
                <span>Export Summary CSV</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() =>
                  openUpgradeModal(
                    'Funnel Statistical Insights & CSV Export',
                    'Download complete question preference shares, slider histograms, form breakdowns, and outcome summaries as CSV files.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e8eaec] bg-[#f8fafc] text-xs font-medium text-[#5d5f60] hover:border-[#1d5fd6]/40 hover:text-[#1d5fd6] transition self-start sm:self-auto cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Export Summary CSV</span>
                <span className="px-1.5 py-0.2 rounded text-[9px] bg-[#dcf1ff] text-[#1d5fd6] font-bold">PRO</span>
              </button>
            )
          )}
        </div>

        {/* Single-Row Compound Controls (32-36px height) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Funnel Selector */}
          <select
            value={selectedFunnelId}
            onChange={(e) => handleFunnelChange(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#e8eaec] text-xs font-medium text-[#131416] bg-white focus:outline-none focus:border-[#1d5fd6] cursor-pointer min-w-[200px]"
          >
            {funnels.map((f: any) => (
              <option key={f.id} value={f.id}>
                {f.name} {f.funnel_mode === 'calculator' ? '(Calculator)' : ''}
              </option>
            ))}
          </select>

          {/* Segmented Audience Toggle */}
          <div className="inline-flex items-center bg-[#f1f5f9] p-0.5 rounded-lg border border-[#e8eaec] h-9">
            {[
              { id: 'all', label: 'All Visitors' },
              { id: 'qualified', label: 'Qualified Leads' },
              { id: 'completed', label: 'Completed' },
            ].map((tab) => {
              const lockedTab = !hasInsights && tab.id !== 'all';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (lockedTab) {
                      openUpgradeModal(
                        'Audience Segmentation & Preference Insights',
                        'Segment preference charts by Qualified Leads or Completed sessions to see what converts best.'
                      );
                      return;
                    }
                    setAudience(tab.id);
                  }}
                  className={`px-3 h-7 rounded-md text-xs font-medium transition cursor-pointer inline-flex items-center gap-1 ${
                    audience === tab.id
                      ? 'bg-white text-[#131416] border border-[#e8eaec]'
                      : 'text-[#5d5f60] hover:text-[#131416]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {lockedTab && <Lock className="w-3 h-3 text-[#8c919a]" />}
                </button>
              );
            })}
          </div>

          {/* Date Range Select */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#e8eaec] text-xs font-medium text-[#131416] bg-white focus:outline-none focus:border-[#1d5fd6] cursor-pointer"
          >
            <option value="all">All Time</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="custom">Custom Range</option>
          </select>

          {dateRange === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#e8eaec] text-xs text-[#131416] bg-white"
              />
              <span className="text-xs text-[#5d5f60]">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#e8eaec] text-xs text-[#131416] bg-white"
              />
            </div>
          )}

          {/* Optional CRM Stage Filter */}
          {leadStages.length > 0 && hasInsights && (
            <select
              value={leadStatus}
              onChange={(e) => setLeadStatus(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#e8eaec] text-xs font-medium text-[#131416] bg-white focus:outline-none focus:border-[#1d5fd6] cursor-pointer"
            >
              <option value="">All CRM Stages</option>
              {leadStages.map((st: any) => (
                <option key={st.id || st.slug} value={st.slug}>
                  Stage: {st.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="h-12 rounded-xl skeleton-shimmer" />
          <div className="h-24 rounded-xl skeleton-shimmer" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 h-64 rounded-xl skeleton-shimmer" />
            <div className="lg:col-span-5 h-64 rounded-xl skeleton-shimmer" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-60 rounded-xl skeleton-shimmer" />
            <div className="h-60 rounded-xl skeleton-shimmer" />
          </div>
        </div>
      ) : !analytics ? (
        <div className="bg-white border border-[#e8eaec] rounded-xl p-14 text-center text-xs text-[#5d5f60]">
          No funnels or analytics data found yet. Create a funnel to start tracking audience preferences.
        </div>
      ) : (
        <>
          {/* Tier 1: Executive Finding + Unified Hairline KPI Strip */}
          <AudienceSummaryHeader summary={summary} audience={audience} />

          {/* Tier 2: Step Progression & Velocity (Balanced Row) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7">
              <FunnelDropoffChart
                steps={progressionSteps}
                hasDropoffFeature={hasDropoff}
                onUpgradeClick={() =>
                  openUpgradeModal(
                    'Step-by-Step Drop-Off Analytics',
                    'See exact step-by-step retention percentages and identify exactly where visitors leave your funnel.'
                  )
                }
              />
            </div>

            <div className="lg:col-span-5 bg-white border border-[#e8eaec] rounded-xl p-5 flex flex-col justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#131416]">Visitor Velocity</h2>
                <p className="text-xs text-[#5d5f60] mt-0.5">
                  Daily quiz starts vs completed outcomes ({dateRange === '30d' ? '30 days' : dateRange === '90d' ? '90 days' : 'recent activity'}).
                </p>
              </div>
              <div className="h-56 w-full">
                <Line data={trendData} options={trendOptions} />
              </div>
            </div>
          </div>

          {!hasInsights ? (
            <div className="bg-white border border-[#e8eaec] rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#dcf1ff] text-[#1d5fd6] text-[11px] font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Premium Feature</span>
                </div>
                <h2 className="text-base font-semibold text-[#131416] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#1d5fd6]" />
                  <span>Funnel Statistical Insights & Lead Preference Charts</span>
                </h2>
                <p className="text-xs text-[#5d5f60] leading-relaxed">
                  See exactly what percentage of your total audience and qualified leads prefer each quiz option, visualize slider score distributions, analyze form-field responses, track calculator quote brackets, and export full insights as CSV.
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-[#131416]">
                  <span className="px-2.5 py-1 rounded-md bg-[#f8fafc] border border-[#e8eaec]">Question % Preference Rings & Bars</span>
                  <span className="px-2.5 py-1 rounded-md bg-[#f8fafc] border border-[#e8eaec]">Slider Histograms</span>
                  <span className="px-2.5 py-1 rounded-md bg-[#f8fafc] border border-[#e8eaec]">Form & Quote Breakdowns</span>
                  <span className="px-2.5 py-1 rounded-md bg-[#f8fafc] border border-[#e8eaec]">Summary CSV Export</span>
                </div>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    openUpgradeModal(
                      'Funnel Statistical Insights & Preference Charts',
                      'Unlock quiz option preferences (% of leads), slider histograms, form field breakdowns, calculator quote brackets, and CSV insights export.'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-[#1d5fd6] hover:bg-[#154bb3] text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Upgrade Plan to Unlock</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Tier 3: Quiz Question Preference Breakdown Grid */}
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-[#131416]">Quiz Question Preferences</h2>
                  <p className="text-xs text-[#5d5f60]">
                    See which options your {audience === 'qualified' ? 'qualified leads' : 'visitors'} lean toward most on every question.
                  </p>
                </div>

                {questionCharts.length === 0 ? (
                  <div className="bg-white border border-[#e8eaec] rounded-xl p-8 text-center text-xs text-[#5d5f60]">
                    This funnel does not have question nodes configured yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {questionCharts.map((qc: any, idx: number) =>
                      qc.kind === 'slider' ? (
                        <SliderStatsCard
                          key={qc.id || idx}
                          title={`${idx + 1}. ${qc.question_text}`}
                          respondentsCount={Number(qc.respondents_count || 0)}
                          audienceBase={audienceBase}
                          audienceLabel={audienceLabel}
                          stats={qc.stats}
                          bins={qc.bins || []}
                        />
                      ) : (
                        <QuestionPreferenceCard
                          key={qc.id || idx}
                          title={`${idx + 1}. ${qc.question_text}`}
                          badgeText={
                            qc.question_type === 'video_gate_question'
                              ? 'Video Gate Question'
                              : qc.question_type === 'multiple_choice'
                              ? 'Multi-Select'
                              : 'Quiz Question'
                          }
                          respondentsCount={Number(qc.respondents_count || 0)}
                          audienceBase={audienceBase}
                          audienceLabel={audienceLabel}
                          options={qc.options || []}
                        />
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Tier 4: Lead Form Fields Insights */}
              <FormFieldsAnalyticsCard
                formData={analytics?.form_field_charts || null}
                audienceBase={audienceBase}
                audienceLabel={audienceLabel}
              />

              {/* Tier 5: Calculator Quote Brackets & Destination Outcomes */}
              <QuoteOutcomesSection
                quoteDistribution={analytics?.quote_distribution || null}
                destinations={analytics?.destinations || []}
                completedCount={Number(summary?.completed_count ?? 0)}
                audienceBase={audienceBase}
                audienceLabel={audienceLabel}
              />
            </>
          )}
        </>
      )}

      <UpgradeModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        featureName={upgradeFeatureMeta.title}
        description={upgradeFeatureMeta.description}
        requiredPlan="Pro"
      />
    </div>
  );
};
