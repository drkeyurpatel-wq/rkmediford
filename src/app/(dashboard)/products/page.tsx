import { createClient } from '@/lib/supabase/server'
import { ProductsClient } from './products-client'

export default async function ProductsPage() {
  const supabase = await createClient()

  const { data: products } = await supabase
    .from('products')
    .select('*, principal:principals(id, name, short_code)')
    .order('name')

  const { data: principals } = await supabase
    .from('principals')
    .select('id, name, short_code')
    .eq('is_active', true)
    .order('name')

  return <ProductsClient products={products || []} principals={principals || []} />
}
