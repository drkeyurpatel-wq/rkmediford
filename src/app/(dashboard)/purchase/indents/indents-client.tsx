'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  Plus,
  MoreHorizontal,
  Eye,
  CheckCircle,
  XCircle,
  ClipboardList,
} from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { DataTableShell } from '@/components/layout/data-table-shell'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatDate, getStatusColor } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import type { IndentStatus } from '@/types/database'

interface IndentRow {
  id: string
  indent_number: string
  indent_date: string
  status: IndentStatus
  reason: string | null
  raised_by_member: { full_name: string } | null
  items: { id: string }[]
}

interface IndentsClientProps {
  indents: IndentRow[]
}

const INDENT_STATUSES: { value: IndentStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'approved', label: 'Approved' },
  { value: 'po_created', label: 'PO Created' },
  { value: 'cancelled', label: 'Cancelled' },
]

const REASON_LABELS: Record<string, string> = {
  customer_order: 'Customer Order',
  stock_replenish: 'Stock Replenish',
  demo_request: 'Demo Request',
}

function formatStatus(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function IndentsClient({ indents }: IndentsClientProps) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const filtered = indents.filter((indent) => {
    const matchesSearch =
      !search ||
      indent.indent_number.toLowerCase().includes(search.toLowerCase())
    const matchesStatus =
      statusFilter === 'all' || indent.status === statusFilter
    return matchesSearch && matchesStatus
  })

  async function handleCancel(id: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('purchase_indents')
      .update({ status: 'cancelled' as IndentStatus })
      .eq('id', id)

    if (error) {
      toast.error('Failed to cancel indent', { description: error.message })
      return
    }

    toast.success('Indent cancelled successfully')
    router.refresh()
  }

  async function handleApprove(id: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('purchase_indents')
      .update({ status: 'approved' as IndentStatus })
      .eq('id', id)

    if (error) {
      toast.error('Failed to approve indent', { description: error.message })
      return
    }

    toast.success('Indent approved successfully')
    router.refresh()
  }

  return (
    <div>
      <PageHeader title="Purchase Indents" description="Manage purchase indent requests">
        <Link href="/purchase/indents/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Indent
          </Button>
        </Link>
      </PageHeader>

      <DataTableShell
        searchPlaceholder="Search by indent number..."
        searchValue={search}
        onSearchChange={setSearch}
        filterContent={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {INDENT_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No indents found"
            description={
              search || statusFilter !== 'all'
                ? 'Try adjusting your search or filters.'
                : 'Get started by creating your first purchase indent.'
            }
            action={
              !search && statusFilter === 'all' ? (
                <Link href="/purchase/indents/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    New Indent
                  </Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Indent Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Raised By</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[70px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((indent) => (
                  <TableRow key={indent.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/purchase/indents/${indent.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {indent.indent_number}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDate(indent.indent_date)}</TableCell>
                    <TableCell>
                      {indent.raised_by_member?.full_name || '-'}
                    </TableCell>
                    <TableCell>
                      {indent.reason
                        ? REASON_LABELS[indent.reason] || indent.reason
                        : '-'}
                    </TableCell>
                    <TableCell>
                      {indent.items?.length || 0}{' '}
                      {(indent.items?.length || 0) === 1 ? 'item' : 'items'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={getStatusColor(indent.status)}
                      >
                        {formatStatus(indent.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Open menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() =>
                              router.push(`/purchase/indents/${indent.id}`)
                            }
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </DropdownMenuItem>
                          {indent.status === 'submitted' && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleApprove(indent.id)}
                              >
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Approve
                              </DropdownMenuItem>
                            </>
                          )}
                          {(indent.status === 'draft' ||
                            indent.status === 'submitted') && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-red-600"
                                onClick={() => handleCancel(indent.id)}
                              >
                                <XCircle className="mr-2 h-4 w-4" />
                                Cancel
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DataTableShell>
    </div>
  )
}
