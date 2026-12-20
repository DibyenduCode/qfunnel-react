<?php

namespace App\Services;

use App\Core\Database;

class AnalyticsService
{
    public static function getDashboardMetrics(int $tenantId): array
    {
        $totalFunnels = (int) Database::fetchColumn("SELECT COUNT(*) FROM funnels WHERE tenant_id = ? AND status != 'archived'", [$tenantId]);
        $publishedFunnels = (int) Database::fetchColumn("SELECT COUNT(*) FROM funnels WHERE tenant_id = ? AND status = 'published'", [$tenantId]);
        $draftFunnels = (int) Database::fetchColumn("SELECT COUNT(*) FROM funnels WHERE tenant_id = ? AND status = 'draft'", [$tenantId]);

        // Total views: count of quiz_viewed events OR total visitor sessions created
        $eventViews = (int) Database::fetchColumn("SELECT COUNT(*) FROM quiz_step_events WHERE tenant_id = ? AND event_type = 'quiz_viewed'", [$tenantId]);
        $sessionCount = (int) Database::fetchColumn("SELECT COUNT(*) FROM quiz_sessions WHERE tenant_id = ?", [$tenantId]);
        $totalViews = max($eventViews, $sessionCount);

        // Starts and Completions
        $totalStarts = (int) Database::fetchColumn("SELECT COUNT(*) FROM quiz_sessions WHERE tenant_id = ? AND started_at IS NOT NULL", [$tenantId]);
        if ($totalStarts === 0 && $sessionCount > 0) {
            $totalStarts = $sessionCount;
        }
        $totalCompletions = (int) Database::fetchColumn("SELECT COUNT(*) FROM quiz_sessions WHERE tenant_id = ? AND status = 'completed'", [$tenantId]);

        // Qualified leads: visitors who submitted real contact data (name, email, phone)
        $qualifiedLeads = (int) Database::fetchColumn(
            "SELECT COUNT(DISTINCT qs.id) 
             FROM quiz_sessions qs 
             WHERE qs.tenant_id = ? AND (
                 EXISTS (
                     SELECT 1 FROM form_submissions fs 
                     JOIN form_submission_values fsv ON fsv.form_submission_id = fs.id 
                     WHERE fs.session_id = qs.id AND (fsv.value_text IS NOT NULL AND fsv.value_text != '')
                 )
                 OR EXISTS (
                     SELECT 1 FROM quiz_answers qa 
                     WHERE qa.session_id = qs.id AND qa.answer_type = 'form' AND (qa.answer_value_text IS NOT NULL AND qa.answer_value_text != '')
                 )
             )",
            [$tenantId]
        );

        $rawFormSubs = (int) Database::fetchColumn("SELECT COUNT(*) FROM form_submissions WHERE tenant_id = ?", [$tenantId]);
        $totalLeads = max($qualifiedLeads, $rawFormSubs);
        $totalSubmissions = $sessionCount;

        $completionRate = $totalStarts > 0 
            ? round(($totalCompletions / $totalStarts) * 100, 1) 
            : ($totalViews > 0 ? round(($totalCompletions / $totalViews) * 100, 1) : 0.0);

        // Recent Submissions
        $nameExpr = "(SELECT fsv.value_text FROM form_submissions fs JOIN form_submission_values fsv ON fsv.form_submission_id = fs.id WHERE fs.session_id = qs.id AND (fsv.field_key_snapshot IN ('full_name', 'name', 'first_name', 'your_name', 'contact_name') OR fsv.field_type_snapshot = 'name' OR LOWER(fsv.field_label_snapshot) LIKE '%name%') ORDER BY fsv.id ASC LIMIT 1)";
        $emailExpr = "(SELECT fsv.value_text FROM form_submissions fs JOIN form_submission_values fsv ON fsv.form_submission_id = fs.id WHERE fs.session_id = qs.id AND (fsv.field_key_snapshot IN ('email', 'email_address') OR fsv.field_type_snapshot = 'email' OR LOWER(fsv.field_label_snapshot) LIKE '%email%') ORDER BY fsv.id ASC LIMIT 1)";

        $recentSubmissions = Database::query(
            "SELECT qs.id, qs.status, qs.lead_status, qs.created_at, f.name as funnel_name,
                    {$nameExpr} as lead_name,
                    {$emailExpr} as lead_email
             FROM quiz_sessions qs
             JOIN funnels f ON qs.funnel_id = f.id
             WHERE qs.tenant_id = ?
             ORDER BY qs.created_at DESC LIMIT 5",
            [$tenantId]
        );

        // Fallback for in-quiz form nodes where lead data was captured in quiz_answers
        foreach ($recentSubmissions as &$sub) {
            if (empty($sub['lead_name']) || empty($sub['lead_email'])) {
                $formAnswer = Database::fetchOne(
                    "SELECT answer_value_text FROM quiz_answers WHERE session_id = ? AND answer_type = 'form' ORDER BY id DESC LIMIT 1",
                    [$sub['id']]
                );
                if ($formAnswer && !empty($formAnswer['answer_value_text'])) {
                    $json = json_decode($formAnswer['answer_value_text'], true);
                    if (is_array($json)) {
                        if (empty($sub['lead_name'])) {
                            $sub['lead_name'] = $json['name'] ?? $json['full_name'] ?? $json['first_name'] ?? null;
                        }
                        if (empty($sub['lead_email'])) {
                            $sub['lead_email'] = $json['email'] ?? $json['email_address'] ?? null;
                        }
                    }
                }
            }
        }
        unset($sub);

        // Recent Funnels
        $recentFunnels = Database::query(
            "SELECT f.*, 
                    (SELECT COUNT(*) FROM quiz_sessions qs WHERE qs.funnel_id = f.id) as starts_count,
                    (SELECT COUNT(*) FROM quiz_sessions qs WHERE qs.funnel_id = f.id AND qs.status = 'completed') as completions_count
             FROM funnels f 
             WHERE f.tenant_id = ? 
             ORDER BY f.updated_at DESC LIMIT 5",
            [$tenantId]
        );

        // 7-Day Performance Trend (Daily Starts vs Completions)
        $trendRows = Database::query(
            "SELECT DATE(created_at) as session_date,
                    COUNT(*) as starts,
                    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completions
             FROM quiz_sessions
             WHERE tenant_id = ? AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
             GROUP BY DATE(created_at)
             ORDER BY session_date ASC",
            [$tenantId]
        );

        $trendMap = [];
        foreach ($trendRows as $row) {
            $trendMap[$row['session_date']] = [
                'starts' => (int)$row['starts'],
                'completions' => (int)$row['completions'],
            ];
        }

        $dates = [];
        $startsData = [];
        $completionsData = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = date('Y-m-d', strtotime("-{$i} days"));
            $displayDate = date('M d', strtotime($date));
            $dates[] = $displayDate;
            $startsData[] = $trendMap[$date]['starts'] ?? 0;
            $completionsData[] = $trendMap[$date]['completions'] ?? 0;
        }

