-- CreateSchema
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create Enums / Types safely
DO $$ BEGIN
    CREATE TYPE user_role_enum AS ENUM ('seller', 'buyer', 'driver');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create tables if not exists
CREATE TABLE IF NOT EXISTS users (
    user_id SERIAL PRIMARY KEY,
    external_id VARCHAR(100),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(15) UNIQUE NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(20) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER NOT NULL,
    role_id INTEGER NOT NULL,
    assigned_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_roles_pkey PRIMARY KEY (user_id, role_id),
    CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT user_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS user_address (
    address_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    address_line VARCHAR(200),
    village VARCHAR(100) NOT NULL,
    mandal VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pincode VARCHAR(10) NOT NULL,
    country VARCHAR(100) DEFAULT 'India',
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    address_type VARCHAR(20),
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_addresses_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS products (
    product_id SERIAL PRIMARY KEY,
    external_id VARCHAR(100),
    seller_id INTEGER NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    available_quantity INTEGER NOT NULL,
    image_url TEXT,
    village VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT products_seller_id_fkey FOREIGN KEY (seller_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS driver_routes (
    route_id SERIAL PRIMARY KEY,
    driver_id INTEGER NOT NULL,
    source_location VARCHAR(150) NOT NULL,
    destination_location VARCHAR(150) NOT NULL,
    selected_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT driver_routes_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS delivery_requests (
    request_id SERIAL PRIMARY KEY,
    buyer_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    pickup_address_id INTEGER NOT NULL,
    delivery_address_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price_at_request DECIMAL(10, 2) NOT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT delivery_requests_buyer_id_fkey FOREIGN KEY (buyer_id) REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT delivery_requests_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT delivery_requests_pickup_address_id_fkey FOREIGN KEY (pickup_address_id) REFERENCES user_address(address_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT delivery_requests_delivery_address_id_fkey FOREIGN KEY (delivery_address_id) REFERENCES user_address(address_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS delivery_assignments (
    assignment_id SERIAL PRIMARY KEY,
    service_type VARCHAR(50) NOT NULL,
    reference_id INTEGER NOT NULL,
    request_id INTEGER,
    driver_id INTEGER NOT NULL,
    status VARCHAR(25) NOT NULL DEFAULT 'ACCEPTED',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    accepted_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT delivery_assignments_request_id_fkey FOREIGN KEY (request_id) REFERENCES delivery_requests(request_id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT delivery_assignments_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Safe Migration Handling for Existing Tables (Users & Products)
ALTER TABLE users ADD COLUMN IF NOT EXISTS external_id VARCHAR(100);
ALTER TABLE products ADD COLUMN IF NOT EXISTS external_id VARCHAR(100);
ALTER TABLE products ADD COLUMN IF NOT EXISTS village VARCHAR(100);

-- Backfill village for existing products using neutral fallback 'Unassigned' if NULL
UPDATE products SET village = 'Unassigned' WHERE village IS NULL OR village = '';

-- Assertion block for products.village
DO $$
DECLARE
    null_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO null_count FROM products WHERE village IS NULL;
    IF null_count > 0 THEN
        RAISE EXCEPTION 'Migration aborted: found % null values in products.village', null_count;
    END IF;
END $$;

ALTER TABLE products ALTER COLUMN village SET NOT NULL;

-- Safe external_id generation without overwriting existing non-empty IDs; abort on collision
DO $$
DECLARE
    dup_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO dup_count FROM (
        SELECT external_id FROM users WHERE external_id IS NOT NULL AND external_id != '' GROUP BY external_id HAVING COUNT(*) > 1
    ) t;
    IF dup_count > 0 THEN
        RAISE EXCEPTION 'Migration aborted: duplicate external_id values detected in users table';
    END IF;
END $$;

UPDATE users 
SET external_id = 'user_' || user_id 
WHERE external_id IS NULL OR external_id = '';

DO $$
DECLARE
    dup_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO dup_count FROM (
        SELECT external_id FROM products WHERE external_id IS NOT NULL AND external_id != '' GROUP BY external_id HAVING COUNT(*) > 1
    ) t;
    IF dup_count > 0 THEN
        RAISE EXCEPTION 'Migration aborted: duplicate external_id values detected in products table';
    END IF;
END $$;

UPDATE products 
SET external_id = 'prod_' || product_id 
WHERE external_id IS NULL OR external_id = '';

-- Create unique indexes safely
CREATE UNIQUE INDEX IF NOT EXISTS users_phone_key ON users(phone);
CREATE UNIQUE INDEX IF NOT EXISTS users_external_id_key ON users(external_id) WHERE external_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS products_external_id_key ON products(external_id) WHERE external_id IS NOT NULL;

-- Exact Partial Unique Index for Delivery Assignments
CREATE UNIQUE INDEX IF NOT EXISTS active_service_reference_idx
ON delivery_assignments (service_type, reference_id)
WHERE is_active = TRUE;
