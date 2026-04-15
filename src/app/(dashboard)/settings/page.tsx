import { createClient } from '@/lib/supabase/server'
import { SettingsClient } from './settings-client'

export default async function SettingsPage() {
  const supabase = await createClient()

  const [teamMembersResult, docSequencesResult] = await Promise.all([
    supabase
      .from('team_members')
      .select('*')
      .order('full_name'),

    supabase
      .from('doc_sequences')
      .select('*')
      .order('doc_type'),
  ])

  return (
    <SettingsClient
      teamMembers={teamMembersResult.data || []}
      docSequences={docSequencesResult.data || []}
    />
  )
}
