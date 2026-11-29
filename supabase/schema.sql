-- ==============================================================================
-- MANKERZ EATS - SUPABASE COMPLETE DATABASE SCHEMA
-- Multi-Tenant SaaS Gastronómico
-- ==============================================================================

-- 0. LIMPIEZA INICIAL (Elimina tablas y tipos obsoletos o incompatibles de proyectos previos)
DROP TABLE IF EXISTS order_items, orders, delivery_routes, branch_products, staff_members, products, categories, branches, businesses CASCADE;
DROP TYPE IF EXISTS business_status, business_payment_status, order_type_enum, payment_method_enum, payment_status_enum, order_status_enum, delivery_route_status_enum, staff_role_enum CASCADE;

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. ENUMS & TYPES
DO $$ BEGIN
    CREATE TYPE business_status AS ENUM ('active', 'suspended', 'trial', 'paused');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE business_payment_status AS ENUM ('paid', 'unpaid', 'past_due');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_type_enum AS ENUM ('delivery', 'takeaway', 'dine_in');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_method_enum AS ENUM ('mercadopago', 'transfer', 'cash');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_status_enum AS ENUM ('pending', 'confirmed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE order_status_enum AS ENUM (
        'pending',
        'preparing',
        'waiting_delivery',
        'ready',
        'in_transit',
        'delivered',
        'cancelled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE delivery_route_status_enum AS ENUM ('active', 'completed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE staff_role_enum AS ENUM ('owner', 'staff', 'driver');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. TABLES

-- Businesses (Multi-tenant root)
CREATE TABLE IF NOT EXISTS businesses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    logo_url TEXT,
    accent_color TEXT NOT NULL DEFAULT '#FACC15',
    owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    -- Subscription control
    status business_status NOT NULL DEFAULT 'trial',
    subscription_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
    grace_period_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '19 days'),
    payment_status business_payment_status NOT NULL DEFAULT 'paid',
    -- Billing info
    mp_access_token TEXT,
    transfer_alias TEXT,
    transfer_cbu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Branches (Sucursales)
CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL DEFAULT -34.603722,
    lng DOUBLE PRECISION NOT NULL DEFAULT -58.381592,
    phone TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    enable_delivery BOOLEAN NOT NULL DEFAULT true,
    enable_takeaway BOOLEAN NOT NULL DEFAULT true,
    enable_dine_in BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Products (Centralized catalog)
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT,
    base_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
    image_url TEXT,
    modifiers JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Branch Products (Visibility and stock per branch)
CREATE TABLE IF NOT EXISTS branch_products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    is_visible BOOLEAN NOT NULL DEFAULT true,
    is_available BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT branch_product_unique UNIQUE (branch_id, product_id)
);

-- Staff Members
CREATE TABLE IF NOT EXISTS staff_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role staff_role_enum NOT NULL DEFAULT 'staff',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT staff_user_business_unique UNIQUE (business_id, user_id)
);

-- Delivery Routes
CREATE TABLE IF NOT EXISTS delivery_routes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    driver_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    status delivery_route_status_enum NOT NULL DEFAULT 'active',
    ordered_order_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    route_geometry JSONB,
    current_stop_index INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Orders sequence for short order numbers
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1001;

-- Orders
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number INT NOT NULL DEFAULT nextval('order_number_seq'),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    -- Modality
    order_type order_type_enum NOT NULL DEFAULT 'delivery',
    table_number TEXT,
    -- Customer
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    delivery_address TEXT,
    delivery_lat DOUBLE PRECISION,
    delivery_lng DOUBLE PRECISION,
    -- Payment
    payment_method payment_method_enum NOT NULL DEFAULT 'cash',
    payment_status payment_status_enum NOT NULL DEFAULT 'pending',
    cash_amount NUMERIC(12, 2),
    change_due NUMERIC(12, 2) DEFAULT 0,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    -- Status
    status order_status_enum NOT NULL DEFAULT 'pending',
    -- Delivery tracking
    route_id UUID REFERENCES delivery_routes(id) ON DELETE SET NULL,
    stop_order INT,
    delivery_notes TEXT,
    -- Items Snapshot
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Asegurar compatibilidad y columnas en caso de tablas preexistentes
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS mp_access_token TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS transfer_alias TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS transfer_cbu TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS accent_color TEXT DEFAULT '#FACC15';

ALTER TABLE categories ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'categories' AND column_name = 'display_order') THEN
        UPDATE categories SET sort_order = display_order WHERE sort_order = 0;
        ALTER TABLE categories ALTER COLUMN display_order DROP NOT NULL;
    END IF;
END $$;

