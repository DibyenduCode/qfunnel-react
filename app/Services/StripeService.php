<?php

namespace App\Services;

use App\Core\Database;
use App\Core\Logger;
use RuntimeException;

class StripeService
{
    public const API_BASE = 'https://api.stripe.com/v1';

    public static function getConfig(): array
    {
        $gateways = PlatformSettingService::getPaymentGateways();
        return $gateways['stripe'] ?? [
            'enabled' => false,
            'mode' => 'test',
            'publishable_key' => '',
            'secret_key' => '',
            'webhook_secret' => '',
        ];
    }

    public static function isConfigured(): bool
    {
        $cfg = self::getConfig();
        return !empty($cfg['enabled']) && !empty($cfg['publishable_key']) && !empty($cfg['secret_key']);
    }

    /**
     * Create a Stripe Checkout Session via REST API v1.
     */
    public static function createCheckoutSession(int $tenantId, array $user, array $plan, string $successUrl, string $cancelUrl, ?array $promoQuote = null): array
    {
        $cfg = self::getConfig();
        if (empty($cfg['enabled'])) {
            throw new RuntimeException("Stripe payment gateway is currently disabled.");
        }
        $secretKey = trim((string)($cfg['secret_key'] ?? ''));
        if (empty($secretKey)) {
            throw new RuntimeException("Stripe Secret Key is not configured.");
        }

        $planId = (int)$plan['id'];
        $amount = $promoQuote ? round((float)$promoQuote['final_amount'], 2) : round(SubscriptionService::getEffectivePlanPrice($plan), 2);
        $currency = strtolower(PlatformSettingService::getDefaultCurrency() ?: 'inr');
        $unitAmount = (int)round($amount * 100);

        $postFields = http_build_query([
            'mode' => 'payment',
            'success_url' => $successUrl,
            'cancel_url' => $cancelUrl,
            'customer_email' => !empty($user['email']) ? trim((string)$user['email']) : null,
            'client_reference_id' => "t{$tenantId}_p{$planId}",
            'line_items[0][price_data][currency]' => $currency,
            'line_items[0][price_data][unit_amount]' => $unitAmount,
            'line_items[0][price_data][product_data][name]' => ($plan['name'] ?? 'Subscription Plan') . ' Subscription' . ($promoQuote ? ' (Promo ' . $promoQuote['code'] . ')' : ''),
            'line_items[0][quantity]' => 1,
            'metadata[tenant_id]' => (string)$tenantId,
            'metadata[plan_id]' => (string)$planId,
            'metadata[user_id]' => (string)($user['id'] ?? 0),
            'metadata[promo_code_id]' => $promoQuote ? (string)$promoQuote['promo_code_id'] : '0',
            'metadata[promo_code]' => $promoQuote ? (string)$promoQuote['code'] : '',
            'metadata[discount_amount]' => $promoQuote ? (string)$promoQuote['discount_amount'] : '0',
        ]);

        $ch = curl_init(self::API_BASE . '/checkout/sessions');
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $postFields,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $secretKey,
                'Content-Type: application/x-www-form-urlencoded',
            ],
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlError = curl_error($ch);
        curl_close($ch);

        if ($response === false) {
            Logger::error("Stripe Checkout cURL error: " . $curlError);
            throw new RuntimeException("Failed to connect to Stripe API: " . $curlError);
        }

        $decoded = json_decode($response, true);
        if ($httpCode >= 400 || empty($decoded['id']) || empty($decoded['url'])) {
            $errMsg = $decoded['error']['message'] ?? "Stripe API rejected checkout session creation (HTTP {$httpCode}).";
            Logger::error("Stripe Checkout error: " . $response);
            throw new RuntimeException($errMsg);
        }

