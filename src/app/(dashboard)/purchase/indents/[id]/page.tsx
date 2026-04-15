import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { IndentDetailClient } from './indent-detail-client'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function IndentDetailPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: indent, error } = await supabase
    .from('purchase_indents')
    .select(
      `*,
      raised_by_member:team_members!raised_by(id, full_name),
      approved_by_member:team_members!approved_by(id, full_name),
      items:purchase_indent_items(
        *,
        product:products(id, name, product_code, principal_id, principal:principals(id, name, short_code))
      )`
    )
    .eq('id', id)
    .single()

  if (error || !indent) {
    notFound()
  }

  return <IndentDetailClient indent={indent} />
}
