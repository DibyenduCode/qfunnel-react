<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Logger;
use RuntimeException;

class RazorpayService
{
    public const API_BASE = 'https://api.razorpay.com/v1';

    public static function getConfig(): array
    {
        $gateways = PlatformSettingService::getPaymentGateways();
        return $gateways['razorpay'] ?? [
            'enabled' => false,
            'key_id' => '',
            'key_secret' => '',
        ];
    }

    public static function createOrder(int $tenantId, array $user, array $plan, ?array $promoQuote = null): array
    {
        $cfg = self::getConfig();
        if (empty($cfg['enabled'])) {
            throw new RuntimeException("Razorpay payment gateway is currently disabled.");
        }
        $keyId = trim((string)($cfg['key_id'] ?? ''));
        $keySecret = trim((string)($cfg['key_secret'] ?? ''));
        if (empty($keyId) || empty($keySecret)) {
            throw new RuntimeException("Razorpay API credentials are not configured.");
        }

        $planId = (int)$plan['id'];
        $amount = $promoQuote ? round((float)$promoQuote['final_amount'], 2) : round(SubscriptionService::getEffectivePlanPrice($plan), 2);
        $currency = strtoupper(PlatformSettingService::getDefaultCurrency() ?: 'INR');
        $amountSubunits = (int)round($amount * 100);
        $receipt = "rzp_t{$tenantId}_p{$planId}_" . time();

        $payload = json_encode([
            'amount' => $amountSubunits,
            'currency' => $currency,
            'receipt' => $receipt,
            'notes' => [
                'tenant_id' => (string)$tenantId,
                'plan_id' => (string)$planId,
                'user_id' => (string)($user['id'] ?? 0),
                'promo_code_id' => $promoQuote ? (string)$promoQuote['promo_code_id'] : '0',
                'promo_code' => $promoQuote ? (string)$promoQuote['code'] : '',
                'discount_amount' => $promoQuote ? (string)$promoQuote['discount_amount'] : '0',
            ],
        ]);

        $ch = curl_init(self::API_BASE . '/orders');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_USERPWD => "{$keyId}:{$keySecret}",
            CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($response === false) {
            throw new RuntimeException("Failed to connect to Razorpay API: " . $curlError);
        }

        $decoded = json_decode($response, true);
        if ($httpCode >= 400 || empty($decoded['id'])) {
            $errMsg = $decoded['error']['description'] ?? "Razorpay order creation failed (HTTP {$httpCode}).";
            Logger::error("Razorpay order rejected: " . $response);
            throw new RuntimeException($errMsg);
        }

        return [
            'order_id' => $decoded['id'],
            'key_id' => $keyId,
            'amount' => $amount,
            'amount_subunits' => $amountSubunits,
            'currency' => $currency,
            'plan_id' => $planId,
            'plan_name' => $plan['name'],
            'prefill' => [
                'name' => $user['name'] ?? '',
                'email' => $user['email'] ?? '',
            ],
        ];
    }

