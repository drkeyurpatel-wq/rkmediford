import { createClient } from '@/lib/supabase/server'
import { IndentsClient } from './indents-client'

export default async function IndentsPage() {
  const supabase = await createClient()

  const { data: indents } = await supabase
    .from('purchase_indents')
    .select('*, raised_by_member:team_members!raised_by(full_name), items:purchase_indent_items(id)')
    .order('created_at', { ascending: false })

  return <IndentsClient indents={indents || []} />
}
