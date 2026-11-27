-- =============================================================================
-- Migration: V9__add_user_profile_photo.sql
-- Description: Add profile_photo_url, profile_photo_key, and updated_at to users table for Step 56C-A
-- =============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_photo_url VARCHAR(500);
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_photo_key VARCHAR(500);
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP;