        return [
            'session_id' => $decoded['id'],
            'checkout_url' => $decoded['url'],
            'amount' => $amount,
            'currency' => strtoupper($currency),
            'plan_id' => $planId,
            'plan_name' => $plan['name'],
        ];
    }

    /**
     * Retrieve a Stripe Checkout Session directly from Stripe API.
     */
    public static function getCheckoutSession(string $sessionId): ?array
    {
        $cfg = self::getConfig();
        $secretKey = trim((string)($cfg['secret_key'] ?? ''));
        if (empty($secretKey) || empty($sessionId)) {
            return null;
        }

        $ch = curl_init(self::API_BASE . '/checkout/sessions/' . urlencode($sessionId));
        curl_setopt_array($ch, [
            CURLOPT_HTTPGET => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $secretKey,
            ],
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($response === false || $httpCode >= 400) {
            return null;
        }

        $decoded = json_decode($response, true);
        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Verify Stripe Checkout payment status and activate subscription if paid.
     */
    public static function verifyAndActivate(int $tenantId, int $planId, string $sessionId, int $userId): array
    {
        $session = self::getCheckoutSession($sessionId);
        if (!$session) {
            throw new RuntimeException("Could not retrieve payment session from Stripe.");
        }

        $paymentStatus = strtolower((string)($session['payment_status'] ?? ''));
        $sessionStatus = strtolower((string)($session['status'] ?? ''));
        if ($paymentStatus !== 'paid' || $sessionStatus !== 'complete') {
            throw new RuntimeException("Stripe payment is not complete (status: {$sessionStatus}, payment: {$paymentStatus}).");
        }

        $metaTenant = (int)($session['metadata']['tenant_id'] ?? 0);
        $metaPlan = (int)($session['metadata']['plan_id'] ?? 0);
        if ($metaTenant !== $tenantId || ($planId > 0 && $metaPlan !== $planId)) {
            throw new RuntimeException("Stripe session metadata does not match workspace or plan.");
        }

        $resolvedPlanId = $planId > 0 ? $planId : $metaPlan;
        $plan = Database::fetchOne("SELECT * FROM plans WHERE id = ?", [$resolvedPlanId]);
        if (!$plan) {
            throw new RuntimeException("Associated subscription plan not found.");
        }

        $existingInvoice = Database::fetchOne(
            "SELECT id, invoice_number FROM tenant_invoices WHERE transaction_reference = ?",
            [$sessionId]
        );

        $amount = isset($session['amount_total']) ? ((float)$session['amount_total'] / 100.0) : (float)$plan['price'];
        $currency = strtoupper((string)($session['currency'] ?? PlatformSettingService::getDefaultCurrency()));
        $interval = (string)($plan['billing_interval'] ?? ($plan['billing_cycle'] ?? 'monthly'));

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

        $invoiceNumber = $existingInvoice['invoice_number'] ?? null;
        if (!$existingInvoice) {
            SubscriptionService::assignPlan($tenantId, $resolvedPlanId, 30, $userId, 'Stripe Checkout: ' . $sessionId);

            // Set provider to stripe on the latest subscription
            Database::execute(
                "UPDATE tenant_subscriptions SET provider = 'stripe', provider_subscription_id = ? WHERE tenant_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1",
                [$session['payment_intent'] ?? $sessionId, $tenantId]
            );

            $invoiceNumber = 'INV-' . date('Y') . '-' . str_pad((string)$tenantId, 4, '0', STR_PAD_LEFT) . '-' . strtoupper(bin2hex(random_bytes(2)));
            $promoCodeId = (int)($session['metadata']['promo_code_id'] ?? 0);
            $promoCodeStr = !empty($session['metadata']['promo_code']) ? (string)$session['metadata']['promo_code'] : null;
            $discountAmount = round((float)($session['metadata']['discount_amount'] ?? 0), 2);

            Database::execute(
                "INSERT INTO tenant_invoices 
                 (tenant_id, invoice_number, amount, currency, promo_code, discount_amount, status, billing_interval, period_start, period_end, payment_method, transaction_reference, notes, paid_at) 
                 VALUES (?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, 'stripe', ?, 'Online Stripe Checkout Payment', NOW())",
                [$tenantId, $invoiceNumber, $amount, $currency, $promoCodeStr, $discountAmount, $interval, $periodStart, $periodEnd, $sessionId]
            );
            $invoiceId = (int)Database::lastInsertId();

            if ($promoCodeId > 0) {
                PromoCodeService::recordRedemption($promoCodeId, $tenantId, $userId, $resolvedPlanId, $amount + $discountAmount, $discountAmount, $amount, 'stripe', $sessionId);
            }

            try {
                AffiliateService::recordCommissionForPayment([
                    'tenant_id' => $tenantId,
                    'user_id' => $userId,
                    'plan_id' => $resolvedPlanId,
                    'promo_code_id' => $promoCodeId > 0 ? $promoCodeId : null,
                    'invoice_id' => $invoiceId,
                    'payment_method' => 'stripe',
                    'gross_amount' => $amount,
                    'currency' => $currency,
                ]);
            } catch (\Throwable $e) {
                Logger::error("Affiliate commission recording failed (Stripe): " . $e->getMessage());
            }

            $tenant = Database::fetchOne("SELECT * FROM tenants WHERE id = ?", [$tenantId]);
            if ($tenant && $tenant['status'] === 'suspended') {
                SubscriptionService::unsuspendWorkspace($tenantId, $periodEnd . ' 23:59:59', $userId);
            }

            try {
                $owner = Database::fetchOne(
                    "SELECT u.name, u.email FROM tenant_memberships tm JOIN users u ON tm.user_id = u.id WHERE tm.tenant_id = ? AND tm.role = 'owner' LIMIT 1",
                    [$tenantId]
                );
                if ($owner && !empty($owner['email'])) {
                    MailService::sendTemplate('invoice_receipt', $owner['email'], $owner['name'], [
                        'tenant_name' => $tenant['name'] ?? 'Workspace',
                        'invoice_number' => $invoiceNumber,
                        'plan_name' => $plan['name'],
                        'amount' => number_format($amount, 2),
                        'currency_symbol' => PlatformSettingService::getCurrencySymbol(),
                        'payment_method' => 'Stripe Checkout',
                        'billing_interval' => $interval,
                        'paid_at' => date('Y-m-d H:i:s'),
                    ]);
                }
            } catch (\Throwable $e) {
                Logger::error("Failed to send Stripe receipt email: " . $e->getMessage());
            }

            AuditLogService::log($tenantId, $userId, 'stripe_payment_success', 'tenant_invoices', null, [
                'session_id' => $sessionId,
                'amount' => $amount,
                'plan_name' => $plan['name'],
            ]);
        }

        return [
            'success' => true,
            'session_id' => $sessionId,
            'plan_name' => $plan['name'],
            'invoice_number' => $invoiceNumber,
            'amount' => $amount,
            'status' => 'PAID',
        ];
    }

    /**
     * Verify Stripe Webhook Signature header.
     */
    public static function verifyWebhookSignature(string $rawPayload, string $sigHeader): bool
    {
        $cfg = self::getConfig();
        $secret = trim((string)($cfg['webhook_secret'] ?? ''));
        if (empty($secret)) {
            return true; // Allow if webhook secret not configured, still verified via Stripe API GET
        }
        if (empty($sigHeader)) {
            return false;
        }

        $parts = [];
        foreach (explode(',', $sigHeader) as $item) {
            [$k, $v] = array_pad(explode('=', trim($item), 2), 2, '');
            $parts[$k][] = $v;
        }
        $timestamp = $parts['t'][0] ?? '';
        $signatures = $parts['v1'] ?? [];
        if (empty($timestamp) || empty($signatures)) {
            return false;
        }
        if (abs(time() - (int)$timestamp) > 300) {
            return false;
        }

        $expected = hash_hmac('sha256', "{$timestamp}.{$rawPayload}", $secret);
        foreach ($signatures as $sig) {
            if (hash_equals($expected, $sig)) {
                return true;
            }
        }
        return false;
    }
}
