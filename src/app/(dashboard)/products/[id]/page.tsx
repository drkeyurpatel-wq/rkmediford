import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { ProductDetailClient } from './product-detail-client'

interface Props {
  params: Promise<{ id: string }>
}

export default async function ProductDetailPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  // Fetch product with principal
  const { data: product } = await supabase
    .from('products')
    .select('*, principal:principals(id, name, short_code)')
    .eq('id', id)
    .single()

  if (!product) notFound()

  // Fetch price list history
  const { data: priceHistory } = await supabase
    .from('principal_price_list')
    .select('*')
    .eq('product_id', id)
    .order('effective_from', { ascending: false })

  // Fetch inventory serials for this product
  const { data: serials } = await supabase
    .from('inventory_serials')
    .select('*')
    .eq('product_id', id)
    .order('created_at', { ascending: false })

  // Serial count
  const serialCount = serials?.length || 0

  return (
    <ProductDetailClient
      product={product}
      priceHistory={priceHistory || []}
      serials={serials || []}
      serialCount={serialCount}
    />
  )
}
