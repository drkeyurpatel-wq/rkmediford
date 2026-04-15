import { createClient } from '@/lib/supabase/server'
import { GRNClient } from './grn-client'

export default async function GRNPage() {
  const supabase = await createClient()

  const { data: grns } = await supabase
    .from('goods_receipt_notes')
    .select(
      '*, principal:principals(id, name, short_code), purchase_order:purchase_orders(id, po_number)'
    )
    .order('created_at', { ascending: false })

  return <GRNClient grns={grns || []} />
}