        $activityTrend = [
            'labels' => $dates,
            'starts' => $startsData,
            'completions' => $completionsData,
            'total_week_starts' => array_sum($startsData),
            'total_week_completions' => array_sum($completionsData),
        ];

        // Pipeline Stage Distribution
        $stages = LeadStageService::getStagesForTenant($tenantId);
        $stageCounts = Database::query(
            "SELECT lead_status, COUNT(*) as count 
             FROM quiz_sessions 
             WHERE tenant_id = ? 
             GROUP BY lead_status",
            [$tenantId]
        );
        $countMap = [];
        foreach ($stageCounts as $sc) {
            $countMap[$sc['lead_status']] = (int)$sc['count'];
        }

        $stageLabels = [];
        $stageData = [];
        $stageColors = [];
        $stageDetails = [];
        $totalPipelineLeads = 0;

        foreach ($stages as $st) {
            $cnt = $countMap[$st['slug']] ?? 0;
            $stageLabels[] = $st['name'];
            $stageData[] = $cnt;
            $stageColors[] = $st['color'] ?? '#6366F1';
            $totalPipelineLeads += $cnt;
            $stageDetails[] = [
                'name' => $st['name'],
                'slug' => $st['slug'],
                'color' => $st['color'] ?? '#6366F1',
                'count' => $cnt,
                'emoji' => LeadStageService::getStageEmoji($st['slug'] ?? '', $st['color'] ?? ''),
            ];
        }

        $stageDistribution = [
            'labels' => $stageLabels,
            'data' => $stageData,
            'colors' => $stageColors,
            'details' => $stageDetails,
            'total' => $totalPipelineLeads,
        ];

