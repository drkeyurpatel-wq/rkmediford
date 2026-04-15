import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { CustomerDetailClient } from './customer-detail-client'

interface Props {
  params: { id: string }
}

export default async function CustomerDetailPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: customer, error } = await supabase
    .from('customers')
    .select('*, customer_contacts(*)')
    .eq('id', id)
    .single()

  if (error || !customer) {
    notFound()
  }

  // Fetch installed equipment: serials where sold_to or location matches this customer
  const { data: serials } = await supabase
    .from('inventory_serials')
    .select('*, product:products(id, name, product_code, principal_id, principal:principals(id, name, short_code))')
    .or(`sold_to_customer_id.eq.${id},location_customer_id.eq.${id}`)
    .order('updated_at', { ascending: false })

  return (
    <CustomerDetailClient
      customer={customer}
      installedEquipment={serials || []}
    />
  )
}
