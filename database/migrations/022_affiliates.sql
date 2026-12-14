-- Migration 022: Affiliate Member Login, Referral Link Clicks, Special Coupon Attribution & Commission Ledger
-- Compatible with MySQL 8+ / MariaDB 10.4+

SET @dbname = DATABASE();

SET @chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'users' AND COLUMN_NAME = 'is_affiliate');
SET @sql = IF(@chk = 0, 'ALTER TABLE `users` ADD COLUMN `is_affiliate` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_platform_admin`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'tenants' AND COLUMN_NAME = 'referred_by_affiliate_id');
SET @sql = IF(@chk = 0, 'ALTER TABLE `tenants` ADD COLUMN `referred_by_affiliate_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `slug`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'tenants' AND COLUMN_NAME = 'referral_code');
SET @sql = IF(@chk = 0, 'ALTER TABLE `tenants` ADD COLUMN `referral_code` VARCHAR(60) NULL DEFAULT NULL AFTER `referred_by_affiliate_id`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @chk = (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = 'tenants' AND INDEX_NAME = 'idx_tenant_referred_by');
SET @sql = IF(@chk = 0, 'ALTER TABLE `tenants` ADD INDEX `idx_tenant_referred_by` (`referred_by_affiliate_id`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS `affiliates` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `referral_code` VARCHAR(60) NOT NULL,
    `promo_code_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `commission_percent` DECIMAL(5,2) NOT NULL DEFAULT 10.00,
    `renewal_commission_mode` ENUM('inherit', 'first_only', 'all_renewals') NOT NULL DEFAULT 'inherit',
    `status` ENUM('active', 'paused') NOT NULL DEFAULT 'active',
    `total_clicks` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `payout_details` TEXT NULL,
    `notes` TEXT NULL,
    `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_aff_user_id` (`user_id`),
    UNIQUE KEY `uq_aff_ref_code` (`referral_code`),
    INDEX `idx_aff_promo` (`promo_code_id`),
    CONSTRAINT `fk_aff_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_aff_promo` FOREIGN KEY (`promo_code_id`) REFERENCES `promo_codes` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `affiliate_clicks` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `affiliate_id` BIGINT UNSIGNED NOT NULL,
    `ip_hash` VARCHAR(64) NULL DEFAULT NULL,
    `user_agent` VARCHAR(255) NULL DEFAULT NULL,
    `landing_path` VARCHAR(255) NULL DEFAULT NULL,
    `referrer_url` VARCHAR(500) NULL DEFAULT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_aclk_aff_created` (`affiliate_id`, `created_at`),
    CONSTRAINT `fk_aclk_aff` FOREIGN KEY (`affiliate_id`) REFERENCES `affiliates` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `affiliate_commissions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `affiliate_id` BIGINT UNSIGNED NOT NULL,
    `referred_tenant_id` BIGINT UNSIGNED NOT NULL,
    `referred_user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `attribution_type` ENUM('referral_link', 'coupon_code', 'both') NOT NULL DEFAULT 'referral_link',
    `is_renewal` TINYINT(1) NOT NULL DEFAULT 0,
    `plan_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `promo_code_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `invoice_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `upgrade_request_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `payment_method` VARCHAR(60) NULL DEFAULT NULL,
    `gross_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `commission_percent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    `commission_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
    `status` ENUM('approved', 'paid', 'cancelled') NOT NULL DEFAULT 'approved',
    `payout_reference` VARCHAR(190) NULL DEFAULT NULL,
    `paid_at` DATETIME NULL DEFAULT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_aff_comm_invoice` (`invoice_id`),
    INDEX `idx_aff_comm_aff_status` (`affiliate_id`, `status`, `created_at`),
    INDEX `idx_aff_comm_tenant` (`referred_tenant_id`, `status`),
    CONSTRAINT `fk_ac_affiliate` FOREIGN KEY (`affiliate_id`) REFERENCES `affiliates` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_ac_tenant` FOREIGN KEY (`referred_tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

