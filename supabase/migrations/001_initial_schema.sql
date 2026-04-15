-- =============================================
-- RK Mediford ERP - Phase 1 Database Schema
-- =============================================

-- ============================================
-- ENUMS
-- ============================================
CREATE TYPE product_type AS ENUM ('equipment', 'consumable', 'spare_part');
CREATE TYPE customer_type AS ENUM ('private_hospital', 'govt_hospital', 'clinic', 'lab', 'govt_institution', 'other');
CREATE TYPE indent_status AS ENUM ('draft', 'submitted', 'approved', 'po_created', 'cancelled');
CREATE TYPE po_status AS ENUM ('draft', 'sent', 'acknowledged', 'partially_received', 'fully_received', 'cancelled');
CREATE TYPE grn_status AS ENUM ('draft', 'inspected', 'accepted', 'rejected', 'partial_accept');
CREATE TYPE pinv_status AS ENUM ('pending', 'matched', 'disputed', 'paid', 'partially_paid');
CREATE TYPE payment_mode AS ENUM ('neft', 'rtgs', 'cheque', 'upi', 'cash', 'lc', 'advance');
CREATE TYPE serial_status AS ENUM (
  'in_warehouse', 'demo_deployed', 'reserved', 'sold', 'installed',
  'in_service', 'in_transit', 'scrapped', 'returned_to_principal'
);
CREATE TYPE movement_type AS ENUM (
  'grn_inward', 'sale_outward', 'demo_out', 'demo_return',
  'service_out', 'service_return', 'transfer', 'adjustment',
  'scrap', 'return_to_principal'
);

-- ============================================
-- TEAM MEMBERS
-- ============================================
CREATE TABLE team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID REFERENCES auth.users(id),
  full_name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin','purchase','sales','service','warehouse','accounts','field_rep')),
  designation TEXT,
  department TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_team_role ON team_members(role);
CREATE INDEX idx_team_auth ON team_members(auth_user_id);

-- ============================================
-- PRINCIPALS (OEM / Manufacturers)
-- ============================================
CREATE TABLE principals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  short_code TEXT UNIQUE NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'Gujarat',
  gstin TEXT,
  pan TEXT,
  payment_terms_days INTEGER DEFAULT 30,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_principal_code ON principals(short_code);

-- ============================================
-- PRODUCTS
-- ============================================
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id UUID NOT NULL REFERENCES principals(id),
  name TEXT NOT NULL,
  product_code TEXT,
  sku TEXT UNIQUE,
  product_type product_type NOT NULL DEFAULT 'equipment',
  category TEXT,
  sub_category TEXT,
  hsn_code TEXT,
  gst_rate NUMERIC(5,2) DEFAULT 18.00,
  unit TEXT DEFAULT 'NOS',
  description TEXT,
  specifications JSONB,
  warranty_months INTEGER DEFAULT 12,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_product_principal ON products(principal_id);
CREATE INDEX idx_product_type ON products(product_type);
CREATE INDEX idx_product_category ON products(category);

-- ============================================
-- PRINCIPAL PRICE LIST
-- ============================================
CREATE TABLE principal_price_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  principal_id UUID NOT NULL REFERENCES principals(id),
  base_price NUMERIC(12,2) NOT NULL,
  currency TEXT DEFAULT 'INR',
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_price_product ON principal_price_list(product_id);
CREATE INDEX idx_price_effective ON principal_price_list(effective_from);

-- ============================================
-- CUSTOMERS
-- ============================================
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  customer_type customer_type NOT NULL,
  address TEXT,
  city TEXT,
  state TEXT DEFAULT 'Gujarat',
  pin_code TEXT,
  gstin TEXT,
  pan TEXT,
  payment_terms_days INTEGER DEFAULT 30,
  credit_limit NUMERIC(14,2),
  is_gem_registered BOOLEAN DEFAULT false,
  gem_buyer_id TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_customer_type ON customers(customer_type);

