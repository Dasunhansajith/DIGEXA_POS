-- =============================================================================
-- Migration: V8__add_shop_profile_and_logo.sql
-- Description: Add address, logo_url, logo_key, and updated_at to shops table for Step 56A
-- =============================================================================

ALTER TABLE shops ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500);
ALTER TABLE shops ADD COLUMN IF NOT EXISTS logo_key VARCHAR(500);
ALTER TABLE shops ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP;

