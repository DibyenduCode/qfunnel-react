/* ============================================================================
   FilterFunnel (qfunnel2) - Safe Incremental Production Database Update
   Target Database: filterfunnel_main (MariaDB 11.4.11 / MySQL 8.0)

   SAFETY GUARANTEES:
   1. ZERO DROP / TRUNCATE / DELETE / REPLACE statements.
   2. Existing tables, users, tenants, funnels, leads, plans, email_templates,
      workflow_templates, and platform_settings remain 100% INTACT.
   3. Safe to upload via phpMyAdmin Import OR paste directly into SQL tab.
   ============================================================================ */

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET NAMES utf8mb4;

/* 1. Manual Payment & Plan Upgrade Verification Requests Table (Migration 018) */
CREATE TABLE IF NOT EXISTS `plan_upgrade_requests` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tenant_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `plan_id` BIGINT UNSIGNED NOT NULL,
    `billing_interval` VARCHAR(30) NOT NULL DEFAULT 'monthly',
    `amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
    `payment_method` VARCHAR(60) NOT NULL DEFAULT 'manual_custom',
    `transaction_reference` VARCHAR(190) NOT NULL,
    `proof_image_url` VARCHAR(500) NULL DEFAULT NULL,
    `customer_notes` TEXT NULL,
    `status` ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
    `admin_notes` TEXT NULL,
    `reviewed_by` BIGINT UNSIGNED NULL DEFAULT NULL,
    `reviewed_at` DATETIME NULL DEFAULT NULL,
    `invoice_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_pur_tenant_status` (`tenant_id`, `status`),
    INDEX `idx_pur_status_created` (`status`, `created_at`),
    CONSTRAINT `fk_pur_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_pur_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_pur_plan` FOREIGN KEY (`plan_id`) REFERENCES `plans` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* 2. Add Plan Limited-Time Offer Timer & Offer Price Columns (Migration 019) */
SET @ff_dbname = DATABASE();

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plans' AND COLUMN_NAME = 'offer_price');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plans` ADD COLUMN `offer_price` DECIMAL(10,2) NULL DEFAULT NULL AFTER `price`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plans' AND COLUMN_NAME = 'offer_expires_at');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plans` ADD COLUMN `offer_expires_at` DATETIME NULL DEFAULT NULL AFTER `offer_price`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plans' AND COLUMN_NAME = 'offer_label');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plans` ADD COLUMN `offer_label` VARCHAR(120) NULL DEFAULT NULL AFTER `offer_expires_at`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

/* 3. Add Single Global Default Lifetime-Free Signup Plan Flag (Migration 020) */
SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plans' AND COLUMN_NAME = 'is_default_free');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plans` ADD COLUMN `is_default_free` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_visible`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_has_default = (SELECT COUNT(*) FROM `plans` WHERE `is_default_free` = 1);
UPDATE `plans` SET `is_default_free` = 1 WHERE `slug` = 'free' AND @ff_has_default = 0;

/* 4. Promo Codes, Account Redemptions & Discount Tracking (Migration 021) */
CREATE TABLE IF NOT EXISTS `promo_codes` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(60) NOT NULL,
    `description` VARCHAR(255) NULL DEFAULT NULL,
    `discount_type` ENUM('percentage', 'fixed') NOT NULL DEFAULT 'percentage',
    `discount_value` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `plan_id` BIGINT UNSIGNED NULL DEFAULT NULL,
    `max_uses` INT UNSIGNED NULL DEFAULT NULL,
    `used_count` INT UNSIGNED NOT NULL DEFAULT 0,
    `expires_at` DATETIME NULL DEFAULT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_promo_code` (`code`),
    INDEX `idx_promo_active_exp` (`is_active`, `expires_at`),
    CONSTRAINT `fk_promo_plan` FOREIGN KEY (`plan_id`) REFERENCES `plans` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `promo_code_redemptions` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `promo_code_id` BIGINT UNSIGNED NOT NULL,
    `tenant_id` BIGINT UNSIGNED NOT NULL,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `plan_id` BIGINT UNSIGNED NOT NULL,
    `original_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `discount_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `final_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `payment_method` VARCHAR(60) NULL DEFAULT NULL,
    `transaction_reference` VARCHAR(190) NULL DEFAULT NULL,
    `redeemed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `uq_pcr_promo_tenant` (`promo_code_id`, `tenant_id`),
    INDEX `idx_pcr_tenant` (`tenant_id`),
    CONSTRAINT `fk_pcr_promo` FOREIGN KEY (`promo_code_id`) REFERENCES `promo_codes` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_pcr_tenant` FOREIGN KEY (`tenant_id`) REFERENCES `tenants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plan_upgrade_requests' AND COLUMN_NAME = 'promo_code_id');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plan_upgrade_requests` ADD COLUMN `promo_code_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `plan_id`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plan_upgrade_requests' AND COLUMN_NAME = 'promo_code');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plan_upgrade_requests` ADD COLUMN `promo_code` VARCHAR(60) NULL DEFAULT NULL AFTER `promo_code_id`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'plan_upgrade_requests' AND COLUMN_NAME = 'discount_amount');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `plan_upgrade_requests` ADD COLUMN `discount_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER `amount`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'tenant_invoices' AND COLUMN_NAME = 'promo_code');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `tenant_invoices` ADD COLUMN `promo_code` VARCHAR(60) NULL DEFAULT NULL AFTER `currency`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'tenant_invoices' AND COLUMN_NAME = 'discount_amount');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `tenant_invoices` ADD COLUMN `discount_amount` DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER `promo_code`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

-- 9. Affiliate Member Login, Click Tracking & Commission Ledger (Migration 022)
SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'users' AND COLUMN_NAME = 'is_affiliate');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `users` ADD COLUMN `is_affiliate` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_platform_admin`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'tenants' AND COLUMN_NAME = 'referred_by_affiliate_id');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `tenants` ADD COLUMN `referred_by_affiliate_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `slug`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'tenants' AND COLUMN_NAME = 'referral_code');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `tenants` ADD COLUMN `referral_code` VARCHAR(60) NULL DEFAULT NULL AFTER `referred_by_affiliate_id`', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

SET @ff_chk = (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = @ff_dbname AND TABLE_NAME = 'tenants' AND INDEX_NAME = 'idx_tenant_referred_by');
SET @ff_sql = IF(@ff_chk = 0, 'ALTER TABLE `tenants` ADD INDEX `idx_tenant_referred_by` (`referred_by_affiliate_id`)', 'SELECT 1');
PREPARE ff_stmt FROM @ff_sql; EXECUTE ff_stmt; DEALLOCATE PREPARE ff_stmt;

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

/* 5. Add 'telecaller' role to tenant_memberships (Migration 023) */
ALTER TABLE `tenant_memberships`
    MODIFY COLUMN `role` ENUM('owner','admin','editor','analyst','telecaller') NOT NULL DEFAULT 'owner';

/* 6. Sync Migration History (prevents duplicate migration runs) */
INSERT IGNORE INTO `migrations` (`migration`, `executed_at`) VALUES
('014_workspace_logo_and_user_avatar.sql', NOW()),
('015_support_tickets_and_channels.sql', NOW()),
('016_login_rate_limiting.sql', NOW()),
('017_workflow_templates_library.sql', NOW()),
('018_plan_upgrade_requests.sql', NOW()),
('019_plan_offer_timer.sql', NOW()),
('020_default_free_plan.sql', NOW()),
('021_promo_codes.sql', NOW()),
('022_affiliates.sql', NOW()),
('023_telecaller_role.sql', NOW());
