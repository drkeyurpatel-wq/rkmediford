import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { GRNDetail } from './grn-detail'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function GRNDetailPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  // Fetch GRN with related data
  const { data: grn } = await supabase
    .from('goods_receipt_notes')
    .select(
      `*,
      principal:principals(id, name, short_code),
      purchase_order:purchase_orders(id, po_number, po_date, status, total_amount),
      received_by_member:team_members!goods_receipt_notes_received_by_fkey(id, full_name),
      items:grn_items(
        *,
        product:products(id, name, product_code, product_type, unit),
        serials:grn_serials(
          id,
          serial_id,
          notes,
          serial:inventory_serials(id, serial_number, status)
        )
      )`
    )
    .eq('id', id)
    .single()

  if (!grn) {
    notFound()
  }

  return <GRNDetail grn={grn} />
}
