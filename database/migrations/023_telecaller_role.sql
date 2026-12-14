-- Migration 023: Add 'telecaller' role to tenant_memberships.role ENUM
-- Compatible with MySQL 8+ / MariaDB 10.4+

ALTER TABLE `tenant_memberships`
    MODIFY COLUMN `role` ENUM('owner','admin','editor','analyst','telecaller') NOT NULL DEFAULT 'owner';
