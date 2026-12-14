<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Logger;
use RuntimeException;

class PromoCodeService
{
    public static function normalizeCode(string $code): string
    {
        $clean = strtoupper(trim($code));
        return preg_replace('/[^A-Z0-9_-]/', '', $clean) ?: '';
    }

    public static function enrichRow(array $row): array
    {
        $expiresRaw = trim((string)($row['expires_at'] ?? ''));
        $expiresTs = $expiresRaw !== '' ? strtotime($expiresRaw . ' UTC') : false;
        $isExpired = ($expiresTs !== false && $expiresTs <= time());
        $maxUses = ($row['max_uses'] !== null && (int)$row['max_uses'] > 0) ? (int)$row['max_uses'] : null;
        $usedCount = (int)($row['used_count'] ?? 0);

        $row['discount_value'] = (float)($row['discount_value'] ?? 0);
        $row['max_uses'] = $maxUses;
        $row['used_count'] = $usedCount;
        $row['remaining_uses'] = $maxUses !== null ? max(0, $maxUses - $usedCount) : null;
        $row['expires_at_iso'] = $expiresTs !== false ? gmdate('Y-m-d\TH:i:s\Z', $expiresTs) : null;
        $row['is_expired'] = $isExpired;
        $row['is_exhausted'] = ($maxUses !== null && $usedCount >= $maxUses);

        return $row;
    }

    public static function listAll(): array
    {
        $rows = Database::query(
            "SELECT pc.*, p.name AS plan_name, p.slug AS plan_slug
             FROM promo_codes pc
             LEFT JOIN plans p ON pc.plan_id = p.id
             ORDER BY pc.id DESC"
        );
        return array_map(static fn(array $r) => self::enrichRow($r), $rows);
    }

    public static function create(array $data, int $adminUserId): array
    {
        $code = self::normalizeCode((string)($data['code'] ?? ''));
        if (strlen($code) < 2 || strlen($code) > 60) {
            throw new RuntimeException("Promo code must be 2 to 60 characters (letters, numbers, hyphens, underscores).");
        }

        $exists = Database::fetchOne("SELECT id FROM promo_codes WHERE code = ?", [$code]);
        if ($exists) {
            throw new RuntimeException("Promo code '{$code}' already exists.");
        }

        $discountType = (string)($data['discount_type'] ?? 'percentage');
        if (!in_array($discountType, ['percentage', 'fixed'], true)) {
            throw new RuntimeException("Invalid discount type. Choose percentage or fixed.");
        }

        $discountValue = round((float)($data['discount_value'] ?? 0), 2);
        if ($discountValue <= 0) {
            throw new RuntimeException("Discount value must be greater than 0.");
        }
        if ($discountType === 'percentage' && $discountValue > 100) {
            throw new RuntimeException("Percentage discount cannot exceed 100%.");
        }

        $rawPlanId = $data['plan_id'] ?? null;
        $planId = ($rawPlanId !== null && $rawPlanId !== '' && (int)$rawPlanId > 0) ? (int)$rawPlanId : null;
        if ($planId !== null) {
            $plan = Database::fetchOne("SELECT id FROM plans WHERE id = ?", [$planId]);
            if (!$plan) {
                throw new RuntimeException("Selected target plan does not exist.");
            }
        }

        $rawMaxUses = $data['max_uses'] ?? null;
        $maxUses = ($rawMaxUses !== null && $rawMaxUses !== '' && (int)$rawMaxUses > 0) ? (int)$rawMaxUses : null;

        $rawDurationMin = $data['duration_minutes'] ?? null;
        $durationMin = ($rawDurationMin !== null && $rawDurationMin !== '' && (int)$rawDurationMin > 0) ? (int)$rawDurationMin : null;
        $expiresAt = SubscriptionService::normalizeOfferExpiresAt($data['expires_at'] ?? null, $durationMin);

        $description = trim((string)($data['description'] ?? ''));
        $isActive = isset($data['is_active']) ? (!empty($data['is_active']) ? 1 : 0) : 1;

        Database::execute(
            "INSERT INTO promo_codes (code, description, discount_type, discount_value, plan_id, max_uses, expires_at, is_active, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                $code,
                $description !== '' ? mb_substr($description, 0, 255) : null,
                $discountType,
                $discountValue,
                $planId,
                $maxUses,
                $expiresAt,
                $isActive,
                $adminUserId,
            ]
        );

