'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Send, CheckCircle, FileText, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import type { POStatus } from '@/types/database'

interface POStatusActionsProps {
  orderId: string
  status: POStatus
}

export function POStatusActions({ orderId, status }: POStatusActionsProps) {
  const router = useRouter()
  const [updating, setUpdating] = useState(false)

  async function updateStatus(newStatus: POStatus) {
    setUpdating(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('purchase_orders')
        .update({ status: newStatus })
        .eq('id', orderId)

      if (error) throw error

      const labels: Record<string, string> = {
        sent: 'Marked as Sent',
        acknowledged: 'Marked as Acknowledged',
      }
      toast.success(labels[newStatus] || 'Status updated')
      router.refresh()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred'
      toast.error('Failed to update status', { description: message })
    } finally {
      setUpdating(false)
    }
  }

  if (status === 'draft') {
    return (
      <Button onClick={() => updateStatus('sent')} disabled={updating}>
        {updating ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Send className="mr-2 h-4 w-4" />
        )}
        Mark as Sent
      </Button>
    )
  }

  if (status === 'sent') {
    return (
      <Button onClick={() => updateStatus('acknowledged')} disabled={updating}>
        {updating ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <CheckCircle className="mr-2 h-4 w-4" />
        )}
        Mark as Acknowledged
      </Button>
    )
  }

  if (status === 'acknowledged' || status === 'partially_received') {
    return (
      <Button asChild>
        <Link href={`/purchase/grn/new?po_id=${orderId}`}>
          <FileText className="mr-2 h-4 w-4" />
          Create GRN
        </Link>
      </Button>
    )
  }

  return null
}
