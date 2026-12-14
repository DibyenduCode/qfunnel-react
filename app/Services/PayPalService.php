<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Logger;
use RuntimeException;

class PayPalService
{
    public const SANDBOX_URL = 'https://api-m.sandbox.paypal.com';
    public const LIVE_URL = 'https://api-m.paypal.com';

    public static function getConfig(): array
    {
        $gateways = PlatformSettingService::getPaymentGateways();
        return $gateways['paypal'] ?? [
            'enabled' => false,
            'mode' => 'sandbox',
            'client_id' => '',
            'client_secret' => '',
        ];
    }

    public static function getBaseUrl(?string $mode = null): string
    {
        if ($mode === null) {
            $cfg = self::getConfig();
            $mode = $cfg['mode'] ?? 'sandbox';
        }
        return strtolower($mode) === 'live' ? self::LIVE_URL : self::SANDBOX_URL;
    }

    private static function getAccessToken(array $cfg): string
    {
        $clientId = trim((string)($cfg['client_id'] ?? ''));
        $clientSecret = trim((string)($cfg['client_secret'] ?? ''));
        if (empty($clientId) || empty($clientSecret)) {
            throw new RuntimeException("PayPal Client ID and Secret are not configured.");
        }

        $baseUrl = self::getBaseUrl($cfg['mode'] ?? 'sandbox');
        $ch = curl_init($baseUrl . '/v1/oauth2/token');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => 'grant_type=client_credentials',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_USERPWD => "{$clientId}:{$clientSecret}",
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);

        $res = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $decoded = json_decode((string)$res, true);
        if ($res === false || $httpCode >= 400 || empty($decoded['access_token'])) {
            Logger::error("PayPal OAuth failed: " . (string)$res);
            throw new RuntimeException("PayPal authentication failed. Check Client ID and Secret.");
        }

