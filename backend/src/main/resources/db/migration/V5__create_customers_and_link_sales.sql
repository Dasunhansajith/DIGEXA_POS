-- =============================================================================
-- Migration: V5__create_customers_and_link_sales.sql
-- Description: Create customers table and link to sales with shop-scoped isolation
-- =============================================================================

CREATE TABLE customers (
    id BIGSERIAL PRIMARY KEY,
    shop_id BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    email VARCHAR(255),
    address VARCHAR(500),
    notes VARCHAR(1000),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customers_shop FOREIGN KEY (shop_id) REFERENCES shops (id) ON DELETE CASCADE
);

CREATE INDEX idx_customers_shop_id ON customers (shop_id);
CREATE INDEX idx_customers_shop_deleted ON customers (shop_id, is_deleted);
CREATE INDEX idx_customers_shop_phone ON customers (shop_id, phone);
CREATE INDEX idx_customers_shop_name ON customers (shop_id, name);

-- Link sales to optional customer
ALTER TABLE sales ADD COLUMN customer_id BIGINT;
ALTER TABLE sales ADD CONSTRAINT fk_sales_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE SET NULL;
CREATE INDEX idx_sales_customer_id ON sales (customer_id);

