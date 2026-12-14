<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Logger;
use RuntimeException;

class SubscriptionService
{
    /**
     * Normalize an incoming offer expiry timestamp or duration into UTC 'Y-m-d H:i:s'.
     */
    public static function normalizeOfferExpiresAt(?string $raw = null, ?int $durationMinutes = null): ?string
    {
        if ($durationMinutes !== null && $durationMinutes > 0) {
            return gmdate('Y-m-d H:i:s', time() + ($durationMinutes * 60));
        }
        $trimmed = trim((string)($raw ?? ''));
        if ($trimmed === '') {
            return null;
        }
        $ts = strtotime($trimmed);
        if ($ts === false) {
            return null;
        }
        return gmdate('Y-m-d H:i:s', $ts);
    }

    /**
     * Enrich a plan row with UTC-safe offer countdown status and effective price.
     */
    public static function enrichPlanOfferFields(array $plan): array
    {
        $basePrice = round((float)($plan['price'] ?? 0), 2);
        $rawOfferPrice = $plan['offer_price'] ?? null;
        $offerPrice = ($rawOfferPrice !== null && $rawOfferPrice !== '') ? round((float)$rawOfferPrice, 2) : null;

        $expiresRaw = trim((string)($plan['offer_expires_at'] ?? ''));
        $expiresTs = false;
        if ($expiresRaw !== '') {
            $expiresTs = strtotime($expiresRaw . ' UTC');
        }

        $isActive = ($expiresTs !== false && $expiresTs > time());
        $hasDiscount = ($isActive && $offerPrice !== null && $offerPrice > 0 && $offerPrice < $basePrice);
        $effectivePrice = ($isActive && $offerPrice !== null && $offerPrice > 0) ? $offerPrice : $basePrice;

        $plan['offer_price'] = $offerPrice;
        $plan['offer_expires_at_iso'] = ($expiresTs !== false) ? gmdate('Y-m-d\TH:i:s\Z', $expiresTs) : null;
        $plan['offer_is_active'] = $isActive;
        $plan['offer_has_discount'] = $hasDiscount;
        $plan['effective_price'] = $effectivePrice;
        $plan['offer_remaining_seconds'] = $isActive ? max(0, (int)($expiresTs - time())) : 0;

        return $plan;
    }

    public static function enrichPlansOfferFields(array $plans): array
    {
        return array_map(static fn(array $plan) => self::enrichPlanOfferFields($plan), $plans);
    }

    public static function getEffectivePlanPrice(array $plan): float
    {
        $enriched = self::enrichPlanOfferFields($plan);
        return (float)$enriched['effective_price'];
    }

    /**
     * Get the single global default lifetime-free plan assigned to new signups.
     */
    public static function getDefaultFreePlan(): ?array
    {
        $plan = Database::fetchOne(
            "SELECT * FROM plans WHERE is_default_free = 1 AND is_active = 1 LIMIT 1"
        );
        if (!$plan) {
            $plan = Database::fetchOne(
                "SELECT * FROM plans WHERE slug = 'free' AND is_active = 1 LIMIT 1"
            );
        }
        if (!$plan) {
            $plan = Database::fetchOne(
                "SELECT * FROM plans WHERE is_active = 1 ORDER BY price ASC, id ASC LIMIT 1"
            );
        }
        return $plan ?: null;
    }

    /**
     * Enforce that strictly ONE plan globally is marked as the default lifetime-free plan.
     */
    public static function setDefaultFreePlan(int $planId): void
    {
        Database::execute("UPDATE plans SET is_default_free = 0 WHERE id != ?", [$planId]);
        Database::execute("UPDATE plans SET is_default_free = 1 WHERE id = ?", [$planId]);
    }

    /**
     * Get the latest subscription record for a tenant.
     */
    public static function getActiveSubscription(int $tenantId): ?array
    {
        return Database::fetchOne(
            "SELECT ts.*, p.name as plan_name, p.slug as plan_slug, p.price as plan_price, p.limits_json, p.features_json
             FROM tenant_subscriptions ts
             JOIN plans p ON ts.plan_id = p.id
             WHERE ts.tenant_id = ?
             ORDER BY ts.id DESC LIMIT 1",
            [$tenantId]
        );
    }

    /**
     * Assign or upgrade subscription plan for a tenant workspace.
     */
    public static function assignPlan(int $tenantId, int $planId, int $durationDays = 30, int $adminUserId = 1, string $notes = ''): bool
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        $plan = Database::fetchOne("SELECT * FROM plans WHERE id = ?", [$planId]);

        if (!$tenant || !$plan) {
            return false;
        }

        // Deactivate previous active / trial subscriptions
        Database::execute(
            "UPDATE tenant_subscriptions SET status = 'cancelled' WHERE tenant_id = ? AND status IN ('active', 'trial')",
            [$tenantId]
        );

        $amount = self::getEffectivePlanPrice($plan);
        $currency = $plan['currency'] ?? 'INR';
        $interval = (string)($plan['billing_interval'] ?? ($plan['billing_cycle'] ?? 'monthly'));

        $periodStart = date('Y-m-d H:i:s');
        if ($interval === 'yearly') {
            $periodEnd = date('Y-m-d H:i:s', strtotime('+1 year'));
        } elseif ($interval === 'semi_annual') {
            $periodEnd = date('Y-m-d H:i:s', strtotime('+6 months'));
        } elseif ($interval === 'quarterly') {
            $periodEnd = date('Y-m-d H:i:s', strtotime('+3 months'));
        } elseif ($interval === 'lifetime') {
            $periodEnd = date('Y-m-d H:i:s', strtotime('+50 years'));
        } else {
            $periodEnd = date('Y-m-d H:i:s', strtotime("+{$durationDays} days"));
        }

        Database::execute(
            "INSERT INTO tenant_subscriptions 
             (tenant_id, plan_id, status, billing_interval, starts_at, current_period_start, ends_at, current_period_end, next_billing_date, amount, currency, provider, provider_subscription_id) 
             VALUES (?, ?, 'active', ?, NOW(), NOW(), ?, ?, ?, ?, ?, 'self_service', ?)",
            [$tenantId, $planId, $interval, $periodEnd, $periodEnd, $periodEnd, $amount, $currency, 'sub_upgrade_' . time()]
        );