        return $decoded['access_token'];
    }

    public static function createOrder(int $tenantId, array $plan, string $returnUrl, string $cancelUrl, ?array $promoQuote = null): array
    {
        $cfg = self::getConfig();
        if (empty($cfg['enabled'])) {
            throw new RuntimeException("PayPal payment gateway is currently disabled.");
        }

        $token = self::getAccessToken($cfg);
        $baseUrl = self::getBaseUrl($cfg['mode'] ?? 'sandbox');
        $planId = (int)$plan['id'];
        $rawAmount = $promoQuote ? round((float)$promoQuote['final_amount'], 2) : round(SubscriptionService::getEffectivePlanPrice($plan), 2);
        $amount = number_format($rawAmount, 2, '.', '');
        $currency = strtoupper(PlatformSettingService::getDefaultCurrency() ?: 'USD');

        $customId = $promoQuote
            ? "{$tenantId}:{$planId}:{$promoQuote['promo_code_id']}:{$promoQuote['discount_amount']}:{$promoQuote['code']}"
            : "{$tenantId}:{$planId}";

        $payload = json_encode([
            'intent' => 'CAPTURE',
            'purchase_units' => [[
                'reference_id' => "t{$tenantId}_p{$planId}",
                'custom_id' => $customId,
                'description' => ($plan['name'] ?? 'Plan') . ' Subscription',
                'amount' => [
                    'currency_code' => $currency,
                    'value' => $amount,
                ],
            ]],
            'application_context' => [
                'return_url' => $returnUrl,
                'cancel_url' => $cancelUrl,
                'user_action' => 'PAY_NOW',
            ],
        ]);

        $ch = curl_init($baseUrl . '/v2/checkout/orders');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $payload,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $token,
                'Content-Type: application/json',
            ],
        ]);

        $res = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $decoded = json_decode((string)$res, true);
        if ($res === false || $httpCode >= 400 || empty($decoded['id'])) {
            $errMsg = $decoded['message'] ?? "PayPal order creation failed (HTTP {$httpCode}).";
            Logger::error("PayPal order error: " . (string)$res);
            throw new RuntimeException($errMsg);
        }

        $approveUrl = null;
        foreach ($decoded['links'] ?? [] as $link) {
            if (($link['rel'] ?? '') === 'approve') {
                $approveUrl = $link['href'];
                break;
            }
        }

        if (!$approveUrl) {
            throw new RuntimeException("PayPal did not return an approval redirect URL.");
        }

        return [
            'order_id' => $decoded['id'],
            'approve_url' => $approveUrl,
            'amount' => (float)$amount,
            'currency' => $currency,
            'plan_id' => $planId,
            'plan_name' => $plan['name'],
        ];
    }

    public static function captureAndActivate(int $tenantId, int $planId, string $orderId, int $userId): array
    {
        $cfg = self::getConfig();
        $token = self::getAccessToken($cfg);
        $baseUrl = self::getBaseUrl($cfg['mode'] ?? 'sandbox');

        $ch = curl_init($baseUrl . '/v2/checkout/orders/' . urlencode($orderId) . '/capture');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => '{}',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $token,
                'Content-Type: application/json',
            ],
        ]);

        $res = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $decoded = json_decode((string)$res, true);
        if ($res === false || $httpCode >= 400) {
            $errMsg = $decoded['message'] ?? "PayPal capture verification failed (HTTP {$httpCode}).";
            throw new RuntimeException($errMsg);
        }

        if (strtoupper((string)($decoded['status'] ?? '')) !== 'COMPLETED') {
            throw new RuntimeException("PayPal payment was not completed (status: " . ($decoded['status'] ?? 'unknown') . ").");
        }

        $plan = Database::fetchOne("SELECT * FROM plans WHERE id = ?", [$planId]);
        if (!$plan) {
            throw new RuntimeException("Associated subscription plan not found.");
        }

        $existingInvoice = Database::fetchOne(
            "SELECT id, invoice_number FROM tenant_invoices WHERE transaction_reference = ?",
            [$orderId]
        );

        $captureUnit = $decoded['purchase_units'][0]['payments']['captures'][0]['amount'] ?? null;
        $amount = $captureUnit ? (float)$captureUnit['value'] : (float)$plan['price'];
        $currency = $captureUnit ? strtoupper((string)$captureUnit['currency_code']) : strtoupper(PlatformSettingService::getDefaultCurrency());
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
            SubscriptionService::assignPlan($tenantId, $planId, 30, $userId, 'PayPal Order: ' . $orderId);
            Database::execute(
                "UPDATE tenant_subscriptions SET provider = 'paypal', provider_subscription_id = ? WHERE tenant_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1",
                [$orderId, $tenantId]
            );

            $invoiceNumber = 'INV-' . date('Y') . '-' . str_pad((string)$tenantId, 4, '0', STR_PAD_LEFT) . '-' . strtoupper(bin2hex(random_bytes(2)));
            $customParts = explode(':', (string)($decoded['purchase_units'][0]['payments']['captures'][0]['custom_id'] ?? $decoded['purchase_units'][0]['custom_id'] ?? ''));
            $promoCodeId = (int)($customParts[2] ?? 0);
            $discountAmount = round((float)($customParts[3] ?? 0), 2);
            $promoCodeStr = !empty($customParts[4]) ? (string)$customParts[4] : null;

            Database::execute(
                "INSERT INTO tenant_invoices 
                 (tenant_id, invoice_number, amount, currency, promo_code, discount_amount, status, billing_interval, period_start, period_end, payment_method, transaction_reference, notes, paid_at) 
                 VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, 'paypal', ?, 'Online PayPal Checkout Payment', NOW())",
                [$tenantId, $invoiceNumber, $amount, $currency, $promoCodeStr, $discountAmount, $interval, $periodStart, $periodEnd, $orderId]
            );
            $invoiceId = (int)Database::lastInsertId();

            if ($promoCodeId > 0) {
                PromoCodeService::recordRedemption($promoCodeId, $tenantId, $userId, $planId, $amount + $discountAmount, $discountAmount, $amount, 'paypal', $orderId);
            }

            try {
                AffiliateService::recordCommissionForPayment([
                    'tenant_id' => $tenantId,
                    'user_id' => $userId,
                    'plan_id' => $planId,
                    'promo_code_id' => $promoCodeId > 0 ? $promoCodeId : null,
                    'invoice_id' => $invoiceId,
                    'payment_method' => 'paypal',
                    'gross_amount' => $amount,
                    'currency' => $currency,
                ]);
            } catch (\Throwable $e) {
                Logger::error("Affiliate commission recording failed (PayPal): " . $e->getMessage());
            }

            $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
            if ($tenant && $tenant['status'] === 'suspended') {
                SubscriptionService::unsuspendWorkspace($tenantId, $periodEnd . ' 23:59:59', $userId);
            }

            AuditLogService::log($tenantId, $userId, 'paypal_payment_success', 'tenant_invoices', null, [
                'order_id' => $orderId,
                'amount' => $amount,
                'plan_name' => $plan['name'],
            ]);
        }

        return [
            'success' => true,
            'order_id' => $orderId,
            'plan_name' => $plan['name'],
            'invoice_number' => $invoiceNumber,
            'amount' => $amount,
            'status' => 'PAID',
        ];
    }
}
