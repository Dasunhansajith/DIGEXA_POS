-- =============================================================================
-- Migration: V6__add_report_indexes.sql
-- Description: Composite and covering indexes for multi-tenant reports & analytics
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_sales_shop_status_created ON sales (shop_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_sales_shop_payment ON sales (shop_id, payment_method);
CREATE INDEX IF NOT EXISTS idx_products_shop_category ON products (shop_id, category);
CREATE INDEX IF NOT EXISTS idx_products_shop_stock ON products (shop_id, stock);

