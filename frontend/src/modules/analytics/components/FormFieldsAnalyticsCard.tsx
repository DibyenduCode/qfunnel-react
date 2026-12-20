import React from 'react';
import { QuestionPreferenceCard } from './QuestionPreferenceCard';

interface FormFieldItem {
  field_key: string;
  label: string;
  field_type: string;
  source: string;
  kind: 'choice' | 'text';
  filled_count: number;
  completion_rate_pct: number;
  pct_of_audience: number;
  distinct_count: number;
  options: Array<{
    label: string;
    count: number;
    pct_of_form_leads?: number;
    pct_of_field?: number;
    pct_of_audience: number;
    is_top?: boolean;
  }>;
}

interface FormFieldsAnalyticsCardProps {
  formData: {
    total_form_submissions: number;
    fields: FormFieldItem[];
  } | null;
  audienceBase: number;
  audienceLabel?: string;
}

export const FormFieldsAnalyticsCard: React.FC<FormFieldsAnalyticsCardProps> = ({
  formData,
  audienceBase,
  audienceLabel = 'leads',
}) => {
  const fields = formData?.fields || [];
  const totalFormLeads = Number(formData?.total_form_submissions ?? 0);

  if (fields.length === 0) {
    return null;
  }

  const choiceFields = fields.filter((f) => f.kind === 'choice');
  const textFields = fields.filter((f) => f.kind !== 'choice');

  const sourceLabel = (src: string) => {
    if (src === 'video_gate') return 'Video Gate Form';
    if (src === 'in_quiz_form') return 'In-Quiz Form';
    return 'Pre-Quiz Form';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
        <div>
          <h2 className="text-base font-semibold text-[#131416]">Form Field Insights</h2>
          <p className="text-xs text-[#5d5f60]">
            Option distribution and completion rates across lead capture form fields ({totalFormLeads.toLocaleString()} form submissions).
          </p>
        </div>
      </div>

      {/* Choice Form Fields rendered with exact same visual preference cards */}
      {choiceFields.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {choiceFields.map((field) => (
            <QuestionPreferenceCard
              key={field.field_key}
              title={field.label}
              badgeText={sourceLabel(field.source)}
              respondentsCount={field.filled_count}
              audienceBase={audienceBase > 0 ? audienceBase : totalFormLeads}
              audienceLabel={audienceLabel}
              secondaryPctLabel="of field"
              options={field.options}
            />
          ))}
        </div>
      )}

      {/* Text / Contact Field Completion Table */}
      {textFields.length > 0 && (
        <div className="bg-white border border-[#e8eaec] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#131416]">Contact & Input Field Completion</h3>
              <p className="text-xs text-[#5d5f60]">How consistently leads fill each form input.</p>
            </div>
            <span className="text-xs text-[#5d5f60] tabular-nums">
              Base: {totalFormLeads.toLocaleString()} submissions
            </span>
          </div>

          <div className="space-y-2">
            {textFields.map((tf) => (
              <div key={tf.field_key} className="space-y-1.5 py-1.5 border-b border-[#f0f1f2] last:border-b-0">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium text-[#131416] truncate">{tf.label}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#f4f6f8] text-[#5d5f60] border border-[#e8eaec]">
                      {sourceLabel(tf.source)}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold text-[#131416]">{tf.completion_rate_pct}%</span>
                    <span className="text-[11px] text-[#5d5f60]">({tf.filled_count.toLocaleString()} filled)</span>
                  </div>
                </div>
                <div className="h-1.5 w-full bg-[#f1f5f9] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1d5fd6] rounded-full transition-[width] duration-300"
                    style={{ width: `${Math.min(100, Math.max(tf.filled_count > 0 ? 3 : 0, tf.completion_rate_pct))}%` }}
                  />
                </div>
                {tf.options && tf.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tf.options.map((dom, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded bg-[#f8fafc] border border-[#e8eaec] text-[#5d5f60] tabular-nums"
                      >
                        {dom.label}: <strong className="text-[#131416]">{dom.pct_of_field}%</strong> ({dom.count})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
