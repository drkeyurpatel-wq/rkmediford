import { createClient } from '@/lib/supabase/server'
import { InvoicesClient } from './invoices-client'

export default async function PurchaseInvoicesPage() {
  const supabase = await createClient()

  const { data: invoices } = await supabase
    .from('purchase_invoices')
    .select(
      '*, principal:principals(id, name, short_code), purchase_order:purchase_orders(id, po_number)'
    )
    .order('invoice_date', { ascending: false })

  const { data: principals } = await supabase
    .from('principals')
    .select('id, name, short_code')
    .eq('is_active', true)
    .order('name')

  return (
    <InvoicesClient
      invoices={invoices || []}
      principals={principals || []}
    />
  )
}
