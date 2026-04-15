import { createClient } from '@/lib/supabase/server'
import { OrdersClient } from './orders-client'

export default async function PurchaseOrdersPage() {
  const supabase = await createClient()

  const { data: orders } = await supabase
    .from('purchase_orders')
    .select('*, principal:principals(id, name, short_code), items:purchase_order_items(id)')
    .order('po_date', { ascending: false })

  const { data: principals } = await supabase
    .from('principals')
    .select('id, name, short_code')
    .eq('is_active', true)
    .order('name')

  return (
    <OrdersClient
      orders={orders || []}
      principals={principals || []}
    />
  )
}
