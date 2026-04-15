export type Role = 'admin' | 'purchase' | 'sales' | 'service' | 'warehouse' | 'accounts' | 'field_rep'
export type ProductType = 'equipment' | 'consumable' | 'spare_part'
export type CustomerType = 'private_hospital' | 'govt_hospital' | 'clinic' | 'lab' | 'govt_institution' | 'other'
export type IndentStatus = 'draft' | 'submitted' | 'approved' | 'po_created' | 'cancelled'
export type POStatus = 'draft' | 'sent' | 'acknowledged' | 'partially_received' | 'fully_received' | 'cancelled'
export type GRNStatus = 'draft' | 'inspected' | 'accepted' | 'rejected' | 'partial_accept'
export type PInvStatus = 'pending' | 'matched' | 'disputed' | 'paid' | 'partially_paid'
export type PaymentMode = 'neft' | 'rtgs' | 'cheque' | 'upi' | 'cash' | 'lc' | 'advance'
export type SerialStatus = 'in_warehouse' | 'demo_deployed' | 'reserved' | 'sold' | 'installed' | 'in_service' | 'in_transit' | 'scrapped' | 'returned_to_principal'
export type MovementType = 'grn_inward' | 'sale_outward' | 'demo_out' | 'demo_return' | 'service_out' | 'service_return' | 'transfer' | 'adjustment' | 'scrap' | 'return_to_principal'

