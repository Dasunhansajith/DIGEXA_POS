-- =============================================================================
-- Migration: V10__add_staff_account_flags.sql
-- Description: Ensure users.status exists and add active + must_change_password flags for Step 57A
-- =============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_users_shop_role_active ON users (shop_id, role, active);

