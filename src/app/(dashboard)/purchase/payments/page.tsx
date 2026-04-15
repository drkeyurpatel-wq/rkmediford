import { createClient } from '@/lib/supabase/server'
import { PaymentsClient } from './payments-client'

export default async function PaymentsPage() {
  const supabase = await createClient()

  const { data: payments } = await supabase
    .from('payments_out')
    .select(
      '*, principal:principals(id, name, short_code), invoice:purchase_invoices(id, invoice_number, net_payable, paid_amount, balance_amount, due_date, status)'
    )
    .order('created_at', { ascending: false })

  const { data: principals } = await supabase
    .from('principals')
    .select('id, name, short_code')
    .eq('is_active', true)
    .order('name')

  const { data: unpaidInvoices } = await supabase
    .from('purchase_invoices')
    .select(
      'id, invoice_number, principal_id, net_payable, paid_amount, balance_amount, due_date, status, invoice_date, principal:principals(id, name, short_code)'
    )
    .in('status', ['pending', 'partially_paid', 'matched'])
    .order('due_date', { ascending: true })

  // Normalize the principal join from array to single object (Supabase returns arrays for some joins)
  const normalizedInvoices = (unpaidInvoices || []).map((inv: any) => ({
    ...inv,
    principal: Array.isArray(inv.principal) ? inv.principal[0] : inv.principal,
  }))

  return (
    <PaymentsClient
      payments={payments || []}
      principals={principals || []}
      unpaidInvoices={normalizedInvoices}
    />
  )
}
