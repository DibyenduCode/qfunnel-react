-- Migration 019: Limited-Time Offer Price & Countdown Timer for Subscription Plans
-- Compatible with MySQL 8+ / MariaDB 10.4+

SET @dbname = DATABASE();
SET @tablename = "plans";

SET @precheck = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = 'offer_price');
SET @sqlstmt = IF(@precheck = 0, 'ALTER TABLE `plans` ADD COLUMN `offer_price` DECIMAL(10,2) NULL DEFAULT NULL AFTER `price`', 'SELECT 1');
PREPARE stmt FROM @sqlstmt; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @precheck = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = 'offer_expires_at');
SET @sqlstmt = IF(@precheck = 0, 'ALTER TABLE `plans` ADD COLUMN `offer_expires_at` DATETIME NULL DEFAULT NULL AFTER `offer_price`', 'SELECT 1');
PREPARE stmt FROM @sqlstmt; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @precheck = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = 'offer_label');
SET @sqlstmt = IF(@precheck = 0, 'ALTER TABLE `plans` ADD COLUMN `offer_label` VARCHAR(120) NULL DEFAULT NULL AFTER `offer_expires_at`', 'SELECT 1');
PREPARE stmt FROM @sqlstmt; EXECUTE stmt; DEALLOCATE PREPARE stmt;
