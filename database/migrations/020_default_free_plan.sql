-- Migration 020: Single Global Default Lifetime-Free Signup Plan Flag
-- Compatible with MySQL 8+ / MariaDB 10.4+

SET @dbname = DATABASE();
SET @tablename = "plans";

SET @precheck = (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = 'is_default_free');
SET @sqlstmt = IF(@precheck = 0, 'ALTER TABLE `plans` ADD COLUMN `is_default_free` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_visible`', 'SELECT 1');
PREPARE stmt FROM @sqlstmt; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Ensure at most one plan is marked default free; initialize 'free' if none set yet
SET @has_default = (SELECT COUNT(*) FROM `plans` WHERE `is_default_free` = 1);
UPDATE `plans` SET `is_default_free` = 1 WHERE `slug` = 'free' AND @has_default = 0;