    public static function verifyAndActivate(int $tenantId, int $planId, string $orderId, string $paymentId, string $signature, int $userId): array
    {
        $cfg = self::getConfig();
        $keyId = trim((string)($cfg['key_id'] ?? ''));
        $keySecret = trim((string)($cfg['key_secret'] ?? ''));
        if (empty($keyId) || empty($keySecret)) {
            throw new RuntimeException("Razorpay API credentials are not configured.");
        }

        $expectedSig = hash_hmac('sha256', "{$orderId}|{$paymentId}", $keySecret);
        if (!hash_equals($expectedSig, $signature)) {
            throw new RuntimeException("Razorpay payment signature verification failed.");
        }

        // Also verify server-side with Razorpay API that order/payment is actually paid/captured
        $ch = curl_init(self::API_BASE . '/orders/' . urlencode($orderId));
        curl_setopt_array($ch, [
            CURLOPT_HTTPGET => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_USERPWD => "{$keyId}:{$keySecret}",
        ]);
        $res = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($res === false || $httpCode >= 400) {
            throw new RuntimeException("Unable to verify Razorpay order status with server.");
        }

        $orderData = json_decode($res, true);
        if (($orderData['status'] ?? '') !== 'paid') {
            throw new RuntimeException("Razorpay order is not marked paid yet (status: " . ($orderData['status'] ?? 'unknown') . ").");
        }

        $plan = Database::fetchOne("SELECT * FROM plans WHERE id = ?", [$planId]);
        if (!$plan) {
            throw new RuntimeException("Associated subscription plan not found.");
        }

        $existingInvoice = Database::fetchOne(
            "SELECT id, invoice_number FROM tenant_invoices WHERE transaction_reference = ?",
            [$paymentId]
        );

        $amount = isset($orderData['amount']) ? ((float)$orderData['amount'] / 100.0) : (float)$plan['price'];
        $currency = strtoupper((string)($orderData['currency'] ?? 'INR'));
        $interval = (string)($plan['billing_interval'] ?? ($plan['billing_cycle'] ?? 'monthly'));

        $periodStart = date('Y-m-d');
        $periodEnd = match ($interval) {
            'lifetime' => '2099-12-31',
            'yearly' => date('Y-m-d', strtotime('+1 year')),
            'semi_annual' => date('Y-m-d', strtotime('+6 months')),
            'quarterly' => date('Y-m-d', strtotime('+3 months')),
            default => date('Y-m-d', strtotime('+1 month')),
        };

        $invoiceNumber = $existingInvoice['invoice_number'] ?? null;
        if (!$existingInvoice) {
            SubscriptionService::assignPlan($tenantId, $planId, 30, $userId, 'Razorpay Payment: ' . $paymentId);
            Database::execute(
                "UPDATE tenant_subscriptions SET provider = 'razorpay', provider_subscription_id = ? WHERE tenant_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1",
                [$paymentId, $tenantId]
            );

            $invoiceNumber = 'INV-' . date('Y') . '-' . str_pad((string)$tenantId, 4, '0', STR_PAD_LEFT) . '-' . strtoupper(bin2hex(random_bytes(2)));
            $notesMeta = $orderData['notes'] ?? [];
            $promoCodeId = (int)($notesMeta['promo_code_id'] ?? 0);
            $promoCodeStr = !empty($notesMeta['promo_code']) ? (string)$notesMeta['promo_code'] : null;
            $discountAmount = round((float)($notesMeta['discount_amount'] ?? 0), 2);

            Database::execute(
                "INSERT INTO tenant_invoices 
                 (tenant_id, invoice_number, amount, currency, promo_code, discount_amount, status, billing_interval, period_start, period_end, payment_method, transaction_reference, notes, paid_at) 
                 VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, 'razorpay', ?, ?, NOW())",
                [$tenantId, $invoiceNumber, $amount, $currency, $promoCodeStr, $discountAmount, $interval, $periodStart, $periodEnd, $paymentId, "Razorpay Order: {$orderId}"]
            );
            $invoiceId = (int)Database::lastInsertId();

            if ($promoCodeId > 0) {
                PromoCodeService::recordRedemption($promoCodeId, $tenantId, $userId, $planId, $amount + $discountAmount, $discountAmount, $amount, 'razorpay', $paymentId);
            }

            try {
                AffiliateService::recordCommissionForPayment([
                    'tenant_id' => $tenantId,
                    'user_id' => $userId,
                    'plan_id' => $planId,
                    'promo_code_id' => $promoCodeId > 0 ? $promoCodeId : null,
                    'invoice_id' => $invoiceId,
                    'payment_method' => 'razorpay',
                    'gross_amount' => $amount,
                    'currency' => $currency,
                ]);
            } catch (\Throwable $e) {
                Logger::error("Affiliate commission recording failed (Razorpay): " . $e->getMessage());
            }

            $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
            if ($tenant && $tenant['status'] === 'suspended') {
                SubscriptionService::unsuspendWorkspace($tenantId, $periodEnd . ' 23:59:59', $userId);
            }

            AuditLogService::log($tenantId, $userId, 'razorpay_payment_success', 'tenant_invoices', null, [
                'order_id' => $orderId,
                'payment_id' => $paymentId,
                'amount' => $amount,
                'plan_name' => $plan['name'],
            ]);
        }

        return [
            'success' => true,
            'order_id' => $orderId,
            'payment_id' => $paymentId,
            'plan_name' => $plan['name'],
            'invoice_number' => $invoiceNumber,
            'amount' => $amount,
            'status' => 'PAID',
        ];
    }
}
