<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Env;
use App\Core\Logger;
use RuntimeException;

class AffiliateService
{
    public static function normalizeCode(string $code): string
    {
        $clean = strtoupper(trim($code));
        return preg_replace('/[^A-Z0-9_-]/', '', $clean) ?: '';
    }

    public static function isGlobalRenewalEnabled(): bool
    {
        $val = PlatformSettingService::get('affiliate_renewal_commission_enabled', '0');
        return $val === true || $val === 1 || (string)$val === '1' || (string)$val === 'true';
    }

    public static function setGlobalRenewalEnabled(bool $enabled): void
    {
        PlatformSettingService::set('affiliate_renewal_commission_enabled', $enabled ? '1' : '0');
    }

    public static function shouldCreditRenewal(array $affiliate): bool
    {
        $mode = (string)($affiliate['renewal_commission_mode'] ?? 'inherit');
        if ($mode === 'all_renewals') {
            return true;
        }
        if ($mode === 'first_only') {
            return false;
        }
        return self::isGlobalRenewalEnabled();
    }

    public static function buildReferralLink(string $referralCode): string
    {
        $appUrl = rtrim((string)Env::get('APP_URL', 'http://localhost:5173'), '/');
        if (!empty($_SERVER['HTTP_HOST'])) {
            $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
            $host = $_SERVER['HTTP_HOST'];
            // Detect Vite proxy dev vs Apache production root
            $appUrl = "{$scheme}://{$host}";
        }
        return "{$appUrl}/?ref=" . urlencode($referralCode);
    }

    public static function getAffiliateByUserId(int $userId): ?array
    {
        $row = Database::fetchOne(
            "SELECT a.*, u.name, u.email, u.status AS user_status, u.last_login_at,
                    pc.code AS coupon_code, pc.description AS coupon_description,
                    pc.discount_type AS coupon_discount_type, pc.discount_value AS coupon_discount_value,
                    pc.plan_id AS coupon_plan_id, pc.max_uses AS coupon_max_uses,
                    pc.used_count AS coupon_used_count, pc.expires_at AS coupon_expires_at,
                    pc.is_active AS coupon_is_active,
                    pl.name AS coupon_plan_name
             FROM affiliates a
             JOIN users u ON a.user_id = u.id
             LEFT JOIN promo_codes pc ON a.promo_code_id = pc.id
             LEFT JOIN plans pl ON pc.plan_id = pl.id
             WHERE a.user_id = ?
             LIMIT 1",
            [$userId]
        );
        return $row ? self::enrichAffiliateRow($row) : null;
    }

    public static function enrichAffiliateRow(array $row): array
    {
        $row['commission_percent'] = round((float)($row['commission_percent'] ?? 0), 2);
        $row['total_clicks'] = (int)($row['total_clicks'] ?? 0);
        $row['referral_link'] = self::buildReferralLink((string)$row['referral_code']);
        $row['effective_renewal_enabled'] = self::shouldCreditRenewal($row);

        if (!empty($row['promo_code_id']) && !empty($row['coupon_code'])) {
            $expiresRaw = trim((string)($row['coupon_expires_at'] ?? ''));
            $expiresTs = $expiresRaw !== '' ? strtotime($expiresRaw . ' UTC') : false;
            $row['coupon'] = [
                'id' => (int)$row['promo_code_id'],
                'code' => $row['coupon_code'],
                'description' => $row['coupon_description'] ?? null,
                'discount_type' => $row['coupon_discount_type'] ?? 'percentage',
                'discount_value' => (float)($row['coupon_discount_value'] ?? 0),
                'plan_id' => $row['coupon_plan_id'] ? (int)$row['coupon_plan_id'] : null,
                'plan_name' => $row['coupon_plan_name'] ?? null,
                'max_uses' => ($row['coupon_max_uses'] !== null && (int)$row['coupon_max_uses'] > 0) ? (int)$row['coupon_max_uses'] : null,
                'used_count' => (int)($row['coupon_used_count'] ?? 0),
                'expires_at_iso' => $expiresTs !== false ? gmdate('Y-m-d\TH:i:s\Z', $expiresTs) : null,
                'is_expired' => ($expiresTs !== false && $expiresTs <= time()),
                'is_active' => (bool)($row['coupon_is_active'] ?? false),
            ];
        } else {
            $row['coupon'] = null;
        }

        return $row;
    }