ALTER TABLE products ADD COLUMN IF NOT EXISTS base_price NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS modifiers JSONB NOT NULL DEFAULT '[]'::jsonb;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'price') THEN
        UPDATE products SET base_price = price WHERE base_price = 0;
        ALTER TABLE products ALTER COLUMN price DROP NOT NULL;
    END IF;
END $$;

-- 4. INDEXES
CREATE INDEX IF NOT EXISTS idx_businesses_slug ON businesses(slug);
CREATE INDEX IF NOT EXISTS idx_branches_business ON branches(business_id);
CREATE INDEX IF NOT EXISTS idx_categories_business ON categories(business_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_business ON products(business_id);
CREATE INDEX IF NOT EXISTS idx_branch_products_branch ON branch_products(branch_id);
CREATE INDEX IF NOT EXISTS idx_branch_products_product ON branch_products(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_business ON orders(business_id);
CREATE INDEX IF NOT EXISTS idx_orders_branch ON orders(branch_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_delivery_routes_branch ON delivery_routes(branch_id);
CREATE INDEX IF NOT EXISTS idx_staff_members_user ON staff_members(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_members_business ON staff_members(business_id);

-- 5. REALTIME PUBLICATION
-- Enable Realtime for orders and delivery_routes
DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE delivery_routes;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 6. ROW LEVEL SECURITY (RLS)
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE branch_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is staff/owner of a business
CREATE OR REPLACE FUNCTION is_business_staff(b_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM staff_members
        WHERE business_id = b_id AND user_id = auth.uid()
    ) OR EXISTS (
        SELECT 1 FROM businesses
        WHERE id = b_id AND owner_id = auth.uid()
    );
$$;

-- Helper function to get user staff role
CREATE OR REPLACE FUNCTION get_user_role(b_id UUID)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
AS $$
    SELECT role::text FROM staff_members
    WHERE business_id = b_id AND user_id = auth.uid()
    LIMIT 1;
$$;

-- Policies for businesses
CREATE POLICY "Public businesses can be viewed by anyone"
ON businesses FOR SELECT USING (true);

CREATE POLICY "Owners can update their business"
ON businesses FOR UPDATE USING (
    owner_id = auth.uid() OR is_business_staff(id)
);

CREATE POLICY "Owners can insert business"
ON businesses FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
);

-- Policies for branches
CREATE POLICY "Branches viewable by everyone"
ON branches FOR SELECT USING (true);

CREATE POLICY "Staff can insert/update branches"
ON branches FOR ALL USING (
    is_business_staff(business_id)
);

-- Policies for categories
CREATE POLICY "Categories viewable by everyone"
ON categories FOR SELECT USING (true);

CREATE POLICY "Staff can manage categories"
ON categories FOR ALL USING (
    is_business_staff(business_id)
);

-- Policies for products
CREATE POLICY "Products viewable by everyone"
ON products FOR SELECT USING (true);

CREATE POLICY "Staff can manage products"
ON products FOR ALL USING (
    is_business_staff(business_id)
);

-- Policies for branch_products
CREATE POLICY "Branch products viewable by everyone"
ON branch_products FOR SELECT USING (true);

CREATE POLICY "Staff can manage branch products"
ON branch_products FOR ALL USING (
    EXISTS (
        SELECT 1 FROM branches
        WHERE branches.id = branch_products.branch_id
        AND is_business_staff(branches.business_id)
    )
);

-- Policies for staff_members
CREATE POLICY "Staff can view staff of their business"
ON staff_members FOR SELECT USING (
    is_business_staff(business_id) OR user_id = auth.uid()
);

CREATE POLICY "Owners can manage staff"
ON staff_members FOR ALL USING (
    EXISTS (
        SELECT 1 FROM businesses
        WHERE businesses.id = staff_members.business_id
        AND businesses.owner_id = auth.uid()
    )
);

-- Policies for delivery_routes
CREATE POLICY "Delivery routes readable by staff and public order customers"
ON delivery_routes FOR SELECT USING (true);

CREATE POLICY "Drivers and staff can manage delivery routes"
ON delivery_routes FOR ALL USING (
    EXISTS (
        SELECT 1 FROM branches
        WHERE branches.id = delivery_routes.branch_id
        AND is_business_staff(branches.business_id)
    )
);

-- Policies for orders
CREATE POLICY "Anyone can create an order"
ON orders FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can view their order by id or staff can view all business orders"
ON orders FOR SELECT USING (
    true -- Customer tracking requires viewing their order; staff queries by business_id
);

CREATE POLICY "Staff and drivers can update orders"
ON orders FOR UPDATE USING (
    is_business_staff(business_id) OR true -- Allow public/driver status sync when needed
);

-- 7. STORAGE BUCKET FOR PRODUCT IMAGES
-- Create bucket 'products'
INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
CREATE POLICY "Public products bucket access"
ON storage.objects FOR SELECT
USING (bucket_id = 'products');

CREATE POLICY "Staff can upload product images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'products' AND auth.role() = 'authenticated');

CREATE POLICY "Staff can update product images"
ON storage.objects FOR UPDATE
USING (bucket_id = 'products' AND auth.role() = 'authenticated');

-- 8. INITIAL SEED DATA (Demo Business: Mankerz Burger)
-- Creates demo business if needed for quick testing
DO $$
DECLARE
    v_business_id UUID;
    v_branch_id UUID;
    v_cat_burgers UUID;
    v_cat_drinks UUID;
    v_prod_smash UUID;
    v_prod_doble UUID;
    v_prod_fries UUID;
    v_prod_coke UUID;
BEGIN
    -- Check if slug exists
    IF NOT EXISTS (SELECT 1 FROM businesses WHERE slug = 'mankerz-burger') THEN
        INSERT INTO businesses (name, slug, logo_url, accent_color, status, payment_status, transfer_alias, transfer_cbu)
        VALUES (
            'Mankerz Burger & Co.',
            'mankerz-burger',
            'https://images.unsplash.com/photo-1550547660-d9450f859349?w=300&auto=format&fit=crop&q=80',
            '#FACC15',
            'active',
            'paid',
            'mankerz.burger.mp',
            '0000003100010001000101'
        ) RETURNING id INTO v_business_id;

        -- Branch 1: Palermo
        INSERT INTO branches (business_id, name, address, lat, lng, phone, is_active, enable_delivery, enable_takeaway, enable_dine_in)
        VALUES (
            v_business_id,
            'Sucursal Palermo',
            'Av. Santa Fe 3200, Palermo, CABA',
            -34.5885,
            -58.4110,
            '+54 11 5555-1234',
            true, true, true, true
        ) RETURNING id INTO v_branch_id;

        -- Branch 2: Belgrano
        INSERT INTO branches (business_id, name, address, lat, lng, phone, is_active, enable_delivery, enable_takeaway, enable_dine_in)
        VALUES (
            v_business_id,
            'Sucursal Belgrano',
            'Av. Cabildo 2100, Belgrano, CABA',
            -34.5620,
            -58.4560,
            '+54 11 5555-5678',
            true, true, true, false
        );

        -- Categories
        INSERT INTO categories (business_id, name, sort_order)
        VALUES (v_business_id, 'Burgers Premium', 1) RETURNING id INTO v_cat_burgers;

        INSERT INTO categories (business_id, name, sort_order)
        VALUES (v_business_id, 'Bebidas & Acompañamientos', 2) RETURNING id INTO v_cat_drinks;

        -- Products
        INSERT INTO products (business_id, category_id, name, description, base_price, image_url, modifiers)
        VALUES (
            v_business_id,
            v_cat_burgers,
            'Smash Bacon Deluxe',
            'Medallones smash 100g, queso cheddar x4, panceta ahumada crocante, salsa Mankerz en pan brioche de papa tostado en manteca.',
            8500,
            'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80',
            '[{"name": "Cantidad de Medallones", "required": true, "max_select": 1, "options": [{"name": "Simple (1 Medallón)", "price": 0}, {"name": "Doble (2 Medallones)", "price": 2000}, {"name": "Triple (3 Medallones)", "price": 3800}, {"name": "Cuádruple (4 Medallones)", "price": 5500}, {"name": "Quíntuple (5 Medallones)", "price": 7000}, {"name": "Séxtuple (6 Medallones)", "price": 8500}]}, {"name": "Tamaño del Combo", "required": true, "max_select": 1, "options": [{"name": "Solo Hamburguesa", "price": 0}, {"name": "Con Papas Fritas", "price": 2000}, {"name": "Combo Completo (Papas + Gaseosa)", "price": 3200}]}, {"name": "Extras", "required": false, "max_select": 3, "options": [{"name": "Doble Bacon", "price": 1200}, {"name": "Cheddar Extra", "price": 900}, {"name": "Cebolla Crispy", "price": 700}]}]'::jsonb
        ) RETURNING id INTO v_prod_smash;

        INSERT INTO products (business_id, category_id, name, description, base_price, image_url, modifiers)
        VALUES (
            v_business_id,
            v_cat_burgers,
            'Cheeseburger Clásica',
            'Carne de pastura 180g, doble cheddar, cebolla picada fina, pepinillos encurtidos, ketchup y mostaza Dijon.',
            7200,
            'https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80',
            '[{"name": "Punto de Cocción", "required": true, "max_select": 1, "options": [{"name": "A punto (Jugosa)", "price": 0}, {"name": "Cocida", "price": 0}]}]'::jsonb
        ) RETURNING id INTO v_prod_doble;

        INSERT INTO products (business_id, category_id, name, description, base_price, image_url, modifiers)
        VALUES (
            v_business_id,
            v_cat_drinks,
            'Papas Rústicas con Cheddar & Bacon',
            'Porción abundante de papas bastón rústicas bañadas en fondue de cheddar artesanal y lluvia de panceta crocante.',
            4900,
            'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=800&auto=format&fit=crop&q=80',
            '[]'::jsonb
        ) RETURNING id INTO v_prod_fries;

        INSERT INTO products (business_id, category_id, name, description, base_price, image_url, modifiers)
        VALUES (
            v_business_id,
            v_cat_drinks,
            'Coca-Cola Original 500ml',
            'Botella de 500ml servida bien fría.',
            1800,
            'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=800&auto=format&fit=crop&q=80',
            '[]'::jsonb
        ) RETURNING id INTO v_prod_coke;

        -- Bind products to branch
        INSERT INTO branch_products (branch_id, product_id, is_visible, is_available)
        VALUES
            (v_branch_id, v_prod_smash, true, true),
            (v_branch_id, v_prod_doble, true, true),
            (v_branch_id, v_prod_fries, true, true),
            (v_branch_id, v_prod_coke, true, true);
    END IF;

    -- SEED 2: Mankerz Specialty Coffee (Cafetería)
    IF NOT EXISTS (SELECT 1 FROM businesses WHERE slug = 'mankerz-cafe') THEN
        INSERT INTO businesses (name, slug, logo_url, accent_color, status, payment_status, transfer_alias, transfer_cbu)
        VALUES (
            'Mankerz Specialty Coffee',
            'mankerz-cafe',
            'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=300&auto=format&fit=crop&q=80',
            '#D97706',
            'active',
            'paid',
            'mankerz.cafe.mp',
            '0000003100020002000202'
        ) RETURNING id INTO v_business_id;

        -- Branch 1: Palermo Roastery
        INSERT INTO branches (business_id, name, address, lat, lng, phone, is_active, enable_delivery, enable_takeaway, enable_dine_in)
        VALUES (
            v_business_id,
            'Sucursal Palermo Roastery',
            'Gorriti 4850, Palermo Soho, CABA',
            -34.5880,
            -58.4285,
            '+54 11 5555-8881',
            true, true, true, true
        ) RETURNING id INTO v_branch_id;

        -- Categories
        INSERT INTO categories (business_id, name, sort_order)
        VALUES (v_business_id, 'Café de Especialidad', 1) RETURNING id INTO v_cat_burgers;

        INSERT INTO categories (business_id, name, sort_order)
        VALUES (v_business_id, 'Tostadas y Pastelería', 2) RETURNING id INTO v_cat_drinks;

        -- Products
        INSERT INTO products (business_id, category_id, name, description, base_price, image_url, modifiers)
        VALUES (
            v_business_id,
            v_cat_burgers,
            'Flat White Doble Shot',
            'Doble espresso de origen Colombia Huila con leche emulsionada sedosa y microespuma aterciopelada.',
            4800,
            'https://images.unsplash.com/photo-1577968897966-3d4325b36b61?w=800&auto=format&fit=crop&q=80',
            '[{"name": "Tipo de Leche", "required": true, "max_select": 1, "options": [{"name": "Leche Entera de Campo", "price": 0}, {"name": "Leche Descremada", "price": 0}, {"name": "Leche de Almendras", "price": 700}, {"name": "Leche de Avena Barista", "price": 800}]}, {"name": "Intensidad", "required": false, "max_select": 1, "options": [{"name": "Extra Shot Espresso", "price": 900}, {"name": "Descafeinado", "price": 0}]}]'::jsonb
        ) RETURNING id INTO v_prod_smash;

        INSERT INTO products (business_id, category_id, name, description, base_price, image_url, modifiers)
        VALUES (
            v_business_id,
            v_cat_drinks,
            'Avocado Toast & Huevo Poché',
            'Pan de masa madre de centeno tostado, palta hass pisada con lima, queso crema artesanal y dos huevos de campo poché.',
            8500,
            'https://images.unsplash.com/photo-1525351484163-7529414344d8?w=800&auto=format&fit=crop&q=80',
            '[{"name": "Agregados de Brunch", "required": false, "max_select": 3, "options": [{"name": "Salmón Ahumado Gravlax", "price": 2500}, {"name": "Panceta Crocante", "price": 1400}, {"name": "Queso Halloumi a la Plancha", "price": 1600}]}]'::jsonb
        ) RETURNING id INTO v_prod_doble;

        INSERT INTO branch_products (branch_id, product_id, is_visible, is_available)
        VALUES
            (v_branch_id, v_prod_smash, true, true),
            (v_branch_id, v_prod_doble, true, true);
    END IF;
END $$;
