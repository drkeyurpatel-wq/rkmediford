import { createClient } from '@/lib/supabase/server'
import { SerialsClient } from './serials-client'

export default async function SerialsPage() {
  const supabase = await createClient()

  const { data: serials } = await supabase
    .from('inventory_serials')
    .select(
      '*, product:products(id, name, product_code, product_type), principal:principals(id, name, short_code)'
    )
    .order('created_at', { ascending: false })

  const { data: principals } = await supabase
    .from('principals')
    .select('id, name, short_code')
    .eq('is_active', true)
    .order('name')

  // Fetch status counts for summary cards
  const { count: inWarehouseCount } = await supabase
    .from('inventory_serials')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'in_warehouse')

  const { count: demoDeployedCount } = await supabase
    .from('inventory_serials')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'demo_deployed')

  const { count: soldCount } = await supabase
    .from('inventory_serials')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'sold')

  const { count: installedCount } = await supabase
    .from('inventory_serials')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'installed')

  const { count: totalCount } = await supabase
    .from('inventory_serials')
    .select('id', { count: 'exact', head: true })

  return (
    <SerialsClient
      serials={serials || []}
      principals={principals || []}
      statusCounts={{
        in_warehouse: inWarehouseCount ?? 0,
        demo_deployed: demoDeployedCount ?? 0,
        sold: soldCount ?? 0,
        installed: installedCount ?? 0,
        total: totalCount ?? 0,
      }}
    />
  )
}
