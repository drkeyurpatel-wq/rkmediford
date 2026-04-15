import { createClient } from '@/lib/supabase/server'
import { PrincipalsClient } from './principals-client'

export default async function PrincipalsPage() {
  const supabase = await createClient()
  const { data: principals } = await supabase
    .from('principals')
    .select('*')
    .order('name')

  return <PrincipalsClient principals={principals || []} />
}
