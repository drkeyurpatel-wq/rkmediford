import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { SerialDetailClient } from './serial-detail-client'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function SerialDetailPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  // Fetch serial with full joins
  const { data: serial } = await supabase
    .from('inventory_serials')
    .select(
      `*,
      product:products(id, name, product_code, product_type, category, unit, warranty_months),
      principal:principals(id, name, short_code),
      location_customer:customers!inventory_serials_location_customer_id_fkey(id, name, city, state),
      sold_to_customer:customers!inventory_serials_sold_to_customer_id_fkey(id, name, city, state)`
    )
    .eq('id', id)
    .single()

  if (!serial) {
    notFound()
  }

  // Fetch PO and GRN references if available
  let poNumber: string | null = null
  let grnNumber: string | null = null

  if (serial.po_id) {
    const { data: po } = await supabase
      .from('purchase_orders')
      .select('po_number')
      .eq('id', serial.po_id)
      .single()
    poNumber = po?.po_number || null
  }

  if (serial.grn_id) {
    const { data: grn } = await supabase
      .from('goods_receipt_notes')
      .select('grn_number')
      .eq('id', serial.grn_id)
      .single()
    grnNumber = grn?.grn_number || null
  }

  // Fetch stock movements for this serial
  const { data: movements } = await supabase
    .from('stock_movements')
    .select(
      '*, performed_by_member:team_members!stock_movements_performed_by_fkey(id, full_name)'
    )
    .eq('serial_id', id)
    .order('movement_date', { ascending: false })

  return (
    <SerialDetailClient
      serial={serial}
      movements={movements || []}
      poNumber={poNumber}
      grnNumber={grnNumber}
    />
  )
}