    public static function listForAdmin(): array
    {
        $rows = Database::query(
            "SELECT a.*, u.name, u.email, u.status AS user_status, u.last_login_at,
                    pc.code AS coupon_code, pc.description AS coupon_description,
                    pc.discount_type AS coupon_discount_type, pc.discount_value AS coupon_discount_value,
                    pc.plan_id AS coupon_plan_id, pc.max_uses AS coupon_max_uses,
                    pc.used_count AS coupon_used_count, pc.expires_at AS coupon_expires_at,
                    pc.is_active AS coupon_is_active,
                    pl.name AS coupon_plan_name,
                    (SELECT COUNT(*) FROM tenants t WHERE t.referred_by_affiliate_id = a.id) AS signups_count,
                    (SELECT COUNT(*) FROM affiliate_commissions ac WHERE ac.affiliate_id = a.id AND ac.status IN ('approved', 'paid')) AS conversions_count,
                    (SELECT COALESCE(SUM(ac.commission_amount), 0) FROM affiliate_commissions ac WHERE ac.affiliate_id = a.id AND ac.status IN ('approved', 'paid')) AS total_earned,
                    (SELECT COALESCE(SUM(ac.commission_amount), 0) FROM affiliate_commissions ac WHERE ac.affiliate_id = a.id AND ac.status = 'approved') AS pending_payout,
                    (SELECT COALESCE(SUM(ac.commission_amount), 0) FROM affiliate_commissions ac WHERE ac.affiliate_id = a.id AND ac.status = 'paid') AS paid_payout
             FROM affiliates a
             JOIN users u ON a.user_id = u.id
             LEFT JOIN promo_codes pc ON a.promo_code_id = pc.id
             LEFT JOIN plans pl ON pc.plan_id = pl.id
             ORDER BY a.id DESC"
        );

        $affiliates = array_map(static function (array $r) {
            $r = self::enrichAffiliateRow($r);
            $r['signups_count'] = (int)($r['signups_count'] ?? 0);
            $r['conversions_count'] = (int)($r['conversions_count'] ?? 0);
            $r['total_earned'] = round((float)($r['total_earned'] ?? 0), 2);
            $r['pending_payout'] = round((float)($r['pending_payout'] ?? 0), 2);
            $r['paid_payout'] = round((float)($r['paid_payout'] ?? 0), 2);
            return $r;
        }, $rows);

        $commissions = Database::query(
            "SELECT ac.*,
                    a.referral_code AS affiliate_referral_code,
                    au.name AS affiliate_name, au.email AS affiliate_email,
                    t.name AS tenant_name,
                    p.name AS plan_name,
                    pc.code AS coupon_code
             FROM affiliate_commissions ac
             JOIN affiliates a ON ac.affiliate_id = a.id
             JOIN users au ON a.user_id = au.id
             JOIN tenants t ON ac.referred_tenant_id = t.id
             LEFT JOIN plans p ON ac.plan_id = p.id
             LEFT JOIN promo_codes pc ON ac.promo_code_id = pc.id
             ORDER BY FIELD(ac.status, 'approved', 'paid', 'cancelled'), ac.id DESC
             LIMIT 200"
        );

        return [
            'affiliates' => $affiliates,
            'commissions' => $commissions,
            'settings' => [
                'renewal_commission_enabled' => self::isGlobalRenewalEnabled(),
            ],
        ];
    }

    private static function generateUniqueReferralCode(string $seedName): string
    {
        $base = self::normalizeCode(preg_replace('/[^a-zA-Z0-9]+/', '', $seedName));
        $base = substr($base ?: 'PARTNER', 0, 10);
        $candidate = $base . strtoupper(bin2hex(random_bytes(2)));
        $tries = 0;
        while (Database::fetchOne("SELECT id FROM affiliates WHERE referral_code = ?", [$candidate]) && $tries < 15) {
            $candidate = $base . strtoupper(bin2hex(random_bytes(3)));
            $tries++;
        }
        return $candidate;
    }

    public static function createAffiliate(array $data, int $adminUserId): array
    {
        $name = trim((string)($data['name'] ?? ''));
        $email = trim(strtolower((string)($data['email'] ?? '')));
        $password = (string)($data['password'] ?? '');

        if ($name === '' || $email === '' || $password === '') {
            throw new RuntimeException("Name, email, and password are required.");
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException("Please enter a valid email address.");
        }
        if (strlen($password) < 8) {
            throw new RuntimeException("Password must be at least 8 characters long.");
        }

        $existingUser = Database::fetchOne("SELECT id FROM users WHERE email = ?", [$email]);
        if ($existingUser) {
            throw new RuntimeException("An account with email '{$email}' already exists. Please use a dedicated affiliate email.");
        }

        $commissionPct = round((float)($data['commission_percent'] ?? 0), 2);
        if ($commissionPct <= 0 || $commissionPct > 100) {
            throw new RuntimeException("Commission percentage must be between 0.01 and 100.");
        }

        $rawRefCode = trim((string)($data['referral_code'] ?? ''));
        $refCode = $rawRefCode !== '' ? self::normalizeCode($rawRefCode) : self::generateUniqueReferralCode($name);
        if (strlen($refCode) < 3 || strlen($refCode) > 60) {
            throw new RuntimeException("Referral code must be 3 to 60 alphanumeric characters.");
        }
        if (Database::fetchOne("SELECT id FROM affiliates WHERE referral_code = ?", [$refCode])) {
            throw new RuntimeException("Referral code '{$refCode}' is already taken.");
        }

        $renewalMode = (string)($data['renewal_commission_mode'] ?? 'inherit');
        if (!in_array($renewalMode, ['inherit', 'first_only', 'all_renewals'], true)) {
            $renewalMode = 'inherit';
        }

        $status = ((string)($data['status'] ?? 'active')) === 'paused' ? 'paused' : 'active';
        $notes = trim((string)($data['notes'] ?? ''));
        $payoutDetails = trim((string)($data['payout_details'] ?? ''));
        $promoMode = (string)($data['promo_mode'] ?? 'none'); // 'create' | 'link' | 'none'

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);