CREATE TABLE customer_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  designation TEXT,
  department TEXT,
  phone TEXT,
  email TEXT,
  is_primary BOOLEAN DEFAULT false,
  is_decision_maker BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_contact_customer ON customer_contacts(customer_id);

-- ============================================
-- PURCHASE INDENTS
-- ============================================
CREATE TABLE purchase_indents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  indent_number TEXT UNIQUE NOT NULL,
  indent_date DATE NOT NULL DEFAULT CURRENT_DATE,
  raised_by UUID REFERENCES team_members(id),
  approved_by UUID REFERENCES team_members(id),
  status indent_status DEFAULT 'draft',
  reason TEXT,
  reference_text TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE purchase_indent_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  indent_id UUID NOT NULL REFERENCES purchase_indents(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL DEFAULT 1,
  estimated_price NUMERIC(12,2),
  notes TEXT
);

-- ============================================
-- PURCHASE ORDERS
-- ============================================
CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number TEXT UNIQUE NOT NULL,
  po_date DATE NOT NULL DEFAULT CURRENT_DATE,
  principal_id UUID NOT NULL REFERENCES principals(id),
  indent_id UUID REFERENCES purchase_indents(id),
  status po_status DEFAULT 'draft',
  subtotal NUMERIC(14,2) DEFAULT 0,
  gst_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(14,2) DEFAULT 0,
  payment_terms TEXT,
  expected_delivery_date DATE,
  delivery_address TEXT DEFAULT 'RK Mediford Godown',
  notes TEXT,
  created_by UUID REFERENCES team_members(id),
  approved_by UUID REFERENCES team_members(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(12,2) NOT NULL,
  gst_rate NUMERIC(5,2) DEFAULT 18.00,
  gst_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(14,2) DEFAULT 0,
  qty_received INTEGER DEFAULT 0,
  notes TEXT
);

CREATE INDEX idx_po_principal ON purchase_orders(principal_id);
CREATE INDEX idx_po_status ON purchase_orders(status);
CREATE INDEX idx_po_date ON purchase_orders(po_date);

-- ============================================
-- INVENTORY SERIALS (must be before GRN for FK)
-- ============================================
CREATE TABLE inventory_serials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  serial_number TEXT NOT NULL,
  batch_number TEXT,
  principal_id UUID NOT NULL REFERENCES principals(id),
  status serial_status DEFAULT 'in_warehouse',
  location TEXT DEFAULT 'RK Mediford Godown',
  location_customer_id UUID REFERENCES customers(id),
  po_id UUID REFERENCES purchase_orders(id),
  grn_id UUID,  -- will reference goods_receipt_notes after it's created
  purchase_price NUMERIC(12,2),
  purchase_date DATE,
  sold_to_customer_id UUID REFERENCES customers(id),
  sale_price NUMERIC(12,2),
  sale_date DATE,
  sale_invoice_number TEXT,
  warranty_start DATE,
  warranty_end DATE,
  warranty_months INTEGER,
  amc_status TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(product_id, serial_number)
);
CREATE INDEX idx_serial_product ON inventory_serials(product_id);
CREATE INDEX idx_serial_status ON inventory_serials(status);
CREATE INDEX idx_serial_principal ON inventory_serials(principal_id);
CREATE INDEX idx_serial_customer ON inventory_serials(sold_to_customer_id);
CREATE INDEX idx_serial_warranty ON inventory_serials(warranty_end);

-- ============================================
-- GOODS RECEIPT NOTES (GRN)
-- ============================================
CREATE TABLE goods_receipt_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_number TEXT UNIQUE NOT NULL,
  grn_date DATE NOT NULL DEFAULT CURRENT_DATE,
  po_id UUID NOT NULL REFERENCES purchase_orders(id),
  principal_id UUID NOT NULL REFERENCES principals(id),
  status grn_status DEFAULT 'draft',
  received_by UUID REFERENCES team_members(id),
  inspected_by UUID REFERENCES team_members(id),
  inspection_notes TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_grn_po ON goods_receipt_notes(po_id);

