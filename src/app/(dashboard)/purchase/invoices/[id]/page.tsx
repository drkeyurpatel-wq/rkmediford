import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { InvoiceDetailClient } from './invoice-detail-client'

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  const { data: invoice } = await supabase
    .from('purchase_invoices')
    .select(`
      *,
      principal:principals(id, name, short_code),
      purchase_order:purchase_orders(id, po_number, total_amount),
      grn:goods_receipt_notes(id, grn_number)
    `)
    .eq('id', id)
    .single()

  if (!invoice) notFound()

  const { data: items } = await supabase
    .from('purchase_invoice_items')
    .select('*, product:products(name, product_code)')
    .eq('invoice_id', id)

  const { data: payments } = await supabase
    .from('payments_out')
    .select('*')
    .eq('invoice_id', id)
    .order('payment_date', { ascending: false })

  // 3-way match data
  let poItems: any[] = []
  let grnQtyTotal = 0
  if (invoice.po_id) {
    const { data } = await supabase
      .from('purchase_order_items')
      .select('qty, unit_price, total_amount')
      .eq('po_id', invoice.po_id)
    poItems = data || []

    const { data: grns } = await supabase
      .from('goods_receipt_notes')
      .select('id')
      .eq('po_id', invoice.po_id)
    if (grns) {
      const grnIds = grns.map((g) => g.id)
      if (grnIds.length > 0) {
        const { data: gItems } = await supabase
          .from('grn_items')
          .select('qty_received, grn_id')
          .in('grn_id', grnIds)
        grnQtyTotal = (gItems || []).reduce((s, i) => s + i.qty_received, 0)
      }
    }
  }

  return (
    <InvoiceDetailClient
      invoice={invoice as any}
      items={items || []}
      payments={payments || []}
      poTotal={poItems.reduce((s: number, i: any) => s + (i.total_amount || 0), 0)}
      poQtyTotal={poItems.reduce((s: number, i: any) => s + i.qty, 0)}
      grnQtyTotal={grnQtyTotal}
    />
  )
}