        return Database::transaction(function () use (
            $name, $email, $passwordHash, $refCode, $commissionPct, $renewalMode, $status, $notes, $payoutDetails, $promoMode, $data, $adminUserId
        ) {
            // 1. Pre-verified dedicated affiliate user (is_affiliate = 1, zero workspace required)
            Database::execute(
                "INSERT INTO users (name, email, password_hash, is_platform_admin, is_affiliate, status, email_verified_at)
                 VALUES (?, ?, ?, 0, 1, 'active', NOW())",
                [$name, $email, $passwordHash]
            );
            $userId = (int)Database::lastInsertId();

            // 2. Optional special coupon code resolution
            $promoCodeId = null;
            if ($promoMode === 'create') {
                $couponData = [
                    'code' => (string)($data['coupon_code'] ?? ''),
                    'description' => trim((string)($data['coupon_description'] ?? "Partner coupon for {$name}")),
                    'discount_type' => (string)($data['coupon_discount_type'] ?? 'percentage'),
                    'discount_value' => (float)($data['coupon_discount_value'] ?? 10),
                    'plan_id' => $data['coupon_plan_id'] ?? null,
                    'max_uses' => $data['coupon_max_uses'] ?? null,
                    'expires_at' => $data['coupon_expires_at'] ?? null,
                    'is_active' => 1,
                ];
                $createdPromo = PromoCodeService::create($couponData, $adminUserId);
                $promoCodeId = (int)$createdPromo['id'];
            } elseif ($promoMode === 'link' && !empty($data['promo_code_id'])) {
                $candidatePromoId = (int)$data['promo_code_id'];
                $promoRow = Database::fetchOne("SELECT id FROM promo_codes WHERE id = ?", [$candidatePromoId]);
                if (!$promoRow) {
                    throw new RuntimeException("Selected promo code does not exist.");
                }
                $inUse = Database::fetchOne("SELECT id FROM affiliates WHERE promo_code_id = ?", [$candidatePromoId]);
                if ($inUse) {
                    throw new RuntimeException("Selected promo code is already assigned to another affiliate.");
                }
                $promoCodeId = $candidatePromoId;
            }

            // 3. Create Affiliate record
            Database::execute(
                "INSERT INTO affiliates (user_id, referral_code, promo_code_id, commission_percent, renewal_commission_mode, status, payout_details, notes, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                [
                    $userId,
                    $refCode,
                    $promoCodeId,
                    $commissionPct,
                    $renewalMode,
                    $status,
                    $payoutDetails !== '' ? $payoutDetails : null,
                    $notes !== '' ? $notes : null,
                    $adminUserId,
                ]
            );

            return self::getAffiliateByUserId($userId) ?? [];
        });
    }

    public static function updateAffiliate(int $affiliateId, array $data, int $adminUserId): array
    {
        $existing = Database::fetchOne("SELECT * FROM affiliates WHERE id = ?", [$affiliateId]);
        if (!$existing) {
            throw new RuntimeException("Affiliate member not found.");
        }

        $commissionPct = round((float)($data['commission_percent'] ?? $existing['commission_percent']), 2);
        if ($commissionPct <= 0 || $commissionPct > 100) {
            throw new RuntimeException("Commission percentage must be between 0.01 and 100.");
        }

        $refCode = isset($data['referral_code']) && trim((string)$data['referral_code']) !== ''
            ? self::normalizeCode((string)$data['referral_code'])
            : (string)$existing['referral_code'];
        if (strlen($refCode) < 3 || strlen($refCode) > 60) {
            throw new RuntimeException("Referral code must be 3 to 60 alphanumeric characters.");
        }
        $dupRef = Database::fetchOne("SELECT id FROM affiliates WHERE referral_code = ? AND id != ?", [$refCode, $affiliateId]);
        if ($dupRef) {
            throw new RuntimeException("Referral code '{$refCode}' is already in use.");
        }

        $renewalMode = (string)($data['renewal_commission_mode'] ?? $existing['renewal_commission_mode']);
        if (!in_array($renewalMode, ['inherit', 'first_only', 'all_renewals'], true)) {
            $renewalMode = 'inherit';
        }

        $status = ((string)($data['status'] ?? $existing['status'])) === 'paused' ? 'paused' : 'active';
        $notes = array_key_exists('notes', $data) ? trim((string)$data['notes']) : (string)($existing['notes'] ?? '');
        $payoutDetails = array_key_exists('payout_details', $data) ? trim((string)$data['payout_details']) : (string)($existing['payout_details'] ?? '');
        $promoMode = (string)($data['promo_mode'] ?? 'keep'); // 'keep' | 'create' | 'link' | 'unlink'

        return Database::transaction(function () use (
            $affiliateId, $existing, $data, $commissionPct, $refCode, $renewalMode, $status, $notes, $payoutDetails, $promoMode, $adminUserId
        ) {
            if (!empty($data['name'])) {
                Database::execute("UPDATE users SET name = ? WHERE id = ?", [trim((string)$data['name']), $existing['user_id']]);
            }

            $promoCodeId = $existing['promo_code_id'] ? (int)$existing['promo_code_id'] : null;
            if ($promoMode === 'unlink') {
                $promoCodeId = null;
            } elseif ($promoMode === 'create') {
                $createdPromo = PromoCodeService::create([
                    'code' => (string)($data['coupon_code'] ?? ''),
                    'description' => trim((string)($data['coupon_description'] ?? '')),
                    'discount_type' => (string)($data['coupon_discount_type'] ?? 'percentage'),
                    'discount_value' => (float)($data['coupon_discount_value'] ?? 10),
                    'plan_id' => $data['coupon_plan_id'] ?? null,
                    'max_uses' => $data['coupon_max_uses'] ?? null,
                    'expires_at' => $data['coupon_expires_at'] ?? null,
                    'is_active' => 1,
                ], $adminUserId);
                $promoCodeId = (int)$createdPromo['id'];
            } elseif ($promoMode === 'link' && !empty($data['promo_code_id'])) {
                $candidatePromoId = (int)$data['promo_code_id'];
                $promoRow = Database::fetchOne("SELECT id FROM promo_codes WHERE id = ?", [$candidatePromoId]);
                if (!$promoRow) {
                    throw new RuntimeException("Selected promo code does not exist.");
                }
                $inUse = Database::fetchOne("SELECT id FROM affiliates WHERE promo_code_id = ? AND id != ?", [$candidatePromoId, $affiliateId]);
                if ($inUse) {
                    throw new RuntimeException("Selected promo code is already linked to another affiliate.");
                }
                $promoCodeId = $candidatePromoId;
            }

            Database::execute(
                "UPDATE affiliates
                 SET referral_code = ?, promo_code_id = ?, commission_percent = ?, renewal_commission_mode = ?, status = ?, payout_details = ?, notes = ?
                 WHERE id = ?",
                [
                    $refCode,
                    $promoCodeId,
                    $commissionPct,
                    $renewalMode,
                    $status,
                    $payoutDetails !== '' ? $payoutDetails : null,
                    $notes !== '' ? $notes : null,
                    $affiliateId,
                ]
            );

            return self::getAffiliateByUserId((int)$existing['user_id']) ?? [];
        });
    }

    public static function toggleStatus(int $affiliateId): array
    {
        $row = Database::fetchOne("SELECT * FROM affiliates WHERE id = ?", [$affiliateId]);
        if (!$row) {
            throw new RuntimeException("Affiliate member not found.");
        }
        $nextStatus = $row['status'] === 'active' ? 'paused' : 'active';
        Database::execute("UPDATE affiliates SET status = ? WHERE id = ?", [$nextStatus, $affiliateId]);
        return self::getAffiliateByUserId((int)$row['user_id']) ?? [];
    }

    public static function resetPassword(int $affiliateId, string $newPassword): void
    {
        $row = Database::fetchOne("SELECT user_id FROM affiliates WHERE id = ?", [$affiliateId]);
        if (!$row) {
            throw new RuntimeException("Affiliate member not found.");
        }
        if (strlen($newPassword) < 8) {
            throw new RuntimeException("Password must be at least 8 characters long.");
        }
        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        Database::execute("UPDATE users SET password_hash = ? WHERE id = ?", [$hash, $row['user_id']]);
    }

    public static function deleteAffiliate(int $affiliateId): void
    {
        $row = Database::fetchOne("SELECT id, user_id FROM affiliates WHERE id = ?", [$affiliateId]);
        if (!$row) {
            throw new RuntimeException("Affiliate member not found.");
        }
        $userId = (int)$row['user_id'];
        Database::transaction(function () use ($affiliateId, $userId) {
            Database::execute("DELETE FROM affiliates WHERE id = ?", [$affiliateId]);
            $hasMemberships = Database::fetchOne("SELECT id FROM tenant_memberships WHERE user_id = ? LIMIT 1", [$userId]);
            if (!$hasMemberships) {
                Database::execute("DELETE FROM users WHERE id = ? AND is_affiliate = 1 AND is_platform_admin = 0", [$userId]);
            } else {
                Database::execute("UPDATE users SET is_affiliate = 0 WHERE id = ?", [$userId]);
            }
        });
    }

    public static function trackClick(string $rawCode, array $meta = []): bool
    {
        $code = self::normalizeCode($rawCode);
        if ($code === '') {
            return false;
        }

        $affiliate = Database::fetchOne("SELECT id FROM affiliates WHERE referral_code = ? AND status = 'active' LIMIT 1", [$code]);
        if (!$affiliate) {
            return false;
        }

        $affId = (int)$affiliate['id'];
        $ip = (string)($meta['ip'] ?? ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'));
        $ipHash = hash('sha256', $ip . '|qfunnel_ref_salt');
        $ua = mb_substr(trim((string)($meta['user_agent'] ?? ($_SERVER['HTTP_USER_AGENT'] ?? ''))), 0, 255);
        $landingPath = mb_substr(trim((string)($meta['landing_path'] ?? '/')), 0, 255);
        $referrer = mb_substr(trim((string)($meta['referrer_url'] ?? '')), 0, 500);

        // Short 5-second debounce from identical IP hash so React double-effect / rapid refresh doesn't double-count 1 click
        $recent = Database::fetchOne(
            "SELECT id FROM affiliate_clicks WHERE affiliate_id = ? AND ip_hash = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 5 SECOND) LIMIT 1",
            [$affId, $ipHash]
        );
        if ($recent) {
            return true;
        }

        Database::execute(
            "INSERT INTO affiliate_clicks (affiliate_id, ip_hash, user_agent, landing_path, referrer_url) VALUES (?, ?, ?, ?, ?)",
            [$affId, $ipHash, $ua !== '' ? $ua : null, $landingPath !== '' ? $landingPath : '/', $referrer !== '' ? $referrer : null]
        );
        Database::execute("UPDATE affiliates SET total_clicks = total_clicks + 1 WHERE id = ?", [$affId]);

        return true;
    }

    public static function attachReferralToTenant(int $tenantId, ?string $rawCode): void
    {
        $code = self::normalizeCode((string)$rawCode);
        if ($tenantId <= 0 || $code === '') {
            return;
        }

        $affiliate = Database::fetchOne("SELECT id, referral_code FROM affiliates WHERE referral_code = ? AND status = 'active' LIMIT 1", [$code]);
        if (!$affiliate) {
            return;
        }

        Database::execute(
            "UPDATE tenants SET referred_by_affiliate_id = ?, referral_code = ? WHERE id = ? AND referred_by_affiliate_id IS NULL",
            [$affiliate['id'], $affiliate['referral_code'], $tenantId]
        );
    }

    /**
     * Record affiliate commission idempotently upon paid upgrade/checkout completion.
     * Net paid amount (after discount) is used. Matches referral link and/or linked promo code without double-counting.
     */
    public static function recordCommissionForPayment(array $ctx): void
    {
        $tenantId = (int)($ctx['tenant_id'] ?? 0);
        $grossAmount = round((float)($ctx['gross_amount'] ?? 0), 2);
        if ($tenantId <= 0 || $grossAmount <= 0) {
            return;
        }

        $invoiceId = !empty($ctx['invoice_id']) ? (int)$ctx['invoice_id'] : null;
        if ($invoiceId !== null) {
            $dup = Database::fetchOne("SELECT id FROM affiliate_commissions WHERE invoice_id = ? LIMIT 1", [$invoiceId]);
            if ($dup) {
                return;
            }
        }

        $promoCodeId = !empty($ctx['promo_code_id']) ? (int)$ctx['promo_code_id'] : null;
        $couponAff = null;
        if ($promoCodeId !== null) {
            $couponAff = Database::fetchOne("SELECT * FROM affiliates WHERE promo_code_id = ? AND status = 'active' LIMIT 1", [$promoCodeId]);
        }

        $tenant = Database::fetchOne("SELECT referred_by_affiliate_id FROM tenants WHERE id = ? LIMIT 1", [$tenantId]);
        $linkAff = null;
        if ($tenant && !empty($tenant['referred_by_affiliate_id'])) {
            $linkAff = Database::fetchOne("SELECT * FROM affiliates WHERE id = ? AND status = 'active' LIMIT 1", [(int)$tenant['referred_by_affiliate_id']]);
        }

        $chosenAff = null;
        $attrType = 'referral_link';
        if ($couponAff && $linkAff && (int)$couponAff['id'] === (int)$linkAff['id']) {
            $chosenAff = $couponAff;
            $attrType = 'both';
        } elseif ($couponAff) {
            $chosenAff = $couponAff;
            $attrType = 'coupon_code';
        } elseif ($linkAff) {
            $chosenAff = $linkAff;
            $attrType = 'referral_link';
        }

        if (!$chosenAff) {
            return;
        }

        $affiliateId = (int)$chosenAff['id'];
        $priorCount = (int)Database::fetchColumn(
            "SELECT COUNT(*) FROM affiliate_commissions WHERE referred_tenant_id = ? AND status IN ('approved', 'paid')",
            [$tenantId]
        );
        $isRenewal = $priorCount > 0 ? 1 : 0;

        if ($isRenewal && !self::shouldCreditRenewal($chosenAff)) {
            Logger::info("Affiliate #{$affiliateId} renewal commission skipped for Tenant #{$tenantId} (first purchase only policy).");
            return;
        }

        $commissionPct = round((float)$chosenAff['commission_percent'], 2);
        $commissionAmount = round($grossAmount * ($commissionPct / 100.0), 2);
        if ($commissionAmount <= 0) {
            return;
        }

        Database::execute(
            "INSERT INTO affiliate_commissions
             (affiliate_id, referred_tenant_id, referred_user_id, attribution_type, is_renewal, plan_id, promo_code_id, invoice_id, upgrade_request_id, payment_method, gross_amount, commission_percent, commission_amount, currency, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')",
            [
                $affiliateId,
                $tenantId,
                !empty($ctx['user_id']) ? (int)$ctx['user_id'] : null,
                $attrType,
                $isRenewal,
                !empty($ctx['plan_id']) ? (int)$ctx['plan_id'] : null,
                $promoCodeId,
                $invoiceId,
                !empty($ctx['upgrade_request_id']) ? (int)$ctx['upgrade_request_id'] : null,
                (string)($ctx['payment_method'] ?? 'manual'),
                $grossAmount,
                $commissionPct,
                $commissionAmount,
                strtoupper((string)($ctx['currency'] ?? 'INR')),
            ]
        );

        Logger::info("Recorded affiliate commission ({$attrType}, renewal={$isRenewal}): Affiliate #{$affiliateId} earned {$commissionAmount} on Tenant #{$tenantId}");
    }

    public static function getDashboardStats(int $userId): array
    {
        $affiliate = self::getAffiliateByUserId($userId);
        if (!$affiliate) {
            throw new RuntimeException("Affiliate account profile not found.");
        }

        $affId = (int)$affiliate['id'];

        $signupsCount = (int)Database::fetchColumn(
            "SELECT COUNT(*) FROM tenants WHERE referred_by_affiliate_id = ?",
            [$affId]
        );

        $commissions = Database::query(
            "SELECT ac.id, ac.attribution_type, ac.is_renewal, ac.gross_amount, ac.commission_percent,
                    ac.commission_amount, ac.currency, ac.status, ac.payment_method, ac.payout_reference,
                    ac.paid_at, ac.created_at,
                    t.name AS customer_workspace,
                    p.name AS plan_name,
                    pc.code AS coupon_code
             FROM affiliate_commissions ac
             JOIN tenants t ON ac.referred_tenant_id = t.id
             LEFT JOIN plans p ON ac.plan_id = p.id
             LEFT JOIN promo_codes pc ON ac.promo_code_id = pc.id
             WHERE ac.affiliate_id = ?
             ORDER BY ac.id DESC
             LIMIT 100",
            [$affId]
        );

        $totalEarned = 0.0;
        $pendingPayout = 0.0;
        $paidPayout = 0.0;
        $paidConversions = 0;

        foreach ($commissions as $c) {
            if ($c['status'] === 'cancelled') {
                continue;
            }
            $amt = (float)$c['commission_amount'];
            $totalEarned += $amt;
            $paidConversions++;
            if ($c['status'] === 'paid') {
                $paidPayout += $amt;
            } else {
                $pendingPayout += $amt;
            }
        }

        $referredSignups = Database::query(
            "SELECT t.id, t.name AS workspace_name, t.created_at,
                    (SELECT p.name FROM tenant_subscriptions ts JOIN plans p ON ts.plan_id = p.id WHERE ts.tenant_id = t.id ORDER BY ts.id DESC LIMIT 1) AS current_plan
             FROM tenants t
             WHERE t.referred_by_affiliate_id = ?
             ORDER BY t.id DESC
             LIMIT 30",
            [$affId]
        );

        return [
            'affiliate' => $affiliate,
            'stats' => [
                'total_clicks' => (int)$affiliate['total_clicks'],
                'coupon_used_count' => $affiliate['coupon'] ? (int)$affiliate['coupon']['used_count'] : 0,
                'commission_percent' => (float)$affiliate['commission_percent'],
                'renewal_commission_enabled' => (bool)$affiliate['effective_renewal_enabled'],
                'signups_count' => $signupsCount,
                'conversions_count' => $paidConversions,
                'total_earned' => round($totalEarned, 2),
                'pending_payout' => round($pendingPayout, 2),
                'paid_payout' => round($paidPayout, 2),
            ],
            'commissions' => $commissions,
            'referred_signups' => $referredSignups,
        ];
    }

    public static function updatePayoutDetails(int $userId, string $payoutDetails): void
    {
        $affiliate = Database::fetchOne("SELECT id FROM affiliates WHERE user_id = ? LIMIT 1", [$userId]);
        if (!$affiliate) {
            throw new RuntimeException("Affiliate account profile not found.");
        }
        Database::execute(
            "UPDATE affiliates SET payout_details = ? WHERE id = ?",
            [trim($payoutDetails) !== '' ? trim($payoutDetails) : null, $affiliate['id']]
        );
    }

    public static function markCommissionPaid(int $commissionId, string $payoutRef = ''): array
    {
        $row = Database::fetchOne("SELECT * FROM affiliate_commissions WHERE id = ?", [$commissionId]);
        if (!$row) {
            throw new RuntimeException("Commission entry not found.");
        }
        if ($row['status'] === 'cancelled') {
            throw new RuntimeException("Cannot settle a cancelled commission.");
        }
        if ($row['status'] === 'paid') {
            throw new RuntimeException("This commission has already been marked as paid.");
        }

        Database::execute(
            "UPDATE affiliate_commissions SET status = 'paid', payout_reference = ?, paid_at = NOW() WHERE id = ?",
            [trim($payoutRef) !== '' ? trim($payoutRef) : 'Settled by Super Admin', $commissionId]
        );

        return Database::fetchOne("SELECT * FROM affiliate_commissions WHERE id = ?", [$commissionId]) ?: [];
    }

    /**
     * Generate & email a 6-digit password reset code strictly for active affiliate accounts.
     * Uses prefixed 'RXXXXXX' codes in email_verifications to prevent confusion with signup OTPs.
     */
    public static function requestPasswordReset(string $rawEmail): array
    {
        $email = trim(strtolower($rawEmail));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException("Please enter a valid email address.");
        }

        $genericMsg = "If an active affiliate partner account exists for {$email}, a 6-digit password reset code has been sent.";

        $user = Database::fetchOne(
            "SELECT u.id, u.name, u.email, u.status AS user_status, a.status AS aff_status
             FROM users u
             JOIN affiliates a ON a.user_id = u.id
             WHERE u.email = ? AND u.is_affiliate = 1
             LIMIT 1",
            [$email]
        );

        if (!$user || $user['user_status'] !== 'active' || $user['aff_status'] !== 'active') {
            // Return neutral message without enumerating non-existent or non-affiliate emails
            return ['message' => $genericMsg, 'dispatched' => false, 'simulated' => false];
        }

        $userId = (int)$user['id'];

        $recent = Database::fetchOne(
            "SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS seconds_ago
             FROM email_verifications
             WHERE user_id = ? AND otp_code LIKE 'R%'
             ORDER BY id DESC LIMIT 1",
            [$userId]
        );
        if ($recent && $recent['seconds_ago'] !== null && (int)$recent['seconds_ago'] < 60) {
            $wait = 60 - (int)$recent['seconds_ago'];
            throw new RuntimeException("Please wait {$wait} seconds before requesting another reset code.");
        }

        Database::execute("DELETE FROM email_verifications WHERE user_id = ? AND otp_code LIKE 'R%'", [$userId]);

        $otpCode = sprintf('%06d', random_int(100000, 999999));
        $storedCode = 'R' . $otpCode;
        $expiresAt = date('Y-m-d H:i:s', strtotime('+15 minutes'));

        Database::execute(
            "INSERT INTO email_verifications (user_id, email, otp_code, expires_at, attempts, created_at)
             VALUES (?, ?, ?, ?, 0, NOW())",
            [$userId, $email, $storedCode, $expiresAt]
        );

        $safeName = htmlspecialchars((string)$user['name'], ENT_QUOTES, 'UTF-8');
        $subject = "Affiliate Partner Password Reset Code";
        $contentHtml = "
            <h2 style='margin:0 0 12px;color:#0f172a;font-size:20px;'>Reset Your Affiliate Portal Password</h2>
            <p style='margin:0 0 16px;color:#475569;font-size:14px;line-height:1.6;'>
                Hello {$safeName}, we received a request to reset the password for your Affiliate Partner account. Use the 6-digit verification code below within 15 minutes:
            </p>
            <div style='margin:20px 0;padding:16px;background:#eef4ff;border:1px solid #bfdbfe;border-radius:12px;text-align:center;'>
                <span style='font-family:monospace;font-size:28px;font-weight:800;letter-spacing:6px;color:#0a3a80;'>{$otpCode}</span>
            </div>
            <p style='margin:0;color:#64748b;font-size:12px;line-height:1.5;'>
                If you did not request this password reset, you can safely ignore this email.
            </p>
        ";

        $smtp = MailService::getSmtpSettings();
        $html = MailService::renderEmailWrapper($subject, "Your 6-digit Affiliate password reset code is {$otpCode}", $contentHtml, [
            'app_name' => $smtp['from_name'] ?? 'FilterFunnel',
            'support_email' => $smtp['reply_to'] ?? 'support@filterfunnel.in',
        ]);
        $text = "Hello {$user['name']},\n\nYour Affiliate Partner password reset code is: {$otpCode}\nThis code expires in 15 minutes.\n";

        $mailRes = MailService::sendRaw($email, (string)$user['name'], $subject, $html, $text);
        Logger::info("Affiliate password reset OTP generated for user #{$userId} ({$email})");

        return [
            'message' => $genericMsg,
            'dispatched' => true,
            'simulated' => !empty($mailRes['simulated']),
        ];
    }

    /**
     * Verify 6-digit reset OTP and update affiliate partner password.
     */
    public static function completePasswordReset(string $rawEmail, string $rawOtp, string $newPassword): void
    {
        $email = trim(strtolower($rawEmail));
        $otp = preg_replace('/\s+/', '', trim($rawOtp));

        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException("Please enter a valid email address.");
        }
        if (!preg_match('/^\d{6}$/', $otp)) {
            throw new RuntimeException("Please enter the 6-digit reset code sent to your email.");
        }
        if (strlen($newPassword) < 8) {
            throw new RuntimeException("New password must be at least 8 characters long.");
        }

        $user = Database::fetchOne(
            "SELECT u.id, u.status AS user_status, a.status AS aff_status
             FROM users u
             JOIN affiliates a ON a.user_id = u.id
             WHERE u.email = ? AND u.is_affiliate = 1
             LIMIT 1",
            [$email]
        );
        if (!$user || $user['user_status'] !== 'active' || $user['aff_status'] !== 'active') {
            throw new RuntimeException("Invalid or expired password reset code.");
        }

        $userId = (int)$user['id'];
        $record = Database::fetchOne(
            "SELECT * FROM email_verifications WHERE user_id = ? AND otp_code LIKE 'R%' ORDER BY id DESC LIMIT 1",
            [$userId]
        );
        if (!$record) {
            throw new RuntimeException("No active password reset request found. Please request a new code.");
        }

        if ((int)$record['attempts'] >= 5) {
            Database::execute("DELETE FROM email_verifications WHERE id = ?", [$record['id']]);
            throw new RuntimeException("Too many invalid attempts. Please request a fresh reset code.");
        }

        if (strtotime((string)$record['expires_at']) < time()) {
            Database::execute("DELETE FROM email_verifications WHERE id = ?", [$record['id']]);
            throw new RuntimeException("Reset code has expired. Please request a new code.");
        }

        if (!hash_equals((string)$record['otp_code'], 'R' . $otp)) {
            Database::execute("UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?", [$record['id']]);
            $remaining = 5 - ((int)$record['attempts'] + 1);
            throw new RuntimeException("Invalid reset code. {$remaining} attempts remaining.");
        }

        $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
        Database::execute("UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?", [$passwordHash, $userId]);
        Database::execute("DELETE FROM email_verifications WHERE user_id = ? AND otp_code LIKE 'R%'", [$userId]);
        Database::execute("DELETE FROM login_attempts WHERE email = ?", [$email]);

        Logger::info("Affiliate partner password reset completed for user #{$userId} ({$email})");
    }

    /**
     * Allow an authenticated affiliate partner to update their name and/or email ID.
     * Changing email requires verifying current_password to protect account ownership.
     */
    public static function updateSelfProfile(int $userId, array $data): array
    {
        $user = Database::fetchOne(
            "SELECT u.id, u.name, u.email, u.password_hash, u.is_affiliate, a.id AS aff_id
             FROM users u
             JOIN affiliates a ON a.user_id = u.id
             WHERE u.id = ? AND u.is_affiliate = 1
             LIMIT 1",
            [$userId]
        );
        if (!$user) {
            throw new RuntimeException("Affiliate partner profile not found.");
        }

        $name = trim((string)($data['name'] ?? ''));
        $email = trim(strtolower((string)($data['email'] ?? '')));
        $currentPassword = (string)($data['current_password'] ?? '');

        if ($name === '') {
            throw new RuntimeException("Name cannot be empty.");
        }
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException("Please enter a valid email address.");
        }

        $emailChanged = ($email !== strtolower((string)$user['email']));
        if ($emailChanged) {
            if ($currentPassword === '' || !password_verify($currentPassword, (string)$user['password_hash'])) {
                throw new RuntimeException("Please enter your current password to change your email address.");
            }
            $dup = Database::fetchOne("SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1", [$email, $userId]);
            if ($dup) {
                throw new RuntimeException("This email address is already registered with another account.");
            }
        }

        Database::execute(
            "UPDATE users SET name = ?, email = ?, updated_at = NOW() WHERE id = ?",
            [$name, $email, $userId]
        );

        $freshUser = Database::fetchOne(
            "SELECT id, name, email, avatar_url, is_platform_admin, is_affiliate, status, email_verified_at, created_at FROM users WHERE id = ?",
            [$userId]
        );
        if ($freshUser) {
            \App\Core\Session::set('user', $freshUser);
        }

        Logger::info("Affiliate partner #{$userId} updated self profile (emailChanged=" . ($emailChanged ? 'yes' : 'no') . ")");
        return [
            'user' => $freshUser ?: ['id' => $userId, 'name' => $name, 'email' => $email],
            'affiliate' => self::getAffiliateByUserId($userId),
        ];
    }

    /**
     * Allow an authenticated affiliate partner to change their password using current password.
     */
    public static function updateSelfPassword(int $userId, string $currentPassword, string $newPassword, string $confirmPassword = ''): void
    {
        $user = Database::fetchOne(
            "SELECT u.id, u.password_hash
             FROM users u
             JOIN affiliates a ON a.user_id = u.id
             WHERE u.id = ? AND u.is_affiliate = 1
             LIMIT 1",
            [$userId]
        );
        if (!$user) {
            throw new RuntimeException("Affiliate partner profile not found.");
        }

        if ($currentPassword === '' || !password_verify($currentPassword, (string)$user['password_hash'])) {
            throw new RuntimeException("Current password is incorrect.");
        }
        if (strlen($newPassword) < 8) {
            throw new RuntimeException("New password must be at least 8 characters long.");
        }
        if ($confirmPassword !== '' && $newPassword !== $confirmPassword) {
            throw new RuntimeException("New password and confirmation do not match.");
        }

        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        Database::execute("UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?", [$hash, $userId]);
        Logger::info("Affiliate partner #{$userId} changed own password.");
    }
}