        $id = (int)Database::lastInsertId();
        $row = Database::fetchOne(
            "SELECT pc.*, p.name AS plan_name, p.slug AS plan_slug FROM promo_codes pc LEFT JOIN plans p ON pc.plan_id = p.id WHERE pc.id = ?",
            [$id]
        );
        return $row ? self::enrichRow($row) : ['id' => $id, 'code' => $code];
    }

    public static function update(int $id, array $data): array
    {
        $existing = Database::fetchOne("SELECT * FROM promo_codes WHERE id = ?", [$id]);
        if (!$existing) {
            throw new RuntimeException("Promo code not found.");
        }

        $code = self::normalizeCode((string)($data['code'] ?? $existing['code']));
        if (strlen($code) < 2 || strlen($code) > 60) {
            throw new RuntimeException("Promo code must be 2 to 60 characters.");
        }

        $dup = Database::fetchOne("SELECT id FROM promo_codes WHERE code = ? AND id != ?", [$code, $id]);
        if ($dup) {
            throw new RuntimeException("Another promo code already uses '{$code}'.");
        }

        $discountType = (string)($data['discount_type'] ?? $existing['discount_type']);
        if (!in_array($discountType, ['percentage', 'fixed'], true)) {
            throw new RuntimeException("Invalid discount type.");
        }

        $discountValue = round((float)($data['discount_value'] ?? $existing['discount_value']), 2);
        if ($discountValue <= 0) {
            throw new RuntimeException("Discount value must be greater than 0.");
        }
        if ($discountType === 'percentage' && $discountValue > 100) {
            throw new RuntimeException("Percentage discount cannot exceed 100%.");
        }

        $rawPlanId = $data['plan_id'] ?? null;
        $planId = ($rawPlanId !== null && $rawPlanId !== '' && (int)$rawPlanId > 0) ? (int)$rawPlanId : null;
        if ($planId !== null) {
            $plan = Database::fetchOne("SELECT id FROM plans WHERE id = ?", [$planId]);
            if (!$plan) {
                throw new RuntimeException("Selected target plan does not exist.");
            }
        }

        $rawMaxUses = $data['max_uses'] ?? null;
        $maxUses = ($rawMaxUses !== null && $rawMaxUses !== '' && (int)$rawMaxUses > 0) ? (int)$rawMaxUses : null;

        $rawDurationMin = $data['duration_minutes'] ?? null;
        $durationMin = ($rawDurationMin !== null && $rawDurationMin !== '' && (int)$rawDurationMin > 0) ? (int)$rawDurationMin : null;
        $expiresAt = SubscriptionService::normalizeOfferExpiresAt($data['expires_at'] ?? null, $durationMin);

        $description = trim((string)($data['description'] ?? ''));
        $isActive = isset($data['is_active']) ? (!empty($data['is_active']) ? 1 : 0) : (int)$existing['is_active'];

        Database::execute(
            "UPDATE promo_codes
             SET code = ?, description = ?, discount_type = ?, discount_value = ?, plan_id = ?, max_uses = ?, expires_at = ?, is_active = ?
             WHERE id = ?",
            [
                $code,
                $description !== '' ? mb_substr($description, 0, 255) : null,
                $discountType,
                $discountValue,
                $planId,
                $maxUses,
                $expiresAt,
                $isActive,
                $id,
            ]
        );

        $row = Database::fetchOne(
            "SELECT pc.*, p.name AS plan_name, p.slug AS plan_slug FROM promo_codes pc LEFT JOIN plans p ON pc.plan_id = p.id WHERE pc.id = ?",
            [$id]
        );
        return $row ? self::enrichRow($row) : ['id' => $id, 'code' => $code];
    }

    /**
     * Validate a promo code against a specific plan and workspace tenant and compute discount amounts.
     */
    public static function validateAndCalculate(string $rawCode, array $plan, int $tenantId): array
    {
        $code = self::normalizeCode($rawCode);
        if ($code === '') {
            throw new RuntimeException("Please enter a promo code.");
        }

        $promo = Database::fetchOne(
            "SELECT pc.*, p.name AS plan_name
             FROM promo_codes pc
             LEFT JOIN plans p ON pc.plan_id = p.id
             WHERE pc.code = ?
             LIMIT 1",
            [$code]
        );
        if (!$promo) {
            throw new RuntimeException("Promo code '{$code}' is invalid.");
        }
        if (empty($promo['is_active'])) {
            throw new RuntimeException("Promo code '{$code}' is currently paused or inactive.");
        }

        $expiresRaw = trim((string)($promo['expires_at'] ?? ''));
        if ($expiresRaw !== '') {
            $expiresTs = strtotime($expiresRaw . ' UTC');
            if ($expiresTs !== false && $expiresTs <= time()) {
                throw new RuntimeException("Promo code '{$code}' has expired.");
            }
        }

        if (!empty($promo['plan_id']) && (int)$promo['plan_id'] !== (int)($plan['id'] ?? 0)) {
            $restrictedName = $promo['plan_name'] ?: 'another plan';
            throw new RuntimeException("Promo code '{$code}' is only valid for the '{$restrictedName}' plan.");
        }

        $maxUses = ($promo['max_uses'] !== null && (int)$promo['max_uses'] > 0) ? (int)$promo['max_uses'] : null;
        if ($maxUses !== null) {
            $actualUsed = (int)Database::fetchColumn(
                "SELECT COUNT(*) FROM promo_code_redemptions WHERE promo_code_id = ?",
                [(int)$promo['id']]
            );
            $effectiveUsed = max((int)($promo['used_count'] ?? 0), $actualUsed);
            if ($effectiveUsed >= $maxUses) {
                throw new RuntimeException("Promo code '{$code}' has reached its maximum account redemption limit.");
            }
        }

        $alreadyUsedByTenant = Database::fetchOne(
            "SELECT id FROM promo_code_redemptions WHERE promo_code_id = ? AND tenant_id = ? LIMIT 1",
            [(int)$promo['id'], $tenantId]
        );
        if ($alreadyUsedByTenant) {
            throw new RuntimeException("Your workspace has already used promo code '{$code}'.");
        }

        $basePrice = round(SubscriptionService::getEffectivePlanPrice($plan), 2);
        if ($basePrice <= 0) {
            throw new RuntimeException("Promo codes can only be applied to paid plans.");
        }

        $discountType = (string)$promo['discount_type'];
        $discountValue = round((float)$promo['discount_value'], 2);

        if ($discountType === 'percentage') {
            $pct = min(100.0, max(0.0, $discountValue));
            $discountAmount = round($basePrice * ($pct / 100.0), 2);
        } else {
            $discountAmount = round(min($basePrice, max(0.0, $discountValue)), 2);
        }

        $finalAmount = round(max(0.0, $basePrice - $discountAmount), 2);

        return [
            'promo_code_id' => (int)$promo['id'],
            'code' => $promo['code'],
            'description' => $promo['description'] ?? null,
            'discount_type' => $discountType,
            'discount_value' => $discountValue,
            'original_amount' => $basePrice,
            'discount_amount' => $discountAmount,
            'final_amount' => $finalAmount,
        ];
    }

    /**
     * Record redemption idempotently after a payment succeeds or Super Admin approves.
     */
    public static function recordRedemption(
        int $promoCodeId,
        int $tenantId,
        int $userId,
        int $planId,
        float $originalAmount,
        float $discountAmount,
        float $finalAmount,
        string $paymentMethod = 'manual',
        string $transactionRef = ''
    ): void {
        if ($promoCodeId <= 0 || $tenantId <= 0) {
            return;
        }

        $existing = Database::fetchOne(
            "SELECT id FROM promo_code_redemptions WHERE promo_code_id = ? AND tenant_id = ? LIMIT 1",
            [$promoCodeId, $tenantId]
        );
        if ($existing) {
            return;
        }

        Database::execute(
            "INSERT INTO promo_code_redemptions
             (promo_code_id, tenant_id, user_id, plan_id, original_amount, discount_amount, final_amount, payment_method, transaction_reference, redeemed_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
            [
                $promoCodeId,
                $tenantId,
                $userId,
                $planId,
                round($originalAmount, 2),
                round($discountAmount, 2),
                round($finalAmount, 2),
                $paymentMethod,
                $transactionRef ?: null,
            ]
        );

        Database::execute(
            "UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?",
            [$promoCodeId]
        );

        Logger::info("Promo #{$promoCodeId} redeemed by Tenant #{$tenantId} (Discount: {$discountAmount}, Final: {$finalAmount})");
    }
}