        Logger::info("Plan #{$planId} assigned to Tenant #{$tenantId} by User #{$adminUserId}. Notes: {$notes}");
        return true;
    }

    /**
     * Get comprehensive billing summary for a tenant.
     */
    public static function getBillingSummary(int $tenantId): array
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        if (!$tenant) {
            throw new RuntimeException("Tenant not found.");
        }

        $sub = self::getActiveSubscription($tenantId);
        $invoices = self::getInvoices($tenantId);

        $now = time();
        $endsAtTs = !empty($sub['current_period_end']) ? strtotime($sub['current_period_end']) : (!empty($sub['ends_at']) ? strtotime($sub['ends_at']) : null);
        $daysRemaining = $endsAtTs ? (int)ceil(($endsAtTs - $now) / 86400) : 0;
        
        $graceDays = (int)($sub['grace_period_days'] ?? 7);
        $graceDeadlineTs = $endsAtTs ? ($endsAtTs + ($graceDays * 86400)) : null;
        $isGraceActive = ($endsAtTs && $now > $endsAtTs && $graceDeadlineTs && $now <= $graceDeadlineTs);

        return [
            'tenant' => $tenant,
            'subscription' => $sub,
            'days_remaining' => $daysRemaining,
            'is_expired' => $endsAtTs && $now > $endsAtTs,
            'is_grace_active' => $isGraceActive,
            'grace_deadline' => $graceDeadlineTs ? date('Y-m-d H:i:s', $graceDeadlineTs) : null,
            'invoices' => $invoices,
        ];
    }

    /**
     * Super Admin power: Modify billing cycle, plan tier, dates, and auto-renew.
     */
    public static function modifyBillingCycle(int $tenantId, array $data, int $adminUserId): bool
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        if (!$tenant) {
            throw new RuntimeException("Tenant not found.");
        }

        $sub = self::getActiveSubscription($tenantId);
        $planId = !empty($data['plan_id']) ? (int)$data['plan_id'] : (int)($sub['plan_id'] ?? 1);
        $plan = Database::fetchOne("SELECT * FROM plans WHERE id = ?", [$planId]);
        if (!$plan) {
            throw new RuntimeException("Selected plan does not exist.");
        }

        $interval = (string)($data['billing_interval'] ?? ($sub['billing_interval'] ?? 'monthly'));
        $currentPeriodStart = !empty($data['current_period_start']) ? date('Y-m-d H:i:s', strtotime($data['current_period_start'])) : date('Y-m-d H:i:s');
        
        // Calculate or read current_period_end
        if (!empty($data['current_period_end'])) {
            $currentPeriodEnd = date('Y-m-d H:i:s', strtotime($data['current_period_end']));
        } elseif ($interval === 'yearly') {
            $currentPeriodEnd = date('Y-m-d H:i:s', strtotime('+1 year', strtotime($currentPeriodStart)));
        } elseif ($interval === 'semi_annual') {
            $currentPeriodEnd = date('Y-m-d H:i:s', strtotime('+6 months', strtotime($currentPeriodStart)));
        } elseif ($interval === 'quarterly') {
            $currentPeriodEnd = date('Y-m-d H:i:s', strtotime('+3 months', strtotime($currentPeriodStart)));
        } elseif ($interval === 'lifetime') {
            $currentPeriodEnd = date('Y-m-d H:i:s', strtotime('+50 years', strtotime($currentPeriodStart)));
        } else {
            $currentPeriodEnd = date('Y-m-d H:i:s', strtotime('+1 month', strtotime($currentPeriodStart)));
        }

        $nextBillingDate = $currentPeriodEnd;
        $status = (string)($data['status'] ?? 'active');
        $autoRenew = isset($data['auto_renew']) ? (int)(bool)$data['auto_renew'] : 1;
        $amount = isset($data['amount']) ? (float)$data['amount'] : (float)$plan['price'];
        $currency = (string)($data['currency'] ?? 'INR');

        if ($sub) {
            Database::execute(
                "UPDATE tenant_subscriptions 
                 SET plan_id = ?, status = ?, billing_interval = ?, current_period_start = ?, current_period_end = ?, 
                     ends_at = ?, next_billing_date = ?, auto_renew = ?, amount = ?, currency = ?
                 WHERE id = ?",
                [
                    $planId, $status, $interval, $currentPeriodStart, $currentPeriodEnd,
                    $currentPeriodEnd, $nextBillingDate, $autoRenew, $amount, $currency,
                    $sub['id']
                ]
            );
        } else {
            Database::execute(
                "INSERT INTO tenant_subscriptions 
                 (tenant_id, plan_id, status, billing_interval, starts_at, ends_at, current_period_start, current_period_end, next_billing_date, auto_renew, amount, currency, provider)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual_superadmin')",
                [
                    $tenantId, $planId, $status, $interval, $currentPeriodStart, $currentPeriodEnd,
                    $currentPeriodStart, $currentPeriodEnd, $nextBillingDate, $autoRenew, $amount, $currency
                ]
            );
        }

        AuditLogService::log($tenantId, $adminUserId, 'modify_billing_cycle', 'tenant_subscription', $tenantId, [
            'plan_id' => $planId,
            'plan_name' => $plan['name'],
            'interval' => $interval,
            'period_end' => $currentPeriodEnd,
            'status' => $status
        ]);

        return true;
    }

    /**
     * Record a manual payment (Cash, Bank Transfer, Cheque, UPI, Manual Stripe).
     * Automatically generates a tenant invoice and advances the billing cycle.
     */
    public static function recordManualPayment(int $tenantId, array $data, int $adminUserId): array
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        if (!$tenant) {
            throw new RuntimeException("Workspace not found.");
        }

        $sub = self::getActiveSubscription($tenantId);
        $planId = !empty($data['plan_id']) ? (int)$data['plan_id'] : ($sub ? (int)$sub['plan_id'] : 1);
        $plan = Database::fetchOne("SELECT * FROM plans WHERE id = ?", [$planId]);

        $amount = (float)($data['amount'] ?? ($plan['price'] ?? 0.00));
        $currency = (string)($data['currency'] ?? 'INR');
        $promoCode = !empty($data['promo_code']) ? trim((string)$data['promo_code']) : null;
        $discountAmount = round((float)($data['discount_amount'] ?? 0.00), 2);
        $interval = (string)($data['billing_interval'] ?? ($sub['billing_interval'] ?? 'monthly'));
        $paymentMethod = (string)($data['payment_method'] ?? 'bank_transfer');
        $txnRef = trim((string)($data['transaction_reference'] ?? ''));
        $notes = trim((string)($data['notes'] ?? ''));

        // Generate unique invoice number: INV-YEAR-TENANTID-RAND
        $invoiceNumber = 'INV-' . date('Y') . '-' . str_pad((string)$tenantId, 4, '0', STR_PAD_LEFT) . '-' . strtoupper(bin2hex(random_bytes(2)));

        $periodStart = date('Y-m-d');
        if ($interval === 'lifetime') {
            $periodEnd = '2099-12-31';
        } elseif ($interval === 'yearly') {
            $periodEnd = date('Y-m-d', strtotime('+1 year'));
        } elseif ($interval === 'semi_annual') {
            $periodEnd = date('Y-m-d', strtotime('+6 months'));
        } elseif ($interval === 'quarterly') {
            $periodEnd = date('Y-m-d', strtotime('+3 months'));
        } else {
            $periodEnd = date('Y-m-d', strtotime('+1 month'));
        }

        // Insert Invoice
        Database::execute(
            "INSERT INTO tenant_invoices 
             (tenant_id, subscription_id, invoice_number, amount, currency, promo_code, discount_amount, status, billing_interval, period_start, period_end, payment_method, transaction_reference, notes, paid_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, NOW())",
            [
                $tenantId,
                $sub['id'] ?? null,
                $invoiceNumber,
                $amount,
                $currency,
                $promoCode,
                $discountAmount,
                $interval,
                $periodStart,
                $periodEnd,
                $paymentMethod,
                $txnRef,
                $notes
            ]
        );
        $invoiceId = (int)Database::lastInsertId();

        // Update/advance subscription
        $currentPeriodEnd = $periodEnd . ' 23:59:59';
        if ($sub) {
            Database::execute(
                "UPDATE tenant_subscriptions 
                 SET plan_id = ?, status = 'active', billing_interval = ?, current_period_start = NOW(), 
                     current_period_end = ?, ends_at = ?, next_billing_date = ?, amount = ?, currency = ?, provider = ?
                 WHERE id = ?",
                [$planId, $interval, $currentPeriodEnd, $currentPeriodEnd, $currentPeriodEnd, $amount, $currency, $paymentMethod, $sub['id']]
            );
        } else {
            Database::execute(
                "INSERT INTO tenant_subscriptions 
                 (tenant_id, plan_id, status, billing_interval, starts_at, ends_at, current_period_start, current_period_end, next_billing_date, amount, currency, provider)
                 VALUES (?, ?, 'active', ?, NOW(), ?, NOW(), ?, ?, ?, ?, ?)",
                [$tenantId, $planId, $interval, $currentPeriodEnd, $currentPeriodEnd, $currentPeriodEnd, $amount, $currency, $paymentMethod]
            );
        }

        // If the tenant was suspended, auto unsuspend it!
        if ($tenant['status'] === 'suspended') {
            self::unsuspendWorkspace($tenantId, $currentPeriodEnd, $adminUserId);
        }

        AuditLogService::log($tenantId, $adminUserId, 'record_manual_payment', 'tenant_invoices', $invoiceId, [
            'invoice_number' => $invoiceNumber,
            'amount' => $amount,
            'currency' => $currency,
            'payment_method' => $paymentMethod,
            'period_end' => $periodEnd
        ]);

        // Dispatch Invoice Receipt Email via Global SMTP
        try {
            $owner = Database::fetchOne(
                "SELECT u.name, u.email 
                 FROM tenant_memberships tm 
                 JOIN users u ON tm.user_id = u.id 
                 WHERE tm.tenant_id = ? AND tm.role = 'owner' 
                 LIMIT 1",
                [$tenantId]
            );
            if ($owner && !empty($owner['email'])) {
                MailService::sendTemplate('invoice_receipt', $owner['email'], $owner['name'], [
                    'tenant_name' => $tenant['name'],
                    'invoice_number' => $invoiceNumber,
                    'plan_name' => $plan['name'] ?? 'Custom Plan',
                    'amount' => number_format((float)$amount, 2),
                    'currency_symbol' => PlatformSettingService::getCurrencySymbol(),
                    'payment_method' => str_replace('_', ' ', $paymentMethod),
                    'billing_interval' => $interval,
                    'paid_at' => date('Y-m-d H:i:s'),
                ]);
            }
        } catch (\Throwable $e) {
            Logger::error("Failed to send invoice receipt email: " . $e->getMessage());
        }

        // Record Affiliate Referral / Special Coupon Commission (non-blocking)
        try {
            $promoCodeId = !empty($data['promo_code_id']) ? (int)$data['promo_code_id'] : null;
            if (!$promoCodeId && $promoCode) {
                $pcRow = Database::fetchOne("SELECT id FROM promo_codes WHERE code = ? LIMIT 1", [PromoCodeService::normalizeCode($promoCode)]);
                $promoCodeId = $pcRow ? (int)$pcRow['id'] : null;
            }
            AffiliateService::recordCommissionForPayment([
                'tenant_id' => $tenantId,
                'user_id' => !empty($data['user_id']) ? (int)$data['user_id'] : null,
                'plan_id' => $planId,
                'promo_code_id' => $promoCodeId,
                'invoice_id' => $invoiceId,
                'upgrade_request_id' => !empty($data['upgrade_request_id']) ? (int)$data['upgrade_request_id'] : null,
                'payment_method' => $paymentMethod,
                'gross_amount' => $amount,
                'currency' => $currency,
            ]);
        } catch (\Throwable $e) {
            Logger::error("Affiliate commission recording failed (manual): " . $e->getMessage());
        }

        return [
            'invoice_id' => $invoiceId,
            'invoice_number' => $invoiceNumber,
            'amount' => $amount,
            'currency' => $currency,
            'period_end' => $periodEnd,
        ];
    }

    /**
     * Suspend workspace. All customer data (funnels, responses, forms) is 100% PRESERVED.
     */
    public static function suspendWorkspace(int $tenantId, string $reason, string $notes, int $adminUserId): bool
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        if (!$tenant) {
            throw new RuntimeException("Workspace not found.");
        }

        Database::execute(
            "UPDATE tenants 
             SET status = 'suspended', suspension_reason = ?, suspension_notes = ?, suspended_at = NOW() 
             WHERE id = ?",
            [$reason, $notes, $tenantId]
        );

        Database::execute(
            "UPDATE tenant_subscriptions SET status = 'past_due' WHERE tenant_id = ? AND status = 'active'",
            [$tenantId]
        );

        AuditLogService::log($tenantId, $adminUserId, 'suspend_workspace', 'tenant', $tenantId, [
            'reason' => $reason,
            'notes' => $notes,
            'data_preserved' => true
        ]);

        Logger::info("Tenant suspended: #{$tenantId} - {$tenant['name']}. Reason: {$reason}");

        // Dispatch account_suspended email to workspace owner
        try {
            $owner = Database::fetchOne(
                "SELECT u.name, u.email 
                 FROM tenant_memberships tm 
                 JOIN users u ON tm.user_id = u.id 
                 WHERE tm.tenant_id = ? AND tm.role = 'owner' 
                 LIMIT 1",
                [$tenantId]
            );
            if ($owner && !empty($owner['email'])) {
                MailService::sendTemplate('account_suspended', $owner['email'], $owner['name'], [
                    'tenant_name' => $tenant['name'],
                    'suspension_reason' => $reason,
                ]);
            }
        } catch (\Throwable $e) {
            Logger::error("Failed to send suspension email: " . $e->getMessage());
        }

        return true;
    }

    /**
     * Unsuspend workspace. Restores active status and unfreezes access immediately.
     */
    public static function unsuspendWorkspace(int $tenantId, ?string $extendUntil, int $adminUserId): bool
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        if (!$tenant) {
            throw new RuntimeException("Workspace not found.");
        }

        Database::execute(
            "UPDATE tenants 
             SET status = 'active', suspension_reason = NULL, is_termination_due = 0 
             WHERE id = ?",
            [$tenantId]
        );

        // If date extension provided (e.g. +30 days), apply it so tenant doesn't immediately expire
        if (!empty($extendUntil)) {
            $formattedEnd = date('Y-m-d H:i:s', strtotime($extendUntil));
            Database::execute(
                "UPDATE tenant_subscriptions 
                 SET status = 'active', current_period_end = ?, ends_at = ?, next_billing_date = ? 
                 WHERE tenant_id = ?",
                [$formattedEnd, $formattedEnd, $formattedEnd, $tenantId]
            );
        } else {
            Database::execute(
                "UPDATE tenant_subscriptions SET status = 'active' WHERE tenant_id = ?",
                [$tenantId]
            );
        }

        AuditLogService::log($tenantId, $adminUserId, 'unsuspend_workspace', 'tenant', $tenantId, [
            'extended_until' => $extendUntil
        ]);

        Logger::info("Tenant unsuspended: #{$tenantId} - {$tenant['name']}");
        return true;
    }

    /**
     * Flag workspace as Termination Due (places it into the Super Admin Manual Review Queue).
     */
    public static function markTerminationDue(int $tenantId, string $reason, int $adminUserId): bool
    {
        Database::execute(
            "UPDATE tenants 
             SET is_termination_due = 1, termination_due_at = NOW(), termination_reason = ? 
             WHERE id = ?",
            [$reason, $tenantId]
        );

        AuditLogService::log($tenantId, $adminUserId, 'mark_termination_due', 'tenant', $tenantId, [
            'reason' => $reason
        ]);

        return true;
    }

    /**
     * Dismiss from Termination Due list (Super Admin decides to hold or give extra time).
     */
    public static function dismissTerminationDue(int $tenantId, int $adminUserId): bool
    {
        Database::execute(
            "UPDATE tenants 
             SET is_termination_due = 0, termination_due_at = NULL 
             WHERE id = ?",
            [$tenantId]
        );

        AuditLogService::log($tenantId, $adminUserId, 'dismiss_termination_due', 'tenant', $tenantId, []);
        return true;
    }

    /**
     * Super Admin manual termination ONLY. Never runs automatically.
     * All customer data is archived and preserved for historical compliance.
     */
    public static function terminateWorkspace(int $tenantId, string $reason, int $adminUserId): bool
    {
        $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
        if (!$tenant) {
            throw new RuntimeException("Workspace not found.");
        }

        Database::execute(
            "UPDATE tenants 
             SET status = 'terminated', is_termination_due = 0, terminated_at = NOW(), 
                 terminated_by = ?, termination_reason = ? 
             WHERE id = ?",
            [$adminUserId, $reason, $tenantId]
        );

        Database::execute(
            "UPDATE tenant_subscriptions SET status = 'cancelled' WHERE tenant_id = ?",
            [$tenantId]
        );

        AuditLogService::log($tenantId, $adminUserId, 'terminate_workspace', 'tenant', $tenantId, [
            'tenant_name' => $tenant['name'],
            'reason' => $reason,
            'data_archived' => true
        ]);

        Logger::warning("Tenant manually terminated by Admin #{$adminUserId}: #{$tenantId} - {$tenant['name']}");
        return true;
    }

    /**
     * Get all workspaces due for manual termination review by Super Admin.
     */
    public static function getTerminationDueWorkspaces(): array
    {
        // Workspaces flagged explicitly OR suspended for 30+ days without resolution
        return Database::query(
            "SELECT t.*,
                    DATEDIFF(NOW(), t.suspended_at) as days_suspended,
                    (SELECT COUNT(*) FROM funnels f WHERE f.tenant_id = t.id AND f.status != 'archived') as funnels_count,
                    (SELECT COUNT(*) FROM quiz_sessions qs WHERE qs.tenant_id = t.id) as sessions_count,
                    (SELECT u.name FROM tenant_memberships tm JOIN users u ON tm.user_id = u.id WHERE tm.tenant_id = t.id AND tm.role = 'owner' LIMIT 1) as owner_name,
                    (SELECT u.email FROM tenant_memberships tm JOIN users u ON tm.user_id = u.id WHERE tm.tenant_id = t.id AND tm.role = 'owner' LIMIT 1) as owner_email,
                    p.name as plan_name,
                    ts.ends_at as subscription_ends_at
             FROM tenants t
             LEFT JOIN tenant_subscriptions ts ON ts.tenant_id = t.id
             LEFT JOIN plans p ON ts.plan_id = p.id
             WHERE t.status = 'suspended' 
                AND (t.is_termination_due = 1 OR (t.suspended_at IS NOT NULL AND t.suspended_at <= DATE_SUB(NOW(), INTERVAL 30 DAY)))
             ORDER BY t.suspended_at ASC"
        );
    }

    /**
     * Get invoices for a tenant.
     */
    public static function getInvoices(int $tenantId): array
    {
        return Database::query(
            "SELECT * FROM tenant_invoices WHERE tenant_id = ? ORDER BY id DESC",
            [$tenantId]
        );
    }

    /**
     * Get all platform invoices across all tenants.
     */
    public static function getAllInvoices(int $limit = 100): array
    {
        return Database::query(
            "SELECT ti.*, t.name as tenant_name, t.slug as tenant_slug 
             FROM tenant_invoices ti
             JOIN tenants t ON ti.tenant_id = t.id
             ORDER BY ti.id DESC LIMIT ?",
            [$limit]
        );
    }

    /**
     * Cron/CLI background evaluator.
     * Evaluates subscriptions past their due date:
     * - Grace period check: sets status='past_due'
     * - Past grace period: sets status='suspended' (Zero data loss, public quizzes paused)
     * - Suspended > 30 days: sets is_termination_due = 1 for Super Admin manual review
     * - STRICT RULE: Never automatically terminates!
     */
    public static function runBillingCycleEvaluation(): array
    {
        $now = date('Y-m-d H:i:s');
        $suspendedCount = 0;
        $flaggedDueCount = 0;

        // 0. Downgrade any expired legacy trial subscriptions cleanly to the Default Lifetime-Free Plan
        $defaultFreePlan = self::getDefaultFreePlan();
        if ($defaultFreePlan) {
            $expiredTrials = Database::query(
                "SELECT ts.id, ts.tenant_id
                 FROM tenant_subscriptions ts
                 JOIN tenants t ON ts.tenant_id = t.id
                 WHERE t.status = 'active'
                   AND ts.status = 'trial'
                   AND ts.ends_at IS NOT NULL
                   AND ts.ends_at <= NOW()"
            );
            foreach ($expiredTrials as $tr) {
                $tId = (int)$tr['tenant_id'];
                Database::execute(
                    "UPDATE tenant_subscriptions SET status = 'cancelled' WHERE tenant_id = ? AND status = 'trial'",
                    [$tId]
                );
                Database::execute(
                    "INSERT INTO tenant_subscriptions
                     (tenant_id, plan_id, status, billing_interval, starts_at, current_period_start, ends_at, current_period_end, amount, currency, provider, provider_subscription_id)
                     VALUES (?, ?, 'active', 'lifetime', NOW(), NOW(), '2099-12-31 23:59:59', '2099-12-31 23:59:59', 0.00, 'INR', 'default_free', ?)",
                    [$tId, $defaultFreePlan['id'], 'trial_to_free_' . $tId]
                );
                Logger::info("Expired trial for Tenant #{$tId} auto-transitioned to default free plan #{$defaultFreePlan['id']}");
            }
        }

        // 1. Find active subscriptions that have passed their current_period_end + grace_period_days
        $expiredSubs = Database::query(
            "SELECT ts.*, t.name as tenant_name 
             FROM tenant_subscriptions ts
             JOIN tenants t ON ts.tenant_id = t.id
             WHERE t.status = 'active' 
               AND (ts.billing_interval != 'lifetime' OR ts.billing_interval IS NULL)
               AND ts.current_period_end IS NOT NULL 
               AND NOW() > DATE_ADD(ts.current_period_end, INTERVAL ts.grace_period_days DAY)"
        );

        foreach ($expiredSubs as $sub) {
            $tenantId = (int)$sub['tenant_id'];
            self::suspendWorkspace($tenantId, 'Overdue subscription payment past grace period', 'System automated billing cycle check', 0);
            $suspendedCount++;
        }

        // 2. Find workspaces suspended for > 30 days and flag them as Termination Due for Super Admin review
        $agedSuspended = Database::query(
            "SELECT id FROM tenants 
             WHERE status = 'suspended' 
               AND is_termination_due = 0 
               AND suspended_at IS NOT NULL 
               AND suspended_at <= DATE_SUB(NOW(), INTERVAL 30 DAY)"
        );

        foreach ($agedSuspended as $t) {
            self::markTerminationDue((int)$t['id'], 'Workspace suspended for more than 30 days without payment or resolution', 0);
            $flaggedDueCount++;
        }

        // 3. Find active subscriptions due for renewal within the next 3 days
        $upcomingRenewals = Database::query(
            "SELECT ts.*, t.name as tenant_name, p.name as plan_name, p.price as plan_price,
                    u.name as owner_name, u.email as owner_email
             FROM tenant_subscriptions ts
             JOIN tenants t ON ts.tenant_id = t.id
             LEFT JOIN plans p ON ts.plan_id = p.id
             JOIN tenant_memberships tm ON tm.tenant_id = t.id AND tm.role = 'owner'
             JOIN users u ON tm.user_id = u.id
             WHERE t.status = 'active'
               AND (ts.billing_interval != 'lifetime' OR ts.billing_interval IS NULL)
               AND ts.current_period_end IS NOT NULL
               AND ts.current_period_end BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 3 DAY)"
        );

        $reminderCount = 0;
        foreach ($upcomingRenewals as $ren) {
            if (!empty($ren['owner_email'])) {
                // Ensure we don't spam multiple reminder emails within 24 hours
                $alreadySentToday = Database::fetchOne(
                    "SELECT id FROM email_logs 
                     WHERE recipient_email = ? 
                       AND template_key = 'renewal_reminder' 
                       AND sent_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) 
                     LIMIT 1",
                    [$ren['owner_email']]
                );
                if ($alreadySentToday) {
                    continue;
                }

                try {
                    MailService::sendTemplate('renewal_reminder', $ren['owner_email'], $ren['owner_name'], [
                        'tenant_name' => $ren['tenant_name'],
                        'plan_name' => $ren['plan_name'] ?? 'Subscription Plan',
                        'amount' => number_format((float)($ren['plan_price'] ?? 0), 2),
                        'currency_symbol' => PlatformSettingService::getCurrencySymbol(),
                        'due_date' => date('Y-m-d', strtotime($ren['current_period_end'])),
                        'billing_interval' => $ren['billing_interval'] ?? 'monthly',
                    ]);
                    $reminderCount++;
                } catch (\Throwable $e) {
                    Logger::error("Failed to send renewal reminder to {$ren['owner_email']}: " . $e->getMessage());
                }
            }
        }

        $summary = [
            'suspended_count' => $suspendedCount,
            'flagged_due_count' => $flaggedDueCount,
            'renewal_reminders_sent' => $reminderCount,
            'evaluated_at' => $now,
        ];

        // Persist execution timestamp and statistics to platform settings
        PlatformSettingService::set('last_billing_evaluation_at', $now);
        PlatformSettingService::set('last_billing_evaluation_result', $summary);

        return $summary;
    }

    /**
     * Automatic fallback runner:
     * If more than 24 hours have elapsed since the last evaluation (e.g. if the server cron job
     * was delayed or not yet configured), this runs silently in the background on regular admin requests.
     */
    public static function checkAndRunDailyEvaluationFallback(): ?array
    {
        try {
            $lastRun = PlatformSettingService::get('last_billing_evaluation_at');
            if (!$lastRun || strtotime((string)$lastRun) <= strtotime('-24 hours')) {
                return self::runBillingCycleEvaluation();
            }
        } catch (\Throwable $e) {
            Logger::error("Fallback billing evaluation error: " . $e->getMessage());
        }
        return null;
    }

    /**
     * Validate whether a tenant can upgrade to a target plan (upgrade-only policy).
     */
    public static function validateUpgradeTarget(int $tenantId, int $planId): array
    {
        $sub = self::getActiveSubscription($tenantId);
        $currentPlanId = $sub['plan_id'] ?? 0;
        $targetPlan = Database::fetchOne(
            "SELECT * FROM plans WHERE id = ? AND is_active = 1 AND (is_visible = 1 OR id = ?)",
            [$planId, $currentPlanId]
        );
        if (!$targetPlan) {
            throw new RuntimeException("Selected plan is invalid or currently inactive.");
        }

        $currentPlanPrice = 0.0;
        if ($sub && !empty($sub['plan_id'])) {
            $currentPlan = Database::fetchOne("SELECT price FROM plans WHERE id = ?", [$sub['plan_id']]);
            if ($currentPlan) {
                $currentPlanPrice = (float)$currentPlan['price'];
            }
        }

        $targetPrice = self::getEffectivePlanPrice($targetPlan);
        if ($sub && !empty($sub['plan_id'])) {
            $tenantRow = Database::fetchOne("SELECT status FROM tenants WHERE id = ?", [$tenantId]);
            $isTenantSuspended = ($tenantRow && $tenantRow['status'] === 'suspended');

            if (!$isTenantSuspended && (int)$targetPlan['id'] === (int)$sub['plan_id']) {
                throw new RuntimeException("You are already active on the '{$targetPlan['name']}' plan.");
            }
            if ($targetPrice < $currentPlanPrice) {
                throw new RuntimeException("Downgrading to a lower tier plan is not permitted. You can only upgrade to a higher tier plan.");
            }
        }

        return $targetPlan;
    }

    /**
     * Submit a manual/offline payment confirmation request for Super Admin approval.
     * Does NOT upgrade the subscription until Super Admin explicitly approves it.
     */
    public static function submitManualUpgradeRequest(
        int $tenantId,
        int $userId,
        int $planId,
        string $paymentMethod,
        string $txnRef,
        ?string $proofImageUrl = null,
        string $customerNotes = '',
        string $promoCode = ''
    ): array {
        $targetPlan = self::validateUpgradeTarget($tenantId, $planId);
        $basePrice = self::getEffectivePlanPrice($targetPlan);
        if ($basePrice <= 0) {
            throw new RuntimeException("Free plans do not require manual payment verification.");
        }

        $promoQuote = null;
        $finalPrice = $basePrice;
        $discountAmount = 0.00;
        $promoId = null;
        $appliedPromoCode = null;
        if (trim($promoCode) !== '') {
            $promoQuote = PromoCodeService::validateAndCalculate($promoCode, $targetPlan, $tenantId);
            $finalPrice = (float)$promoQuote['final_amount'];
            $discountAmount = (float)$promoQuote['discount_amount'];
            $promoId = (int)$promoQuote['promo_code_id'];
            $appliedPromoCode = (string)$promoQuote['code'];
            if ($finalPrice <= 0) {
                throw new RuntimeException("This promo code reduces the payable amount to 0. Please activate directly without manual payment.");
            }
        }

        $gateways = PlatformSettingService::getPaymentGateways();
        $allowedManual = in_array($paymentMethod, ['manual_custom', 'upi_qr', 'bank_transfer'], true);
        if (!$allowedManual) {
            throw new RuntimeException("Invalid manual payment method selected.");
        }
        if ($paymentMethod === 'bank_transfer' && empty($gateways['bank_transfer']['enabled'])) {
            throw new RuntimeException("Bank Transfer payment mode is currently disabled.");
        }
        if (in_array($paymentMethod, ['manual_custom', 'upi_qr'], true) && empty($gateways['manual_custom']['enabled'])) {
            throw new RuntimeException("Manual / QR payment mode is currently disabled.");
        }

        $txnRefClean = trim($txnRef);
        if (strlen($txnRefClean) < 3) {
            throw new RuntimeException("Please enter a valid Transaction ID / UTR / Payment Reference (at least 3 characters).");
        }

        $pending = Database::fetchOne(
            "SELECT r.id, p.name as plan_name 
             FROM plan_upgrade_requests r 
             JOIN plans p ON r.plan_id = p.id 
             WHERE r.tenant_id = ? AND r.status = 'pending' 
             LIMIT 1",
            [$tenantId]
        );
        if ($pending) {
            throw new RuntimeException("You already have a pending verification request for '{$pending['plan_name']}'. Please wait for Super Admin approval or cancel the pending request first.");
        }

        $currency = PlatformSettingService::getDefaultCurrency() ?: 'INR';
        $interval = (string)($targetPlan['billing_interval'] ?? 'monthly');

        Database::execute(
            "INSERT INTO plan_upgrade_requests 
             (tenant_id, user_id, plan_id, promo_code_id, promo_code, billing_interval, amount, discount_amount, currency, payment_method, transaction_reference, proof_image_url, customer_notes, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')",
            [
                $tenantId,
                $userId,
                $planId,
                $promoId,
                $appliedPromoCode,
                $interval,
                $finalPrice,
                $discountAmount,
                $currency,
                $paymentMethod,
                $txnRefClean,
                $proofImageUrl ?: null,
                trim($customerNotes) ?: null,
            ]
        );
        $reqId = (int)Database::lastInsertId();

        AuditLogService::log($tenantId, $userId, 'submit_manual_upgrade_request', 'plan_upgrade_requests', $reqId, [
            'plan_id' => $planId,
            'plan_name' => $targetPlan['name'],
            'amount' => $finalPrice,
            'promo_code' => $appliedPromoCode,
            'discount_amount' => $discountAmount,
            'payment_method' => $paymentMethod,
            'transaction_reference' => $txnRefClean,
        ]);

        return Database::fetchOne(
            "SELECT r.*, p.name as plan_name, p.slug as plan_slug
             FROM plan_upgrade_requests r
             JOIN plans p ON r.plan_id = p.id
             WHERE r.id = ?",
            [$reqId]
        ) ?: ['id' => $reqId];
    }

    public static function getTenantUpgradeRequests(int $tenantId): array
    {
        return Database::query(
            "SELECT r.*, p.name as plan_name, p.slug as plan_slug,
                    u.name as requester_name, rev.name as reviewer_name
             FROM plan_upgrade_requests r
             JOIN plans p ON r.plan_id = p.id
             LEFT JOIN users u ON r.user_id = u.id
             LEFT JOIN users rev ON r.reviewed_by = rev.id
             WHERE r.tenant_id = ?
             ORDER BY r.id DESC
             LIMIT 25",
            [$tenantId]
        );
    }

    public static function cancelManualUpgradeRequest(int $tenantId, int $requestId, int $userId): bool
    {
        $req = Database::fetchOne(
            "SELECT * FROM plan_upgrade_requests WHERE id = ? AND tenant_id = ?",
            [$requestId, $tenantId]
        );
        if (!$req) {
            throw new RuntimeException("Payment verification request not found.");
        }
        if ($req['status'] !== 'pending') {
            throw new RuntimeException("Only pending requests can be cancelled.");
        }

        Database::execute(
            "UPDATE plan_upgrade_requests SET status = 'cancelled', updated_at = NOW() WHERE id = ?",
            [$requestId]
        );
        AuditLogService::log($tenantId, $userId, 'cancel_manual_upgrade_request', 'plan_upgrade_requests', $requestId, []);
        return true;
    }

    public static function getAllUpgradeRequests(?string $status = null): array
    {
        $sql = "SELECT r.*, t.name as tenant_name, t.slug as tenant_slug,
                       p.name as plan_name, p.slug as plan_slug,
                       u.name as user_name, u.email as user_email,
                       rev.name as reviewer_name
                FROM plan_upgrade_requests r
                JOIN tenants t ON r.tenant_id = t.id
                JOIN plans p ON r.plan_id = p.id
                LEFT JOIN users u ON r.user_id = u.id
                LEFT JOIN users rev ON r.reviewed_by = rev.id";
        $params = [];
        if ($status !== null && in_array($status, ['pending', 'approved', 'rejected', 'cancelled'], true)) {
            $sql .= " WHERE r.status = ?";
            $params[] = $status;
        }
        $sql .= " ORDER BY FIELD(r.status, 'pending', 'approved', 'rejected', 'cancelled'), r.id DESC LIMIT 100";
        return Database::query($sql, $params);
    }

    public static function approveManualUpgradeRequest(int $requestId, int $adminUserId, string $adminNotes = ''): array
    {
        $req = Database::fetchOne(
            "SELECT r.*, p.name as plan_name 
             FROM plan_upgrade_requests r 
             JOIN plans p ON r.plan_id = p.id 
             WHERE r.id = ?",
            [$requestId]
        );
        if (!$req) {
            throw new RuntimeException("Upgrade request not found.");
        }
        if ($req['status'] !== 'pending') {
            throw new RuntimeException("This request has already been {$req['status']}.");
        }

        $tenantId = (int)$req['tenant_id'];
        $promoCodeStr = !empty($req['promo_code']) ? (string)$req['promo_code'] : null;
        $discountAmt = round((float)($req['discount_amount'] ?? 0.00), 2);
        $noteSummary = trim(
            "Approved manual payment request #{$requestId}"
            . ($promoCodeStr ? " (Promo: {$promoCodeStr}, Saved {$req['currency']} {$discountAmt})" : '')
            . ($adminNotes ? " — {$adminNotes}" : '')
            . ($req['customer_notes'] ? " (Customer note: {$req['customer_notes']})" : '')
        );

        $invoice = self::recordManualPayment($tenantId, [
            'plan_id' => (int)$req['plan_id'],
            'amount' => (float)$req['amount'],
            'currency' => (string)$req['currency'],
            'promo_code_id' => !empty($req['promo_code_id']) ? (int)$req['promo_code_id'] : null,
            'promo_code' => $promoCodeStr,
            'discount_amount' => $discountAmt,
            'user_id' => (int)($req['user_id'] ?? 0),
            'upgrade_request_id' => $requestId,
            'billing_interval' => (string)$req['billing_interval'],
            'payment_method' => (string)$req['payment_method'],
            'transaction_reference' => (string)$req['transaction_reference'],
            'notes' => $noteSummary,
        ], $adminUserId);

        if (!empty($req['promo_code_id'])) {
            $origAmount = round((float)$req['amount'] + $discountAmt, 2);
            PromoCodeService::recordRedemption(
                (int)$req['promo_code_id'],
                $tenantId,
                (int)$req['user_id'],
                (int)$req['plan_id'],
                $origAmount,
                $discountAmt,
                (float)$req['amount'],
                (string)$req['payment_method'],
                (string)$req['transaction_reference']
            );
        }

        Database::execute(
            "UPDATE plan_upgrade_requests 
             SET status = 'approved', admin_notes = ?, reviewed_by = ?, reviewed_at = NOW(), invoice_id = ? 
             WHERE id = ?",
            [trim($adminNotes) ?: 'Payment verified and plan activated.', $adminUserId, $invoice['invoice_id'] ?? null, $requestId]
        );

        AuditLogService::log($tenantId, $adminUserId, 'approve_manual_upgrade_request', 'plan_upgrade_requests', $requestId, [
            'plan_name' => $req['plan_name'],
            'amount' => $req['amount'],
            'invoice_number' => $invoice['invoice_number'] ?? null,
        ]);

        return [
            'request_id' => $requestId,
            'plan_name' => $req['plan_name'],
            'invoice' => $invoice,
        ];
    }

    public static function rejectManualUpgradeRequest(int $requestId, int $adminUserId, string $reason = ''): bool
    {
        $req = Database::fetchOne("SELECT * FROM plan_upgrade_requests WHERE id = ?", [$requestId]);
        if (!$req) {
            throw new RuntimeException("Upgrade request not found.");
        }
        if ($req['status'] !== 'pending') {
            throw new RuntimeException("This request has already been {$req['status']}.");
        }

        $cleanReason = trim($reason) ?: 'Payment reference could not be verified. Please verify your transaction UTR and re-submit.';
        Database::execute(
            "UPDATE plan_upgrade_requests 
             SET status = 'rejected', admin_notes = ?, reviewed_by = ?, reviewed_at = NOW() 
             WHERE id = ?",
            [$cleanReason, $adminUserId, $requestId]
        );

        AuditLogService::log((int)$req['tenant_id'], $adminUserId, 'reject_manual_upgrade_request', 'plan_upgrade_requests', $requestId, [
            'reason' => $cleanReason,
        ]);

        return true;
    }

    /**
     * Platform-wide Sales & Affiliate Commission Report for Super Admin.
     * Supports All Time, Yearly, Monthly, Daily, and Custom From-To Date ranges.
     */
    public static function getSalesAndCommissionReport(array $filters = []): array
    {
        $period = strtolower(trim((string)($filters['period'] ?? 'all')));
        if (!in_array($period, ['all', 'yearly', 'monthly', 'daily', 'custom'], true)) {
            $period = 'all';
        }

        $todayStr = date('Y-m-d');
        $monthStr = date('Y-m');
        $yearInt = (int)date('Y');

        $rangeStart = null;
        $rangeEnd = null;
        $resolvedFrom = '';
        $resolvedTo = '';

        if ($period === 'daily') {
            $d = trim((string)($filters['date'] ?? ''));
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) {
                $d = $todayStr;
            }
            $resolvedFrom = $d;
            $resolvedTo = $d;
            $rangeStart = "{$d} 00:00:00";
            $rangeEnd = "{$d} 23:59:59";
        } elseif ($period === 'monthly') {
            $m = trim((string)($filters['month'] ?? ''));
            if (!preg_match('/^\d{4}-\d{2}$/', $m)) {
                $m = $monthStr;
            }
            $lastDay = date('Y-m-t', strtotime("{$m}-01"));
            $resolvedFrom = "{$m}-01";
            $resolvedTo = $lastDay;
            $rangeStart = "{$resolvedFrom} 00:00:00";
            $rangeEnd = "{$resolvedTo} 23:59:59";
        } elseif ($period === 'yearly') {
            $y = (int)($filters['year'] ?? $yearInt);
            if ($y < 2020 || $y > 2099) {
                $y = $yearInt;
            }
            $resolvedFrom = "{$y}-01-01";
            $resolvedTo = "{$y}-12-31";
            $rangeStart = "{$resolvedFrom} 00:00:00";
            $rangeEnd = "{$resolvedTo} 23:59:59";
        } elseif ($period === 'custom') {
            $from = trim((string)($filters['from_date'] ?? ''));
            $to = trim((string)($filters['to_date'] ?? ''));
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) {
                $from = date('Y-m-d', strtotime('-29 days'));
            }
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) {
                $to = $todayStr;
            }
            if ($from > $to) {
                [$from, $to] = [$to, $from];
            }
            $resolvedFrom = $from;
            $resolvedTo = $to;
            $rangeStart = "{$from} 00:00:00";
            $rangeEnd = "{$to} 23:59:59";
        }

        // 1. Quick Snapshot Cards (Today, This Month, This Year, All Time)
        $computeWindow = static function (?string $start, ?string $end): array {
            $saleWhere = "ti.status = 'paid'";
            $commWhere = "ac.status != 'cancelled'";
            $saleParams = [];
            $commParams = [];

            if ($start !== null && $end !== null) {
                $saleWhere .= " AND COALESCE(ti.paid_at, ti.created_at) BETWEEN ? AND ?";
                $saleParams = [$start, $end];
                $commWhere .= " AND COALESCE(ti.paid_at, ti.created_at, ac.created_at) BETWEEN ? AND ?";
                $commParams = [$start, $end];
            }

            $saleAgg = Database::fetchOne(
                "SELECT COUNT(*) AS orders_count,
                        COALESCE(SUM(ti.amount), 0) AS sales_total,
                        COALESCE(SUM(ti.discount_amount), 0) AS discount_total
                 FROM tenant_invoices ti
                 WHERE {$saleWhere}",
                $saleParams
            ) ?: [];

            $commAgg = Database::fetchOne(
                "SELECT COUNT(*) AS commissions_count,
                        COALESCE(SUM(ac.commission_amount), 0) AS commission_total,
                        COALESCE(SUM(CASE WHEN ac.status = 'paid' THEN ac.commission_amount ELSE 0 END), 0) AS commission_paid,
                        COALESCE(SUM(CASE WHEN ac.status = 'approved' THEN ac.commission_amount ELSE 0 END), 0) AS commission_pending
                 FROM affiliate_commissions ac
                 LEFT JOIN tenant_invoices ti ON ac.invoice_id = ti.id
                 WHERE {$commWhere}",
                $commParams
            ) ?: [];

            $salesTotal = round((float)($saleAgg['sales_total'] ?? 0), 2);
            $commTotal = round((float)($commAgg['commission_total'] ?? 0), 2);

            return [
                'orders_count' => (int)($saleAgg['orders_count'] ?? 0),
                'sales_total' => $salesTotal,
                'discount_total' => round((float)($saleAgg['discount_total'] ?? 0), 2),
                'commissions_count' => (int)($commAgg['commissions_count'] ?? 0),
                'commission_total' => $commTotal,
                'commission_paid' => round((float)($commAgg['commission_paid'] ?? 0), 2),
                'commission_pending' => round((float)($commAgg['commission_pending'] ?? 0), 2),
                'net_after_commission' => round($salesTotal - $commTotal, 2),
            ];
        };

        $snapshots = [
            'daily' => $computeWindow("{$todayStr} 00:00:00", "{$todayStr} 23:59:59"),
            'monthly' => $computeWindow("{$monthStr}-01 00:00:00", date('Y-m-t', strtotime("{$monthStr}-01")) . " 23:59:59"),
            'yearly' => $computeWindow("{$yearInt}-01-01 00:00:00", "{$yearInt}-12-31 23:59:59"),
            'all' => $computeWindow(null, null),
        ];

        $summary = $computeWindow($rangeStart, $rangeEnd);

        // 2. Detailed Sales Ledger for Active Filter
        $saleWhereSql = "ti.status = 'paid'";
        $saleParams = [];
        if ($rangeStart !== null && $rangeEnd !== null) {
            $saleWhereSql .= " AND COALESCE(ti.paid_at, ti.created_at) BETWEEN ? AND ?";
            $saleParams = [$rangeStart, $rangeEnd];
        }

        $sales = Database::query(
            "SELECT ti.id, ti.invoice_number, ti.tenant_id, ti.amount, ti.currency,
                    ti.promo_code, ti.discount_amount, ti.billing_interval, ti.payment_method,
                    ti.transaction_reference, ti.notes,
                    COALESCE(ti.paid_at, ti.created_at) AS sale_at,
                    t.name AS tenant_name,
                    (SELECT u.name FROM tenant_memberships tm JOIN users u ON tm.user_id = u.id WHERE tm.tenant_id = t.id AND tm.role = 'owner' LIMIT 1) AS customer_name,
                    (SELECT u.email FROM tenant_memberships tm JOIN users u ON tm.user_id = u.id WHERE tm.tenant_id = t.id AND tm.role = 'owner' LIMIT 1) AS customer_email,
                    p.name AS plan_name,
                    ac.commission_amount, ac.commission_percent, ac.status AS commission_status,
                    aff.referral_code AS affiliate_referral_code,
                    aff_u.name AS affiliate_name
             FROM tenant_invoices ti
             JOIN tenants t ON ti.tenant_id = t.id
             LEFT JOIN plan_upgrade_requests pur ON pur.invoice_id = ti.id
             LEFT JOIN tenant_subscriptions ts ON ti.subscription_id = ts.id
             LEFT JOIN affiliate_commissions ac ON ac.invoice_id = ti.id AND ac.status != 'cancelled'
             LEFT JOIN affiliates aff ON ac.affiliate_id = aff.id
             LEFT JOIN users aff_u ON aff.user_id = aff_u.id
             LEFT JOIN plans p ON COALESCE(pur.plan_id, ac.plan_id, ts.plan_id) = p.id
             WHERE {$saleWhereSql}
             ORDER BY COALESCE(ti.paid_at, ti.created_at) DESC, ti.id DESC
             LIMIT 300",
            $saleParams
        );

        // 3. Detailed Commission Ledger for Active Filter
        $commWhereSql = "ac.status != 'cancelled'";
        $commParams = [];
        if ($rangeStart !== null && $rangeEnd !== null) {
            $commWhereSql .= " AND COALESCE(ti.paid_at, ti.created_at, ac.created_at) BETWEEN ? AND ?";
            $commParams = [$rangeStart, $rangeEnd];
        }

        $commissions = Database::query(
            "SELECT ac.id, ac.affiliate_id, ac.referred_tenant_id, ac.attribution_type, ac.is_renewal,
                    ac.gross_amount, ac.commission_percent, ac.commission_amount, ac.currency,
                    ac.status, ac.payment_method, ac.payout_reference, ac.paid_at,
                    COALESCE(ti.paid_at, ti.created_at, ac.created_at) AS event_at,
                    ti.invoice_number,
                    a.referral_code AS affiliate_referral_code,
                    au.name AS affiliate_name, au.email AS affiliate_email,
                    t.name AS tenant_name,
                    p.name AS plan_name,
                    pc.code AS coupon_code
             FROM affiliate_commissions ac
             JOIN affiliates a ON ac.affiliate_id = a.id
             JOIN users au ON a.user_id = au.id
             JOIN tenants t ON ac.referred_tenant_id = t.id
             LEFT JOIN tenant_invoices ti ON ac.invoice_id = ti.id
             LEFT JOIN plans p ON ac.plan_id = p.id
             LEFT JOIN promo_codes pc ON ac.promo_code_id = pc.id
             WHERE {$commWhereSql}
             ORDER BY COALESCE(ti.paid_at, ti.created_at, ac.created_at) DESC, ac.id DESC
             LIMIT 300",
            $commParams
        );

        // 4. Day-by-Day Sales vs Commission Breakdown
        $dailySalesRows = Database::query(
            "SELECT DATE(COALESCE(ti.paid_at, ti.created_at)) AS sale_date,
                    COUNT(*) AS orders_count,
                    COALESCE(SUM(ti.amount), 0) AS sales_amount,
                    COALESCE(SUM(ti.discount_amount), 0) AS discount_amount
             FROM tenant_invoices ti
             WHERE {$saleWhereSql}
             GROUP BY DATE(COALESCE(ti.paid_at, ti.created_at))
             ORDER BY sale_date DESC
             LIMIT 120",
            $saleParams
        );

        $dailyCommRows = Database::query(
            "SELECT DATE(COALESCE(ti.paid_at, ti.created_at, ac.created_at)) AS comm_date,
                    COALESCE(SUM(ac.commission_amount), 0) AS commission_amount,
                    COALESCE(SUM(CASE WHEN ac.status = 'paid' THEN ac.commission_amount ELSE 0 END), 0) AS commission_paid,
                    COALESCE(SUM(CASE WHEN ac.status = 'approved' THEN ac.commission_amount ELSE 0 END), 0) AS commission_pending
             FROM affiliate_commissions ac
             LEFT JOIN tenant_invoices ti ON ac.invoice_id = ti.id
             WHERE {$commWhereSql}
             GROUP BY DATE(COALESCE(ti.paid_at, ti.created_at, ac.created_at))
             ORDER BY comm_date DESC
             LIMIT 120",
            $commParams
        );

        $dailyMap = [];
        foreach ($dailySalesRows as $sr) {
            $d = (string)($sr['sale_date'] ?? '');
            if ($d === '') continue;
            $dailyMap[$d] = [
                'date' => $d,
                'orders_count' => (int)($sr['orders_count'] ?? 0),
                'sales_amount' => round((float)($sr['sales_amount'] ?? 0), 2),
                'discount_amount' => round((float)($sr['discount_amount'] ?? 0), 2),
                'commission_amount' => 0.0,
                'commission_paid' => 0.0,
                'commission_pending' => 0.0,
                'net_amount' => round((float)($sr['sales_amount'] ?? 0), 2),
            ];
        }
        foreach ($dailyCommRows as $cr) {
            $d = (string)($cr['comm_date'] ?? '');
            if ($d === '') continue;
            if (!isset($dailyMap[$d])) {
                $dailyMap[$d] = [
                    'date' => $d,
                    'orders_count' => 0,
                    'sales_amount' => 0.0,
                    'discount_amount' => 0.0,
                    'commission_amount' => 0.0,
                    'commission_paid' => 0.0,
                    'commission_pending' => 0.0,
                    'net_amount' => 0.0,
                ];
            }
            $commAmt = round((float)($cr['commission_amount'] ?? 0), 2);
            $dailyMap[$d]['commission_amount'] = $commAmt;
            $dailyMap[$d]['commission_paid'] = round((float)($cr['commission_paid'] ?? 0), 2);
            $dailyMap[$d]['commission_pending'] = round((float)($cr['commission_pending'] ?? 0), 2);
            $dailyMap[$d]['net_amount'] = round($dailyMap[$d]['sales_amount'] - $commAmt, 2);
        }
        krsort($dailyMap);

        return [
            'filter' => [
                'period' => $period,
                'from_date' => $resolvedFrom ?: null,
                'to_date' => $resolvedTo ?: null,
                'date' => $period === 'daily' ? $resolvedFrom : $todayStr,
                'month' => $period === 'monthly' ? substr($resolvedFrom, 0, 7) : $monthStr,
                'year' => $period === 'yearly' ? (int)substr($resolvedFrom, 0, 4) : $yearInt,
            ],
            'snapshots' => $snapshots,
            'summary' => $summary,
            'daily_breakdown' => array_values($dailyMap),
            'sales' => $sales,
            'commissions' => $commissions,
        ];
    }
}