export interface TeamMember {
  id: string
  auth_user_id: string | null
  full_name: string
  phone: string | null
  email: string | null
  role: Role
  designation: string | null
  department: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Principal {
  id: string
  name: string
  short_code: string
  contact_person: string | null
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  state: string
  gstin: string | null
  pan: string | null
  payment_terms_days: number
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  principal_id: string
  name: string
  product_code: string | null
  sku: string | null
  product_type: ProductType
  category: string | null
  sub_category: string | null
  hsn_code: string | null
  gst_rate: number
  unit: string
  description: string | null
  specifications: Record<string, string> | null
  warranty_months: number
  is_active: boolean
  created_at: string
  updated_at: string
  // Joined fields
  principal?: Principal
}

export interface PrincipalPriceList {
  id: string
  product_id: string
  principal_id: string
  base_price: number
  currency: string
  effective_from: string
  effective_to: string | null
  notes: string | null
  created_at: string
}

export interface Customer {
  id: string
  name: string
  customer_type: CustomerType
  address: string | null
  city: string | null
  state: string
  pin_code: string | null
  gstin: string | null
  pan: string | null
  payment_terms_days: number
  credit_limit: number | null
  is_gem_registered: boolean
  gem_buyer_id: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  // Joined fields
  customer_contacts?: CustomerContact[]
}

export interface CustomerContact {
  id: string
  customer_id: string
  name: string
  designation: string | null
  department: string | null
  phone: string | null
  email: string | null
  is_primary: boolean
  is_decision_maker: boolean
  created_at: string
}

export interface PurchaseIndent {
  id: string
  indent_number: string
  indent_date: string
  raised_by: string | null
  approved_by: string | null
  status: IndentStatus
  reason: string | null
  reference_text: string | null
  notes: string | null
  created_at: string
  updated_at: string
  // Joined fields
  raised_by_member?: TeamMember
  approved_by_member?: TeamMember
  items?: PurchaseIndentItem[]
}

export interface PurchaseIndentItem {
  id: string
  indent_id: string
  product_id: string
  qty: number
  estimated_price: number | null
  notes: string | null
  // Joined
  product?: Product
}

export interface PurchaseOrder {
  id: string
  po_number: string
  po_date: string
  principal_id: string
  indent_id: string | null
  status: POStatus
  subtotal: number
  gst_amount: number
  total_amount: number
  payment_terms: string | null
  expected_delivery_date: string | null
  delivery_address: string
  notes: string | null
  created_by: string | null
  approved_by: string | null
  created_at: string
  updated_at: string
  // Joined
  principal?: Principal
  indent?: PurchaseIndent
  items?: PurchaseOrderItem[]
  created_by_member?: TeamMember
}

export interface PurchaseOrderItem {
  id: string
  po_id: string
  product_id: string
  qty: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
  qty_received: number
  notes: string | null
  // Joined
  product?: Product
}

export interface GoodsReceiptNote {
  id: string
  grn_number: string
  grn_date: string
  po_id: string
  principal_id: string
  status: GRNStatus
  received_by: string | null
  inspected_by: string | null
  inspection_notes: string | null
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  purchase_order?: PurchaseOrder
  principal?: Principal
  items?: GRNItem[]
  received_by_member?: TeamMember
}

export interface GRNItem {
  id: string
  grn_id: string
  po_item_id: string | null
  product_id: string
  qty_received: number
  qty_accepted: number
  qty_rejected: number
  rejection_reason: string | null
  notes: string | null
  // Joined
  product?: Product
  serials?: GRNSerial[]
}

export interface GRNSerial {
  id: string
  grn_item_id: string
  serial_id: string
  notes: string | null
}

export interface PurchaseInvoice {
  id: string
  invoice_number: string
  invoice_date: string
  principal_id: string
  po_id: string | null
  grn_id: string | null
  status: PInvStatus
  subtotal: number
  gst_amount: number
  total_amount: number
  tds_applicable: boolean
  tds_rate: number
  tds_amount: number
  net_payable: number
  due_date: string | null
  paid_amount: number
  balance_amount: number
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  principal?: Principal
  purchase_order?: PurchaseOrder
  grn?: GoodsReceiptNote
  items?: PurchaseInvoiceItem[]
}

export interface PurchaseInvoiceItem {
  id: string
  invoice_id: string
  product_id: string
  qty: number
  unit_price: number
  gst_rate: number | null
  gst_amount: number | null
  total_amount: number | null
  // Joined
  product?: Product
}

export interface PaymentOut {
  id: string
  payment_number: string
  payment_date: string
  principal_id: string
  invoice_id: string | null
  amount: number
  payment_mode: PaymentMode
  reference_number: string | null
  bank_name: string | null
  tds_deducted: number
  notes: string | null
  created_by: string | null
  created_at: string
  // Joined
  principal?: Principal
  invoice?: PurchaseInvoice
  created_by_member?: TeamMember
}

export interface InventorySerial {
  id: string
  product_id: string
  serial_number: string
  batch_number: string | null
  principal_id: string
  status: SerialStatus
  location: string
  location_customer_id: string | null
  po_id: string | null
  grn_id: string | null
  purchase_price: number | null
  purchase_date: string | null
  sold_to_customer_id: string | null
  sale_price: number | null
  sale_date: string | null
  sale_invoice_number: string | null
  warranty_start: string | null
  warranty_end: string | null
  warranty_months: number | null
  amc_status: string | null
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  product?: Product
  principal?: Principal
  location_customer?: Customer
  sold_to_customer?: Customer
}

export interface InventoryBulk {
  id: string
  product_id: string
  principal_id: string
  qty_on_hand: number
  qty_reserved: number
  qty_available: number
  reorder_level: number
  last_purchase_price: number | null
  avg_purchase_price: number | null
  location: string
  updated_at: string
  // Joined
  product?: Product
  principal?: Principal
}

export interface StockMovement {
  id: string
  movement_type: MovementType
  movement_date: string
  product_id: string
  serial_id: string | null
  qty: number
  from_location: string | null
  to_location: string | null
  customer_id: string | null
  reference_type: string | null
  reference_id: string | null
  performed_by: string | null
  notes: string | null
  created_at: string
  // Joined
  product?: Product
  serial?: InventorySerial
  customer?: Customer
  performed_by_member?: TeamMember
}

export interface DocSequence {
  id: string
  doc_type: string
  prefix: string
  current_fy: string
  last_number: number
}
