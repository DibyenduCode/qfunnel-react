<?php

namespace App\Services;

use App\Core\Database;

class PlatformSettingService
{
    public static function get(string $key, mixed $default = null): mixed
    {
        $row = Database::fetchOne("SELECT setting_value FROM platform_settings WHERE setting_key = ?", [$key]);
        if (!$row || $row['setting_value'] === null) {
            return $default;
        }

        $decoded = json_decode($row['setting_value'], true);
        if (json_last_error() === JSON_ERROR_NONE) {
            return $decoded;
        }

        return $row['setting_value'];
    }

    public static function set(string $key, mixed $value): void
    {
        $valToStore = is_array($value) || is_object($value) ? json_encode($value) : (string)$value;

        Database::execute(
            "INSERT INTO platform_settings (setting_key, setting_value, updated_at) 
             VALUES (?, ?, NOW()) 
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = NOW()",
            [$key, $valToStore]
        );
    }

    public static function getPaymentGateways(): array
    {
        $defaults = [
            'stripe' => [
                'enabled' => false,
                'mode' => 'test',
                'publishable_key' => '',
                'secret_key' => '',
                'webhook_secret' => '',
            ],
            'paypal' => [
                'enabled' => false,
                'mode' => 'sandbox',
                'client_id' => '',
                'client_secret' => '',
            ],
            'razorpay' => [
                'enabled' => false,
                'key_id' => '',
                'key_secret' => '',
            ],
            'cashfree' => [
                'enabled' => false,
                'mode' => 'sandbox',
                'app_id' => '',
                'secret_key' => '',
                'api_version' => '2023-08-01',
            ],
            'bank_transfer' => [
                'enabled' => false,
                'bank_name' => 'HDFC Bank / State Bank of India',
                'account_holder' => 'FilterFunnel Technologies Pvt Ltd',
                'account_number' => '',
                'routing_code' => '',
                'instructions' => "Please transfer subscription dues via UPI / NEFT / IMPS / RTGS to the above bank account and mention your Workspace ID in the transaction reference.\nOnce transferred, notify billing@filterfunnel.in.",
            ],
            'manual_custom' => [
                'enabled' => false,
                'title' => 'Offline / Invoice Payment',
                'instructions' => "For offline purchase orders or custom INR tax invoices, contact your account manager or email billing@filterfunnel.in.",
                'qr_code_url' => '',
            ],
        ];

        $saved = self::get('payment_gateways', []);
        if (empty($saved) || !is_array($saved)) {
            return $defaults;
        }

        // Merge defaults to assure all keys exist
        return array_replace_recursive($defaults, $saved);
    }

    /**
     * Sanitized payment gateway configuration safe to expose to workspace billing UI.
     * Never exposes secret keys, webhook secrets, or client secrets.
     */
    public static function getPublicPaymentGateways(): array
    {
        $gw = self::getPaymentGateways();
        return [
            'stripe' => [
                'enabled' => !empty($gw['stripe']['enabled']) && !empty($gw['stripe']['publishable_key']) && !empty($gw['stripe']['secret_key']),
                'mode' => $gw['stripe']['mode'] ?? 'test',
                'publishable_key' => $gw['stripe']['publishable_key'] ?? '',
            ],
            'paypal' => [
                'enabled' => !empty($gw['paypal']['enabled']) && !empty($gw['paypal']['client_id']) && !empty($gw['paypal']['client_secret']),
                'mode' => $gw['paypal']['mode'] ?? 'sandbox',
            ],
            'razorpay' => [
                'enabled' => !empty($gw['razorpay']['enabled']) && !empty($gw['razorpay']['key_id']) && !empty($gw['razorpay']['key_secret']),
                'key_id' => $gw['razorpay']['key_id'] ?? '',
            ],
            'cashfree' => [
                'enabled' => !empty($gw['cashfree']['enabled']) && !empty($gw['cashfree']['app_id']) && !empty($gw['cashfree']['secret_key']),
                'mode' => $gw['cashfree']['mode'] ?? 'sandbox',
            ],
            'bank_transfer' => [
                'enabled' => !empty($gw['bank_transfer']['enabled']),
                'bank_name' => $gw['bank_transfer']['bank_name'] ?? '',
                'account_holder' => $gw['bank_transfer']['account_holder'] ?? '',
                'account_number' => $gw['bank_transfer']['account_number'] ?? '',
                'routing_code' => $gw['bank_transfer']['routing_code'] ?? '',
                'instructions' => $gw['bank_transfer']['instructions'] ?? '',
            ],
            'manual_custom' => [
                'enabled' => !empty($gw['manual_custom']['enabled']),
                'title' => $gw['manual_custom']['title'] ?? 'Offline / UPI / QR Payment',
                'instructions' => $gw['manual_custom']['instructions'] ?? '',
                'qr_code_url' => $gw['manual_custom']['qr_code_url'] ?? '',
            ],
        ];
    }

    public static function getDefaultCurrency(): string
    {
        return (string) self::get('default_currency', 'INR');
    }

    public static function getCurrencySymbol(): string
    {
        $curr = self::getDefaultCurrency();
        return match ($curr) {
            'INR' => '₹',
            'USD' => '$',
            'EUR' => '€',
            'GBP' => '£',
            default => '₹',
        };
    }
}