        return [
            'total_funnels' => $totalFunnels,
            'published_funnels' => $publishedFunnels,
            'draft_funnels' => $draftFunnels,
            'total_views' => $totalViews,
            'total_starts' => $totalStarts,
            'total_completions' => $totalCompletions,
            'total_leads' => $totalLeads,
            'total_submissions' => $totalSubmissions,
            'qualified_submissions' => $qualifiedLeads,
            'completion_rate' => $completionRate,
            'recent_submissions' => $recentSubmissions,
            'recent_funnels' => $recentFunnels,
            'activity_trend' => $activityTrend,
            'stage_distribution' => $stageDistribution,
        ];
    }

    public static function getFunnelMetrics(int $tenantId, int $funnelId, array $filters = []): array
    {
        $funnel = Database::fetchOne("SELECT * FROM funnels WHERE tenant_id = ? AND id = ?", [$tenantId, $funnelId]);
        if (!$funnel) {
            return [];
        }

        $dateRange = (string)($filters['date_range'] ?? 'all');
        $audience = (string)($filters['audience'] ?? 'all');
        $leadStatus = trim((string)($filters['lead_status'] ?? ''));
        $customStart = trim((string)($filters['start_date'] ?? ''));
        $customEnd = trim((string)($filters['end_date'] ?? ''));

        if (!in_array($dateRange, ['7d', '30d', '90d', 'all', 'custom'], true)) {
            $dateRange = 'all';
        }
        if (!in_array($audience, ['all', 'qualified', 'completed'], true)) {
            $audience = 'all';
        }

        // Resolve date boundaries
        $startAt = null;
        $endAt = null;
        if ($dateRange === '7d') {
            $startAt = date('Y-m-d 00:00:00', strtotime('-6 days'));
        } elseif ($dateRange === '30d') {
            $startAt = date('Y-m-d 00:00:00', strtotime('-29 days'));
        } elseif ($dateRange === '90d') {
            $startAt = date('Y-m-d 00:00:00', strtotime('-89 days'));
        } elseif ($dateRange === 'custom') {
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $customStart)) {
                $startAt = $customStart . ' 00:00:00';
            }
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $customEnd)) {
                $endAt = $customEnd . ' 23:59:59';
            }
        }

        $dateSqlQs = '';
        $dateParamsQs = [$tenantId, $funnelId];
        if ($startAt !== null) {
            $dateSqlQs .= ' AND qs.created_at >= ?';
            $dateParamsQs[] = $startAt;
        }
        if ($endAt !== null) {
            $dateSqlQs .= ' AND qs.created_at <= ?';
            $dateParamsQs[] = $endAt;
        }

        $dateSqlEvent = '';
        $dateParamsEvent = [$tenantId, $funnelId];
        if ($startAt !== null) {
            $dateSqlEvent .= ' AND occurred_at >= ?';
            $dateParamsEvent[] = $startAt;
        }
        if ($endAt !== null) {
            $dateSqlEvent .= ' AND occurred_at <= ?';
            $dateParamsEvent[] = $endAt;
        }

        $qualifiedCond = "(
            EXISTS (
                SELECT 1 FROM form_submissions fs
                JOIN form_submission_values fsv ON fsv.form_submission_id = fs.id
                WHERE fs.session_id = qs.id AND fsv.value_text IS NOT NULL AND fsv.value_text != ''
            )
            OR EXISTS (
                SELECT 1 FROM quiz_answers qa_q
                WHERE qa_q.session_id = qs.id AND qa_q.answer_type IN ('form', 'video_gate_lead')
                  AND qa_q.answer_value_text IS NOT NULL AND qa_q.answer_value_text != ''
                  AND qa_q.superseded_at IS NULL
            )
        )";

        // Base KPI metrics for the date window
        $eventViews = (int) Database::fetchColumn(
            "SELECT COUNT(*) FROM quiz_step_events WHERE tenant_id = ? AND funnel_id = ? AND event_type = 'quiz_viewed'{$dateSqlEvent}",
            $dateParamsEvent
        );
        $totalSessions = (int) Database::fetchColumn(
            "SELECT COUNT(*) FROM quiz_sessions qs WHERE qs.tenant_id = ? AND qs.funnel_id = ?{$dateSqlQs}",
            $dateParamsQs
        );
        $views = max($eventViews, $totalSessions);

        $formStarts = (int) Database::fetchColumn(
            "SELECT COUNT(*) FROM quiz_step_events WHERE tenant_id = ? AND funnel_id = ? AND event_type = 'pre_form_submitted'{$dateSqlEvent}",
            $dateParamsEvent
        );
        $qualifiedLeads = (int) Database::fetchColumn(
            "SELECT COUNT(DISTINCT qs.id) FROM quiz_sessions qs WHERE qs.tenant_id = ? AND qs.funnel_id = ?{$dateSqlQs} AND {$qualifiedCond}",
            $dateParamsQs
        );
        $formStarts = max($formStarts, $qualifiedLeads);

        $quizStarts = (int) Database::fetchColumn(
            "SELECT COUNT(*) FROM quiz_sessions qs WHERE qs.tenant_id = ? AND qs.funnel_id = ? AND qs.started_at IS NOT NULL{$dateSqlQs}",
            $dateParamsQs
        );
        if ($quizStarts === 0 && $totalSessions > 0) {
            $quizStarts = $totalSessions;
        }
        $completions = (int) Database::fetchColumn(
            "SELECT COUNT(*) FROM quiz_sessions qs WHERE qs.tenant_id = ? AND qs.funnel_id = ? AND qs.status = 'completed'{$dateSqlQs}",
            $dateParamsQs
        );

        $completionRate = $quizStarts > 0 ? round(($completions / $quizStarts) * 100, 1) : 0.0;
        $leadCaptureRate = $views > 0 ? round(($formStarts / $views) * 100, 1) : 0.0;

        // Cohort condition for preference/form analytics
        $cohortSql = $dateSqlQs;
        $cohortParams = $dateParamsQs;
        if ($audience === 'qualified') {
            $cohortSql .= " AND {$qualifiedCond}";
        } elseif ($audience === 'completed') {
            $cohortSql .= " AND qs.status = 'completed'";
        }
        if ($leadStatus !== '') {
            $cohortSql .= " AND qs.lead_status = ?";
            $cohortParams[] = $leadStatus;
        }

        $cohortSessions = Database::query(
            "SELECT qs.id, qs.status, qs.lead_status, qs.final_destination_id
             FROM quiz_sessions qs
             WHERE qs.tenant_id = ? AND qs.funnel_id = ?{$cohortSql}",
            $cohortParams
        );
        $audienceBase = count($cohortSessions);
        $cohortIds = array_map(fn($r) => (int)$r['id'], $cohortSessions);

        // Fetch funnel questions, options, nodes, form fields
        $questions = Database::query(
            "SELECT q.id, q.node_id, q.question_text, q.question_type, fn.title as node_title, fn.config_json as node_config_json,
                    0 as answers_count
             FROM questions q
             JOIN funnel_nodes fn ON q.node_id = fn.id
             WHERE q.tenant_id = ? AND q.funnel_id = ?
             ORDER BY q.display_order ASC, q.id ASC",
            [$tenantId, $funnelId]
        );

        $allOptionRows = Database::query(
            "SELECT qo.id, qo.label, qo.value, qo.question_id, q.question_text, qo.display_order
             FROM question_options qo
             JOIN questions q ON qo.question_id = q.id
             WHERE qo.tenant_id = ? AND q.funnel_id = ?
             ORDER BY q.display_order ASC, qo.display_order ASC, qo.id ASC",
            [$tenantId, $funnelId]
        );
        $optionsById = [];
        $optionsByQuestion = [];
        foreach ($allOptionRows as $opt) {
            $opt['id'] = (int)$opt['id'];
            $opt['question_id'] = (int)$opt['question_id'];
            $optionsById[$opt['id']] = $opt;
            $optionsByQuestion[$opt['question_id']][] = $opt;
        }

        // Video gate question nodes & in-quiz form nodes metadata
        $funnelNodes = Database::query(
            "SELECT id, node_type, title, config_json
             FROM funnel_nodes
             WHERE tenant_id = ? AND funnel_id = ?
             ORDER BY id ASC",
            [$tenantId, $funnelId]
        );
        $nodesById = [];
        foreach ($funnelNodes as $fn) {
            $fn['config'] = !empty($fn['config_json']) ? (json_decode((string)$fn['config_json'], true) ?: []) : [];
            $nodesById[(int)$fn['id']] = $fn;
        }

        // Load all active answers for the cohort sessions
        $cohortAnswers = [];
        $preFormValues = [];
        $cohortResults = [];
        if (!empty($cohortIds)) {
            $placeholders = implode(',', array_fill(0, count($cohortIds), '?'));
            $cohortAnswers = Database::query(
                "SELECT qa.session_id, qa.node_id, qa.question_id, qa.question_text_snapshot, qa.answer_type,
                        qa.answer_value_text, qa.answer_value_json, qa.selected_option_ids_json
                 FROM quiz_answers qa
                 WHERE qa.session_id IN ({$placeholders}) AND qa.superseded_at IS NULL
                 ORDER BY qa.id ASC",
                $cohortIds
            );

            $preFormValues = Database::query(
                "SELECT fs.session_id, fsv.field_key_snapshot, fsv.field_label_snapshot, fsv.field_type_snapshot,
                        fsv.value_text, fsv.value_json
                 FROM form_submissions fs
                 JOIN form_submission_values fsv ON fsv.form_submission_id = fs.id
                 WHERE fs.session_id IN ({$placeholders})
                 ORDER BY fsv.id ASC",
                $cohortIds
            );

            $cohortResults = Database::query(
                "SELECT qr.session_id, qr.calculated_value, qr.formatted_quote, qr.destination_id
                 FROM quiz_results qr
                 WHERE qr.session_id IN ({$placeholders})",
                $cohortIds
            );
        }

        // Aggregate Quiz Questions & Options
        $answersByQuestion = [];
        $answersByNodeId = [];
        $inQuizFormAnswers = [];
        foreach ($cohortAnswers as $ans) {
            $aType = strtolower((string)$ans['answer_type']);
            if (in_array($aType, ['form', 'video_gate_lead'], true)) {
                $inQuizFormAnswers[] = $ans;
                continue;
            }
            $qId = !empty($ans['question_id']) ? (int)$ans['question_id'] : 0;
            $nId = (int)$ans['node_id'];
            if ($qId > 0) {
                $answersByQuestion[$qId][] = $ans;
            } else {
                $answersByNodeId[$nId][] = $ans;
            }
        }

        $questionCharts = [];
        $legacyOptionCounts = [];
        $topPreferenceCandidate = null;

        foreach ($questions as &$q) {
            $qId = (int)$q['id'];
            $nId = (int)$q['node_id'];
            $nodeCfg = !empty($q['node_config_json']) ? (json_decode((string)$q['node_config_json'], true) ?: []) : [];
            $nodeInputType = strtolower((string)($nodeCfg['input_type'] ?? $q['question_type'] ?? 'single_choice'));

            $qAnswers = $answersByQuestion[$qId] ?? [];
            $distinctSessions = [];
            foreach ($qAnswers as $qa) {
                $distinctSessions[(int)$qa['session_id']] = true;
            }
            $respondentsCount = count($distinctSessions);
            $q['answers_count'] = $respondentsCount;
            $responseRatePct = $audienceBase > 0 ? round(($respondentsCount / $audienceBase) * 100, 1) : 0.0;

            if ($nodeInputType === 'slider') {
                $values = [];
                foreach ($qAnswers as $qa) {
                    if (is_numeric($qa['answer_value_text'])) {
                        $values[] = (float)$qa['answer_value_text'];
                    }
                }
                sort($values);
                $valCount = count($values);
                $minVal = $valCount > 0 ? $values[0] : (float)($nodeCfg['slider_config']['min'] ?? 0);
                $maxVal = $valCount > 0 ? $values[$valCount - 1] : (float)($nodeCfg['slider_config']['max'] ?? 100);
                $avgVal = $valCount > 0 ? round(array_sum($values) / $valCount, 1) : 0.0;
                $medianVal = 0.0;
                if ($valCount > 0) {
                    $mid = (int)floor($valCount / 2);
                    $medianVal = ($valCount % 2 === 0) ? round(($values[$mid - 1] + $values[$mid]) / 2, 1) : round($values[$mid], 1);
                }

                $sliderMin = isset($nodeCfg['slider_config']['min']) ? (float)$nodeCfg['slider_config']['min'] : $minVal;
                $sliderMax = isset($nodeCfg['slider_config']['max']) ? (float)$nodeCfg['slider_config']['max'] : $maxVal;
                if ($valCount > 0) {
                    $sliderMin = min($sliderMin, $minVal);
                    $sliderMax = max($sliderMax, $maxVal);
                }
                $bins = self::buildEqualHistogramBins($values, $sliderMin, $sliderMax, 4, $audienceBase, $valCount);

                $questionCharts[] = [
                    'id' => $qId,
                    'node_id' => $nId,
                    'question_text' => $q['question_text'] ?: $q['node_title'],
                    'question_type' => 'slider',
                    'kind' => 'slider',
                    'respondents_count' => $respondentsCount,
                    'audience_base' => $audienceBase,
                    'response_rate_pct' => $responseRatePct,
                    'stats' => [
                        'min' => $valCount > 0 ? round($minVal, 1) : 0,
                        'max' => $valCount > 0 ? round($maxVal, 1) : 0,
                        'avg' => $avgVal,
                        'median' => $medianVal,
                        'unit' => (string)($nodeCfg['slider_config']['unit'] ?? ''),
                    ],
                    'bins' => $bins,
                ];
                continue;
            }

            // Choice / Dropdown question
            $optCounts = [];
            foreach ($optionsByQuestion[$qId] ?? [] as $configuredOpt) {
                $optCounts[$configuredOpt['label']] = [
                    'id' => (int)$configuredOpt['id'],
                    'label' => $configuredOpt['label'],
                    'count' => 0,
                ];
            }

            foreach ($qAnswers as $qa) {
                $matchedAny = false;
                $selIds = !empty($qa['selected_option_ids_json']) ? json_decode((string)$qa['selected_option_ids_json'], true) : [];
                if (is_array($selIds)) {
                    foreach ($selIds as $sid) {
                        $sidInt = (int)$sid;
                        if (isset($optionsById[$sidInt])) {
                            $lbl = $optionsById[$sidInt]['label'];
                            if (!isset($optCounts[$lbl])) {
                                $optCounts[$lbl] = ['id' => $sidInt, 'label' => $lbl, 'count' => 0];
                            }
                            $optCounts[$lbl]['count']++;
                            $legacyOptionCounts[$sidInt] = ($legacyOptionCounts[$sidInt] ?? 0) + 1;
                            $matchedAny = true;
                        }
                    }
                }
                if (!$matchedAny && !empty($qa['answer_value_text'])) {
                    $lbl = trim((string)$qa['answer_value_text']);
                    if ($lbl !== '') {
                        if (!isset($optCounts[$lbl])) {
                            $optCounts[$lbl] = ['id' => 0, 'label' => $lbl, 'count' => 0];
                        }
                        $optCounts[$lbl]['count']++;
                    }
                }
            }

            $chartOptions = array_values($optCounts);
            usort($chartOptions, fn($a, $b) => $b['count'] <=> $a['count']);
            $totalSelections = array_sum(array_column($chartOptions, 'count'));

            $topCount = !empty($chartOptions) ? $chartOptions[0]['count'] : 0;
            foreach ($chartOptions as $idx => &$cOpt) {
                $cOpt['pct_of_audience'] = $audienceBase > 0 ? round(($cOpt['count'] / $audienceBase) * 100, 1) : 0.0;
                $cOpt['pct_of_question'] = $respondentsCount > 0 ? round(($cOpt['count'] / $respondentsCount) * 100, 1) : 0.0;
                $cOpt['is_top'] = ($idx === 0 && $cOpt['count'] > 0 && $topCount > 0);
            }
            unset($cOpt);

            $topOpt = (!empty($chartOptions) && $chartOptions[0]['count'] > 0) ? $chartOptions[0] : null;
            if ($topOpt !== null) {
                if ($topPreferenceCandidate === null || $topOpt['pct_of_audience'] > $topPreferenceCandidate['pct_of_audience']) {
                    $topPreferenceCandidate = [
                        'question_text' => $q['question_text'] ?: $q['node_title'],
                        'option_label' => $topOpt['label'],
                        'count' => $topOpt['count'],
                        'pct_of_audience' => $topOpt['pct_of_audience'],
                        'pct_of_question' => $topOpt['pct_of_question'],
                    ];
                }
            }

            $questionCharts[] = [
                'id' => $qId,
                'node_id' => $nId,
                'question_text' => $q['question_text'] ?: $q['node_title'],
                'question_type' => $nodeInputType,
                'kind' => 'choice',
                'respondents_count' => $respondentsCount,
                'total_selections' => $totalSelections,
                'audience_base' => $audienceBase,
                'response_rate_pct' => $responseRatePct,
                'top_option' => $topOpt,
                'options' => $chartOptions,
            ];
        }
        unset($q);

        // Video Gate Question breakdown (stored with question_id = NULL, answer_type = 'video_gate_question')
        foreach ($nodesById as $nId => $fn) {
            if (($fn['node_type'] ?? '') !== 'video_gate') {
                continue;
            }
            $vgQ = $fn['config']['video_gate']['question'] ?? ($fn['config']['question'] ?? null);
            $vgAnswers = $answersByNodeId[$nId] ?? [];
            if (empty($vgQ) && empty($vgAnswers)) {
                continue;
            }

            $vgOptCounts = [];
            foreach ($vgQ['options'] ?? [] as $vOpt) {
                $lbl = trim((string)($vOpt['label'] ?? ''));
                if ($lbl !== '') {
                    $vgOptCounts[$lbl] = ['id' => (int)($vOpt['id'] ?? 0), 'label' => $lbl, 'count' => 0];
                }
            }
            $distinctSess = [];
            foreach ($vgAnswers as $va) {
                $distinctSess[(int)$va['session_id']] = true;
                $lbl = trim((string)($va['answer_value_text'] ?? ''));
                if ($lbl !== '') {
                    if (!isset($vgOptCounts[$lbl])) {
                        $vgOptCounts[$lbl] = ['id' => 0, 'label' => $lbl, 'count' => 0];
                    }
                    $vgOptCounts[$lbl]['count']++;
                }
            }
            $respCount = count($distinctSess);
            $vgOptions = array_values($vgOptCounts);
            usort($vgOptions, fn($a, $b) => $b['count'] <=> $a['count']);
            foreach ($vgOptions as $idx => &$vo) {
                $vo['pct_of_audience'] = $audienceBase > 0 ? round(($vo['count'] / $audienceBase) * 100, 1) : 0.0;
                $vo['pct_of_question'] = $respCount > 0 ? round(($vo['count'] / $respCount) * 100, 1) : 0.0;
                $vo['is_top'] = ($idx === 0 && $vo['count'] > 0);
            }
            unset($vo);

            $topVg = (!empty($vgOptions) && $vgOptions[0]['count'] > 0) ? $vgOptions[0] : null;
            $qText = (string)($vgQ['question_text'] ?? ($fn['title'] ?? 'Video Gate Question'));
            $questionCharts[] = [
                'id' => 'vg_' . $nId,
                'node_id' => $nId,
                'question_text' => $qText,
                'question_type' => 'video_gate_question',
                'kind' => 'choice',
                'respondents_count' => $respCount,
                'total_selections' => array_sum(array_column($vgOptions, 'count')),
                'audience_base' => $audienceBase,
                'response_rate_pct' => $audienceBase > 0 ? round(($respCount / $audienceBase) * 100, 1) : 0.0,
                'top_option' => $topVg,
                'options' => $vgOptions,
            ];
        }

        // Legacy options format kept intact for backwards compatibility
        $optionStats = [];
        foreach ($allOptionRows as $opt) {
            $optId = (int)$opt['id'];
            $optionStats[] = [
                'id' => $optId,
                'label' => $opt['label'],
                'question_id' => (int)$opt['question_id'],
                'question_text' => $opt['question_text'],
                'select_count' => $legacyOptionCounts[$optId] ?? 0,
            ];
        }
        usort($optionStats, fn($a, $b) => $b['select_count'] <=> $a['select_count']);

        // Form Fields Analytics (Pre-form + In-Quiz Form + Video Gate Lead Form)
        $formFieldCharts = self::buildFormFieldAnalytics($tenantId, $funnelId, $nodesById, $preFormValues, $inQuizFormAnswers, $audienceBase);

        // Calculator Quote Distribution
        $quoteDistribution = self::buildQuoteDistribution($cohortResults, (string)($funnel['funnel_mode'] ?? 'quiz'));

        // Destination Distribution (respecting filtered cohort)
        $destinations = Database::query(
            "SELECT d.id, d.name, d.url
             FROM destinations d
             WHERE d.tenant_id = ? AND d.funnel_id = ?
             ORDER BY d.id ASC",
            [$tenantId, $funnelId]
        );
        $destCounts = [];
        $completedInCohort = 0;
        foreach ($cohortSessions as $cs) {
            if (($cs['status'] ?? '') === 'completed') {
                $completedInCohort++;
                if (!empty($cs['final_destination_id'])) {
                    $dId = (int)$cs['final_destination_id'];
                    $destCounts[$dId] = ($destCounts[$dId] ?? 0) + 1;
                }
            }
        }
        foreach ($destinations as &$dest) {
            $cnt = $destCounts[(int)$dest['id']] ?? 0;
            $dest['reach_count'] = $cnt;
            $dest['pct_of_completed'] = $completedInCohort > 0 ? round(($cnt / $completedInCohort) * 100, 1) : 0.0;
            $dest['pct_of_audience'] = $audienceBase > 0 ? round(($cnt / $audienceBase) * 100, 1) : 0.0;
        }
        unset($dest);
        usort($destinations, fn($a, $b) => $b['reach_count'] <=> $a['reach_count']);

        // Progression Steps & Biggest Drop-Off
        $progressionSteps = [];
        $progressionSteps[] = ['label' => 'Funnel Views', 'count' => $views, 'pct_of_top' => 100.0, 'drop_pct' => 0.0];
        if ($formStarts > 0) {
            $progressionSteps[] = [
                'label' => 'Lead / Pre-Form',
                'count' => $formStarts,
                'pct_of_top' => $views > 0 ? round(($formStarts / $views) * 100, 1) : 0.0,
                'drop_pct' => $views > 0 ? round((max(0, $views - $formStarts) / $views) * 100, 1) : 0.0,
            ];
        }
        $progressionSteps[] = [
            'label' => 'Quiz Starts',
            'count' => $quizStarts,
            'pct_of_top' => $views > 0 ? round(($quizStarts / $views) * 100, 1) : 0.0,
            'drop_pct' => $views > 0 ? round((max(0, $views - $quizStarts) / $views) * 100, 1) : 0.0,
        ];
        $prevCount = $quizStarts;
        $biggestDropoff = null;
        foreach ($questions as $qIdx => $qRow) {
            $cnt = (int)$qRow['answers_count'];
            $dropFromPrev = ($prevCount > 0 && $audience === 'all')
                ? round((max(0, $prevCount - $cnt) / $prevCount) * 100, 1)
                : 0.0;
            $stepLabel = 'Q' . ($qIdx + 1) . '. ' . mb_strimwidth((string)($qRow['question_text'] ?: $qRow['node_title']), 0, 38, '…');
            $progressionSteps[] = [
                'label' => $stepLabel,
                'count' => $cnt,
                'pct_of_top' => $views > 0 ? round(($cnt / $views) * 100, 1) : 0.0,
                'drop_pct' => $dropFromPrev,
            ];
            if ($prevCount > 0 && ($biggestDropoff === null || $dropFromPrev > $biggestDropoff['drop_pct'])) {
                $biggestDropoff = [
                    'step_label' => $stepLabel,
                    'drop_pct' => $dropFromPrev,
                    'dropped_count' => max(0, $prevCount - $cnt),
                ];
            }
            if ($cnt > 0) {
                $prevCount = $cnt;
            }
        }
        $progressionSteps[] = [
            'label' => 'Completed Outcomes',
            'count' => $completions,
            'pct_of_top' => $views > 0 ? round(($completions / $views) * 100, 1) : 0.0,
            'drop_pct' => $prevCount > 0 ? round((max(0, $prevCount - $completions) / $prevCount) * 100, 1) : 0.0,
        ];

        // Activity Trend based on selected date range
        $trendDays = ($dateRange === '30d') ? 30 : (($dateRange === '90d') ? 90 : 7);
        $trendStart = $startAt ?? date('Y-m-d 00:00:00', strtotime('-' . ($trendDays - 1) . ' days'));
        $trendParams = [$tenantId, $funnelId, $trendStart];
        $trendEndSql = '';
        if ($endAt !== null) {
            $trendEndSql = ' AND created_at <= ?';
            $trendParams[] = $endAt;
        }
        $trendRows = Database::query(
            "SELECT DATE(created_at) as session_date,
                    COUNT(*) as starts,
                    SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completions
             FROM quiz_sessions
             WHERE tenant_id = ? AND funnel_id = ? AND created_at >= ?{$trendEndSql}
             GROUP BY DATE(created_at)
             ORDER BY session_date ASC",
            $trendParams
        );

        $trendMap = [];
        foreach ($trendRows as $row) {
            $trendMap[$row['session_date']] = [
                'starts' => (int)$row['starts'],
                'completions' => (int)$row['completions'],
            ];
        }

        $dates = [];
        $startsData = [];
        $completionsData = [];
        $daysToPlot = ($dateRange === 'custom' && $startAt && $endAt)
            ? max(1, min(90, (int)ceil((strtotime($endAt) - strtotime($startAt)) / 86400)))
            : $trendDays;
        $endRefTs = $endAt ? strtotime($endAt) : time();
        for ($i = $daysToPlot - 1; $i >= 0; $i--) {
            $date = date('Y-m-d', strtotime("-{$i} days", $endRefTs));
            $dates[] = date('M d', strtotime($date));
            $startsData[] = $trendMap[$date]['starts'] ?? 0;
            $completionsData[] = $trendMap[$date]['completions'] ?? 0;
        }

        $activityTrend = [
            'labels' => $dates,
            'starts' => $startsData,
            'completions' => $completionsData,
        ];

        $leadStages = LeadStageService::getStagesForTenant($tenantId);

        return [
            'funnel' => $funnel,
            'filters' => [
                'date_range' => $dateRange,
                'audience' => $audience,
                'lead_status' => $leadStatus,
                'start_date' => $customStart,
                'end_date' => $customEnd,
            ],
            'summary' => [
                'total_visitors' => $views,
                'total_sessions' => $totalSessions,
                'qualified_leads' => $qualifiedLeads,
                'completed_count' => $completions,
                'audience_base' => $audienceBase,
                'lead_capture_rate' => $leadCaptureRate,
                'completion_rate' => $completionRate,
                'top_preference' => $topPreferenceCandidate,
                'biggest_dropoff' => $biggestDropoff,
            ],
            'views' => $views,
            'form_starts' => $formStarts,
            'quiz_starts' => $quizStarts,
            'completions' => $completions,
            'completion_rate' => $completionRate,
            'lead_capture_rate' => $leadCaptureRate,
            'progression_steps' => $progressionSteps,
            'questions' => $questions,
            'options' => $optionStats,
            'question_charts' => $questionCharts,
            'form_field_charts' => $formFieldCharts,
            'quote_distribution' => $quoteDistribution,
            'destinations' => $destinations,
            'activity_trend' => $activityTrend,
            'lead_stages' => $leadStages,
        ];
    }

    private static function buildEqualHistogramBins(array $sortedValues, float $minBound, float $maxBound, int $binCount, int $audienceBase, int $respondentCount, string $prefix = '', string $suffix = ''): array
    {
        if (empty($sortedValues)) {
            return [];
        }
        if ($maxBound <= $minBound) {
            $cnt = count($sortedValues);
            $label = $prefix . number_format($minBound, 0) . $suffix;
            return [[
                'label' => $label,
                'count' => $cnt,
                'pct_of_audience' => $audienceBase > 0 ? round(($cnt / $audienceBase) * 100, 1) : 0.0,
                'pct_of_question' => $respondentCount > 0 ? round(($cnt / $respondentCount) * 100, 1) : 0.0,
                'is_top' => true,
            ]];
        }

        $width = ($maxBound - $minBound) / $binCount;
        $bins = [];
        for ($i = 0; $i < $binCount; $i++) {
            $lo = $minBound + ($i * $width);
            $hi = ($i === $binCount - 1) ? $maxBound : ($minBound + (($i + 1) * $width));
            $bins[] = [
                'lo' => $lo,
                'hi' => $hi,
                'label' => $prefix . number_format($lo, 0) . $suffix . ' – ' . $prefix . number_format($hi, 0) . $suffix,
                'count' => 0,
            ];
        }

        foreach ($sortedValues as $val) {
            $idx = (int)floor(($val - $minBound) / $width);
            if ($idx >= $binCount) {
                $idx = $binCount - 1;
            }
            if ($idx < 0) {
                $idx = 0;
            }
            $bins[$idx]['count']++;
        }

        $maxBinCount = max(array_column($bins, 'count'));
        foreach ($bins as &$b) {
            $b['pct_of_audience'] = $audienceBase > 0 ? round(($b['count'] / $audienceBase) * 100, 1) : 0.0;
            $b['pct_of_question'] = $respondentCount > 0 ? round(($b['count'] / $respondentCount) * 100, 1) : 0.0;
            $b['is_top'] = ($maxBinCount > 0 && $b['count'] === $maxBinCount);
            unset($b['lo'], $b['hi']);
        }
        unset($b);

        return $bins;
    }

    private static function buildFormFieldAnalytics(int $tenantId, int $funnelId, array $nodesById, array $preFormValues, array $inQuizFormAnswers, int $audienceBase): array
    {
        $configuredFields = Database::query(
            "SELECT ff.field_key, ff.label, ff.field_type, ff.id
             FROM form_fields ff
             WHERE ff.tenant_id = ? AND ff.funnel_id = ? AND ff.is_active = 1
             ORDER BY ff.display_order ASC",
            [$tenantId, $funnelId]
        );
        $fieldMeta = [];
        $ensureMeta = static function (string $key, string $label, string $fieldType, string $source) use (&$fieldMeta): void {
            if (!isset($fieldMeta[$key])) {
                $fieldMeta[$key] = [
                    'field_key' => $key,
                    'label' => $label,
                    'field_type' => $fieldType,
                    'source' => $source,
                    'sessions' => [],
                    'session_vals' => [],
                ];
            }
        };

        foreach ($configuredFields as $cf) {
            $ensureMeta((string)$cf['field_key'], (string)$cf['label'], (string)$cf['field_type'], 'pre_form');
        }

        foreach ($nodesById as $fn) {
            $nType = $fn['node_type'] ?? '';
            $fields = [];
            $source = 'in_quiz_form';
            if ($nType === 'form') {
                $fields = $fn['config']['form']['fields'] ?? ($fn['config']['fields'] ?? []);
            } elseif ($nType === 'video_gate') {
                $source = 'video_gate';
                $fields = $fn['config']['video_gate']['form_fields'] ?? ($fn['config']['form_fields'] ?? []);
            }
            if (!is_array($fields)) {
                continue;
            }
            foreach ($fields as $fld) {
                $k = trim((string)($fld['field_key'] ?? ($fld['key'] ?? '')));
                if ($k === '') {
                    continue;
                }
                $ensureMeta(
                    $k,
                    (string)($fld['label'] ?? ucfirst(str_replace('_', ' ', $k))),
                    (string)($fld['field_type'] ?? ($fld['type'] ?? 'text')),
                    $source
                );
            }
        }

        $formSessions = [];
        $recordFieldValue = static function (string $key, int $sid, string $rawStr) use (&$fieldMeta, &$formSessions): void {
            $str = trim($rawStr);
            if ($str === '') {
                return;
            }
            $formSessions[$sid] = true;
            $fieldMeta[$key]['sessions'][$sid] = true;
            $fieldMeta[$key]['session_vals'][$sid][$str] = true;
        };

        foreach ($preFormValues as $row) {
            $sid = (int)$row['session_id'];
            $k = (string)$row['field_key_snapshot'];
            $val = trim((string)($row['value_text'] ?? ''));
            $jsonVal = !empty($row['value_json']) ? json_decode((string)$row['value_json'], true) : null;
            $ensureMeta(
                $k,
                (string)($row['field_label_snapshot'] ?: ucfirst(str_replace('_', ' ', $k))),
                (string)($row['field_type_snapshot'] ?: 'text'),
                'pre_form'
            );
            if (is_array($jsonVal) && !empty($jsonVal)) {
                foreach ($jsonVal as $item) {
                    $recordFieldValue($k, $sid, (string)$item);
                }
            } elseif ($val !== '') {
                $recordFieldValue($k, $sid, $val);
            }
        }

        foreach ($inQuizFormAnswers as $ans) {
            $sid = (int)$ans['session_id'];
            $decoded = !empty($ans['answer_value_text']) ? json_decode((string)$ans['answer_value_text'], true) : null;
            if (!is_array($decoded)) {
                continue;
            }
            $ansSource = ($ans['answer_type'] === 'video_gate_lead') ? 'video_gate' : 'in_quiz_form';
            foreach ($decoded as $k => $rawVal) {
                $kStr = (string)$k;
                $ensureMeta($kStr, ucfirst(str_replace('_', ' ', $kStr)), 'text', $ansSource);
                if (is_array($rawVal)) {
                    foreach ($rawVal as $item) {
                        $recordFieldValue($kStr, $sid, (string)$item);
                    }
                } else {
                    $recordFieldValue($kStr, $sid, (string)$rawVal);
                }
            }
        }

        $totalFormLeads = count($formSessions);
        $fieldsOut = [];
        $choiceTypes = ['dropdown', 'single_select', 'multi_select', 'select', 'radio', 'checkbox', 'consent'];
        $contactKeys = ['name', 'full_name', 'first_name', 'last_name', 'email', 'email_address', 'phone', 'mobile', 'whatsapp', 'tel'];

        foreach ($fieldMeta as $meta) {
            $filledCount = count($meta['sessions']);
            $dedupedValues = [];
            foreach ($meta['session_vals'] as $sessVals) {
                foreach (array_keys($sessVals) as $vStr) {
                    $dedupedValues[] = (string)$vStr;
                }
            }
            $valCounts = array_count_values($dedupedValues);
            arsort($valCounts);
            $distinctCount = count($valCounts);
            $fType = strtolower((string)$meta['field_type']);
            $fKey = strtolower((string)$meta['field_key']);

            $isChoice = in_array($fType, $choiceTypes, true)
                || (!in_array($fType, ['email', 'phone', 'textarea', 'date'], true)
                    && !in_array($fKey, $contactKeys, true)
                    && $distinctCount >= 2 && $distinctCount <= 12 && count($dedupedValues) >= 2);

            $optionsOut = [];
            if ($isChoice) {
                $rank = 0;
                foreach ($valCounts as $optLabel => $cnt) {
                    $optionsOut[] = [
                        'label' => (string)$optLabel,
                        'count' => (int)$cnt,
                        'pct_of_form_leads' => $totalFormLeads > 0 ? round(($cnt / $totalFormLeads) * 100, 1) : 0.0,
                        'pct_of_field' => $filledCount > 0 ? round(($cnt / $filledCount) * 100, 1) : 0.0,
                        'pct_of_audience' => $audienceBase > 0 ? round(($cnt / $audienceBase) * 100, 1) : 0.0,
                        'is_top' => ($rank === 0 && $cnt > 0),
                    ];
                    $rank++;
                }
            } elseif ($fType === 'email' || str_contains($fKey, 'email')) {
                $domainCounts = [];
                foreach ($dedupedValues as $em) {
                    $parts = explode('@', strtolower($em));
                    if (count($parts) === 2 && $parts[1] !== '') {
                        $domainCounts[$parts[1]] = ($domainCounts[$parts[1]] ?? 0) + 1;
                    }
                }
                arsort($domainCounts);
                $rank = 0;
                foreach (array_slice($domainCounts, 0, 5, true) as $dom => $cnt) {
                    $optionsOut[] = [
                        'label' => '@' . $dom,
                        'count' => (int)$cnt,
                        'pct_of_field' => $filledCount > 0 ? round(($cnt / $filledCount) * 100, 1) : 0.0,
                        'is_top' => ($rank === 0 && $cnt > 0),
                    ];
                    $rank++;
                }
            }

            $fieldsOut[] = [
                'field_key' => $meta['field_key'],
                'label' => $meta['label'],
                'field_type' => $meta['field_type'],
                'source' => $meta['source'],
                'kind' => $isChoice ? 'choice' : 'text',
                'filled_count' => $filledCount,
                'completion_rate_pct' => $totalFormLeads > 0 ? round(($filledCount / $totalFormLeads) * 100, 1) : 0.0,
                'pct_of_audience' => $audienceBase > 0 ? round(($filledCount / $audienceBase) * 100, 1) : 0.0,
                'distinct_count' => $distinctCount,
                'options' => $optionsOut,
            ];
        }

        return [
            'total_form_submissions' => $totalFormLeads,
            'fields' => $fieldsOut,
        ];
    }

    private static function buildQuoteDistribution(array $cohortResults, string $funnelMode): array
    {
        $values = [];
        foreach ($cohortResults as $res) {
            if ($res['calculated_value'] !== null && is_numeric($res['calculated_value'])) {
                $values[] = (float)$res['calculated_value'];
            }
        }
        if (empty($values)) {
            return [
                'enabled' => ($funnelMode === 'calculator'),
                'count' => 0,
                'min' => 0,
                'max' => 0,
                'avg' => 0,
                'median' => 0,
                'total_value' => 0,
                'bins' => [],
            ];
        }

        sort($values);
        $cnt = count($values);
        $minVal = $values[0];
        $maxVal = $values[$cnt - 1];
        $totalVal = array_sum($values);
        $avgVal = round($totalVal / $cnt, 2);
        $mid = (int)floor($cnt / 2);
        $medianVal = ($cnt % 2 === 0) ? round(($values[$mid - 1] + $values[$mid]) / 2, 2) : round($values[$mid], 2);

        $bins = self::buildEqualHistogramBins($values, $minVal, $maxVal, 4, $cnt, $cnt);

        return [
            'enabled' => true,
            'count' => $cnt,
            'min' => round($minVal, 2),
            'max' => round($maxVal, 2),
            'avg' => $avgVal,
            'median' => $medianVal,
            'total_value' => round($totalVal, 2),
            'bins' => $bins,
        ];
    }

    public static function exportFunnelInsightsCsv(int $tenantId, int $funnelId, array $filters = []): string
    {
        $metrics = self::getFunnelMetrics($tenantId, $funnelId, $filters);
        if (empty($metrics)) {
            return '';
        }

        $out = fopen('php://temp', 'r+');
        $writeCsv = static function (array $row) use ($out): void {
            fputcsv($out, $row, ',', '"', '');
        };

        $writeCsv(['Funnel', $metrics['funnel']['name'] ?? 'Funnel', 'Date Range', $metrics['filters']['date_range'] ?? 'all', 'Audience', $metrics['filters']['audience'] ?? 'all']);
        $writeCsv(['Total Visitors', $metrics['summary']['total_visitors'] ?? 0, 'Qualified Leads', $metrics['summary']['qualified_leads'] ?? 0, 'Completed', $metrics['summary']['completed_count'] ?? 0]);
        $writeCsv([]);
        $writeCsv(['Section', 'Question / Field', 'Option / Value', 'Count', '% of Selected Audience', '% of Question / Field']);

        foreach ($metrics['question_charts'] ?? [] as $qc) {
            if (($qc['kind'] ?? '') === 'choice') {
                foreach ($qc['options'] ?? [] as $opt) {
                    $writeCsv(['Quiz Question', $qc['question_text'], $opt['label'], $opt['count'], $opt['pct_of_audience'] . '%', $opt['pct_of_question'] . '%']);
                }
            } else {
                foreach ($qc['bins'] ?? [] as $bin) {
                    $writeCsv(['Slider Range', $qc['question_text'], $bin['label'], $bin['count'], $bin['pct_of_audience'] . '%', $bin['pct_of_question'] . '%']);
                }
            }
        }

        foreach ($metrics['form_field_charts']['fields'] ?? [] as $ff) {
            if (($ff['kind'] ?? '') === 'choice') {
                foreach ($ff['options'] ?? [] as $opt) {
                    $writeCsv(['Form Field', $ff['label'], $opt['label'], $opt['count'], $opt['pct_of_audience'] . '%', $opt['pct_of_field'] . '%']);
                }
            } else {
                $writeCsv(['Form Field', $ff['label'], 'Filled Count', $ff['filled_count'], $ff['pct_of_audience'] . '%', $ff['completion_rate_pct'] . '%']);
            }
        }

        if (!empty($metrics['quote_distribution']['enabled'])) {
            foreach ($metrics['quote_distribution']['bins'] ?? [] as $qBin) {
                $writeCsv(['Calculator Quote', 'Quote Bracket', $qBin['label'], $qBin['count'], $qBin['pct_of_audience'] . '%', $qBin['pct_of_question'] . '%']);
            }
        }

        foreach ($metrics['destinations'] ?? [] as $dest) {
            $writeCsv(['Outcome', $dest['name'], 'Reached', $dest['reach_count'], $dest['pct_of_audience'] . '%', $dest['pct_of_completed'] . '%']);
        }

        rewind($out);
        $csv = stream_get_contents($out);
        fclose($out);
        return (string)$csv;
    }
}
