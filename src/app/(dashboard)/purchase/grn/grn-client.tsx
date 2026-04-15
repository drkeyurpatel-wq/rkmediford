'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Eye, ClipboardList } from 'lucide-react'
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
import { formatDate, getStatusColor } from '@/lib/utils'
import type { GoodsReceiptNote } from '@/types/database'

interface GRNClientProps {
  grns: GoodsReceiptNote[]
}

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function GRNClient({ grns }: GRNClientProps) {
  const router = useRouter()
  const [search, setSearch] = useState('')

  const filtered = grns.filter((grn) => {
    const term = search.toLowerCase()
    return (
      grn.grn_number.toLowerCase().includes(term) ||
      grn.purchase_order?.po_number?.toLowerCase().includes(term) ||
      grn.principal?.name?.toLowerCase().includes(term)
    )
  })

  return (
    <div>
      <PageHeader
        title="Goods Receipt Notes"
        description="Receive goods against purchase orders"
      >
        <Button asChild>
          <Link href="/purchase/grn/new">
            <Plus className="mr-2 h-4 w-4" />
            New GRN
          </Link>
        </Button>
      </PageHeader>

      {grns.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No goods receipts yet"
          description="Create a GRN when you receive goods against a purchase order."
          action={
            <Button asChild>
              <Link href="/purchase/grn/new">
                <Plus className="mr-2 h-4 w-4" />
                New GRN
              </Link>
            </Button>
          }
        />
      ) : (
        <DataTableShell
          searchPlaceholder="Search by GRN number, PO number, or principal..."
          searchValue={search}
          onSearchChange={setSearch}
        >
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>GRN Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>PO Number</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      No results found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((grn) => (
                    <TableRow key={grn.id}>
                      <TableCell className="font-medium">{grn.grn_number}</TableCell>
                      <TableCell>{formatDate(grn.grn_date)}</TableCell>
                      <TableCell>
                        {grn.purchase_order ? (
                          <Link
                            href={`/purchase/orders/${grn.po_id}`}
                            className="text-blue-600 hover:underline"
                          >
                            {grn.purchase_order.po_number}
                          </Link>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>{grn.principal?.name || '-'}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(grn.status)}>
                          {formatStatus(grn.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => router.push(`/purchase/grn/${grn.id}`)}
                        >
                          <Eye className="mr-1 h-4 w-4" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </DataTableShell>
      )}
    </div>
  )
}
