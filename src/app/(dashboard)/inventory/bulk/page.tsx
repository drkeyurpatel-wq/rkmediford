import { createClient } from '@/lib/supabase/server'
import { BulkClient } from './bulk-client'

export default async function BulkInventoryPage() {
  const supabase = await createClient()

  const { data: bulkItems } = await supabase
    .from('inventory_bulk')
    .select(
      '*, product:products(id, name, product_code, product_type, unit), principal:principals(id, name, short_code)'
    )
    .order('updated_at', { ascending: false })

  const { data: principals } = await supabase
    .from('principals')
    .select('id, name, short_code')
    .eq('is_active', true)
    .order('name')

  return (
    <BulkClient
      bulkItems={bulkItems || []}
      principals={principals || []}
    />
  )
}