CREATE TABLE grn_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_id UUID NOT NULL REFERENCES goods_receipt_notes(id) ON DELETE CASCADE,
  po_item_id UUID REFERENCES purchase_order_items(id),
  product_id UUID NOT NULL REFERENCES products(id),
  qty_received INTEGER NOT NULL DEFAULT 1,
  qty_accepted INTEGER DEFAULT 0,
  qty_rejected INTEGER DEFAULT 0,
  rejection_reason TEXT,
  notes TEXT
);

CREATE TABLE grn_serials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grn_item_id UUID NOT NULL REFERENCES grn_items(id) ON DELETE CASCADE,
  serial_id UUID NOT NULL REFERENCES inventory_serials(id),
  notes TEXT
);

-- Add the FK from inventory_serials to goods_receipt_notes now that it exists
ALTER TABLE inventory_serials ADD CONSTRAINT fk_serial_grn FOREIGN KEY (grn_id) REFERENCES goods_receipt_notes(id);

-- ============================================
-- PURCHASE INVOICES
-- ============================================
CREATE TABLE purchase_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL,
  invoice_date DATE NOT NULL,
  principal_id UUID NOT NULL REFERENCES principals(id),
  po_id UUID REFERENCES purchase_orders(id),
  grn_id UUID REFERENCES goods_receipt_notes(id),
  status pinv_status DEFAULT 'pending',
  subtotal NUMERIC(14,2) DEFAULT 0,
  gst_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(14,2) NOT NULL,
  tds_applicable BOOLEAN DEFAULT false,
  tds_rate NUMERIC(5,2) DEFAULT 0,
  tds_amount NUMERIC(12,2) DEFAULT 0,
  net_payable NUMERIC(14,2) NOT NULL,
  due_date DATE,
  paid_amount NUMERIC(14,2) DEFAULT 0,
  balance_amount NUMERIC(14,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE purchase_invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES purchase_invoices(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL,
  unit_price NUMERIC(12,2) NOT NULL,
  gst_rate NUMERIC(5,2),
  gst_amount NUMERIC(12,2),
  total_amount NUMERIC(14,2)
);

CREATE INDEX idx_pinv_principal ON purchase_invoices(principal_id);
CREATE INDEX idx_pinv_status ON purchase_invoices(status);
CREATE INDEX idx_pinv_due ON purchase_invoices(due_date);

-- ============================================
-- PAYMENTS OUT (Accounts Payable)
-- ============================================
CREATE TABLE payments_out (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number TEXT UNIQUE NOT NULL,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  principal_id UUID NOT NULL REFERENCES principals(id),
  invoice_id UUID REFERENCES purchase_invoices(id),
  amount NUMERIC(14,2) NOT NULL,
  payment_mode payment_mode NOT NULL,
  reference_number TEXT,
  bank_name TEXT,
  tds_deducted NUMERIC(12,2) DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES team_members(id),
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_payout_principal ON payments_out(principal_id);
CREATE INDEX idx_payout_date ON payments_out(payment_date);

-- ============================================
-- INVENTORY BULK
-- ============================================
CREATE TABLE inventory_bulk (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id),
  principal_id UUID NOT NULL REFERENCES principals(id),
  qty_on_hand INTEGER DEFAULT 0,
  qty_reserved INTEGER DEFAULT 0,
  qty_available INTEGER GENERATED ALWAYS AS (qty_on_hand - qty_reserved) STORED,
  reorder_level INTEGER DEFAULT 5,
  last_purchase_price NUMERIC(12,2),
  avg_purchase_price NUMERIC(12,2),
  location TEXT DEFAULT 'RK Mediford Godown',
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(product_id, principal_id)
);

-- ============================================
-- STOCK MOVEMENTS
-- ============================================
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_type movement_type NOT NULL,
  movement_date TIMESTAMPTZ DEFAULT now(),
  product_id UUID NOT NULL REFERENCES products(id),
  serial_id UUID REFERENCES inventory_serials(id),
  qty INTEGER DEFAULT 1,
  from_location TEXT,
  to_location TEXT,
  customer_id UUID REFERENCES customers(id),
  reference_type TEXT,
  reference_id UUID,
  performed_by UUID REFERENCES team_members(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_movement_product ON stock_movements(product_id);
CREATE INDEX idx_movement_serial ON stock_movements(serial_id);
CREATE INDEX idx_movement_date ON stock_movements(movement_date);
CREATE INDEX idx_movement_type ON stock_movements(movement_type);

-- ============================================
-- DOCUMENT SEQUENCES
-- ============================================
CREATE TABLE doc_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type TEXT UNIQUE NOT NULL,
  prefix TEXT NOT NULL,
  current_fy TEXT NOT NULL DEFAULT '2526',
  last_number INTEGER DEFAULT 0
);

INSERT INTO doc_sequences (doc_type, prefix) VALUES
  ('indent', 'IND'),
  ('po', 'PO'),
  ('grn', 'GRN'),
  ('purchase_invoice', 'PINV'),
  ('payment_out', 'PAY'),
  ('sale_quotation', 'QTN'),
  ('sale_order', 'SO'),
  ('sale_invoice', 'SINV'),
  ('delivery_note', 'DN'),
  ('service_ticket', 'SVC'),
  ('amc_contract', 'AMC');

-- ============================================
-- AUTO-NUMBERING FUNCTION
-- ============================================
CREATE OR REPLACE FUNCTION next_doc_number(p_doc_type TEXT, p_principal_code TEXT DEFAULT NULL)
RETURNS TEXT AS $$
DECLARE
  v_prefix TEXT;
  v_fy TEXT;
  v_next INTEGER;
  v_result TEXT;
BEGIN
  UPDATE doc_sequences
  SET last_number = last_number + 1
  WHERE doc_type = p_doc_type
  RETURNING prefix, current_fy, last_number
  INTO v_prefix, v_fy, v_next;

  IF p_principal_code IS NOT NULL THEN
    v_result := v_prefix || '-' || p_principal_code || '-' || v_fy || '-' || LPAD(v_next::TEXT, 4, '0');
  ELSE
    v_result := v_prefix || '-' || v_fy || '-' || LPAD(v_next::TEXT, 4, '0');
  END IF;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- DASHBOARD VIEWS
-- ============================================
CREATE VIEW v_pending_pos AS
SELECT
  po.id, po.po_number, po.po_date, po.status,
  p.name AS principal_name,
  po.total_amount,
  po.expected_delivery_date,
  CURRENT_DATE - po.po_date AS days_since_order
FROM purchase_orders po
JOIN principals p ON p.id = po.principal_id
WHERE po.status IN ('sent', 'acknowledged', 'partially_received')
ORDER BY po.expected_delivery_date;

CREATE VIEW v_ap_aging AS
SELECT
  pi.id, pi.invoice_number, pi.invoice_date, pi.due_date,
  p.name AS principal_name,
  pi.total_amount, pi.paid_amount, pi.balance_amount,
  CURRENT_DATE - pi.due_date AS days_overdue,
  CASE
    WHEN CURRENT_DATE <= pi.due_date THEN 'current'
    WHEN CURRENT_DATE - pi.due_date <= 30 THEN '1-30 days'
    WHEN CURRENT_DATE - pi.due_date <= 60 THEN '31-60 days'
    WHEN CURRENT_DATE - pi.due_date <= 90 THEN '61-90 days'
    ELSE '90+ days'
  END AS aging_bucket
FROM purchase_invoices pi
JOIN principals p ON p.id = pi.principal_id
WHERE pi.status IN ('pending', 'matched', 'partially_paid')
ORDER BY pi.due_date;

CREATE VIEW v_inventory_summary AS
SELECT
  p.name AS product_name,
  p.product_type,
  pr.name AS principal_name,
  p.category,
  COALESCE(
    (SELECT COUNT(*) FROM inventory_serials s WHERE s.product_id = p.id AND s.status = 'in_warehouse'),
    0
  ) AS serial_in_stock,
  COALESCE(
    (SELECT COUNT(*) FROM inventory_serials s WHERE s.product_id = p.id AND s.status = 'demo_deployed'),
    0
  ) AS serial_on_demo,
  COALESCE(
    (SELECT qty_available FROM inventory_bulk b WHERE b.product_id = p.id),
    0
  ) AS bulk_available
FROM products p
JOIN principals pr ON pr.id = p.principal_id
WHERE p.is_active = true
ORDER BY pr.name, p.category, p.name;

CREATE VIEW v_warranty_expiring AS
SELECT
  s.serial_number,
  p.name AS product_name,
  pr.name AS principal_name,
  c.name AS customer_name,
  s.warranty_end,
  s.warranty_end - CURRENT_DATE AS days_remaining
FROM inventory_serials s
JOIN products p ON p.id = s.product_id
JOIN principals pr ON pr.id = s.principal_id
LEFT JOIN customers c ON c.id = s.sold_to_customer_id
WHERE s.warranty_end IS NOT NULL
  AND s.warranty_end BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '90 days'
  AND s.status IN ('sold', 'installed')
ORDER BY s.warranty_end;

-- ============================================
-- ROW LEVEL SECURITY (Phase 1 - Simple)
-- ============================================
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE principals ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE principal_price_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_indents ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_indent_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE goods_receipt_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE grn_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE grn_serials ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments_out ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_serials ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_bulk ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE doc_sequences ENABLE ROW LEVEL SECURITY;

-- Phase 1: Authenticated users can read/write all rows
-- (Fine-grained RLS by role will be added later)
CREATE POLICY "Authenticated users can read all" ON team_members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert" ON team_members FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update" ON team_members FOR UPDATE TO authenticated USING (true);

-- Apply same simple policy to all tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'principals', 'products', 'principal_price_list', 'customers', 'customer_contacts',
      'purchase_indents', 'purchase_indent_items', 'purchase_orders', 'purchase_order_items',
      'goods_receipt_notes', 'grn_items', 'grn_serials',
      'purchase_invoices', 'purchase_invoice_items', 'payments_out',
      'inventory_serials', 'inventory_bulk', 'stock_movements', 'doc_sequences'
    ])
  LOOP
    EXECUTE format('CREATE POLICY "auth_select_%s" ON %I FOR SELECT TO authenticated USING (true)', tbl, tbl);
    EXECUTE format('CREATE POLICY "auth_insert_%s" ON %I FOR INSERT TO authenticated WITH CHECK (true)', tbl, tbl);
    EXECUTE format('CREATE POLICY "auth_update_%s" ON %I FOR UPDATE TO authenticated USING (true)', tbl, tbl);
    EXECUTE format('CREATE POLICY "auth_delete_%s" ON %I FOR DELETE TO authenticated USING (true)', tbl, tbl);
  END LOOP;
END $$;

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_team_members_updated_at BEFORE UPDATE ON team_members FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_principals_updated_at BEFORE UPDATE ON principals FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_purchase_indents_updated_at BEFORE UPDATE ON purchase_indents FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_purchase_orders_updated_at BEFORE UPDATE ON purchase_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_goods_receipt_notes_updated_at BEFORE UPDATE ON goods_receipt_notes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_purchase_invoices_updated_at BEFORE UPDATE ON purchase_invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_inventory_serials_updated_at BEFORE UPDATE ON inventory_serials FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
