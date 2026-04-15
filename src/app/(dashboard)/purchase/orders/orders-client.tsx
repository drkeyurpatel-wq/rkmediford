'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus, Eye, ShoppingCart } from 'lucide-react'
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
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import type { PurchaseOrder, Principal, POStatus } from '@/types/database'

interface OrdersClientProps {
  orders: (PurchaseOrder & { items?: { id: string }[] })[]
  principals: Pick<Principal, 'id' | 'name' | 'short_code'>[]
}

const PO_STATUSES: { value: POStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Sent' },
  { value: 'acknowledged', label: 'Acknowledged' },
  { value: 'partially_received', label: 'Partially Received' },
  { value: 'fully_received', label: 'Fully Received' },
  { value: 'cancelled', label: 'Cancelled' },
]

function formatStatus(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function OrdersClient({ orders, principals }: OrdersClientProps) {
  const [search, setSearch] = useState('')
  const [principalFilter, setPrincipalFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const matchesSearch =
        !search || o.po_number.toLowerCase().includes(search.toLowerCase())
      const matchesPrincipal =
        principalFilter === 'all' || o.principal_id === principalFilter
      const matchesStatus =
        statusFilter === 'all' || o.status === statusFilter
      return matchesSearch && matchesPrincipal && matchesStatus
    })
  }, [orders, search, principalFilter, statusFilter])

  return (
    <div>
      <PageHeader title="Purchase Orders" description="Manage purchase orders to principals">
        <Link href="/purchase/orders/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New PO
          </Button>
        </Link>
      </PageHeader>

      <DataTableShell
        searchPlaceholder="Search PO number..."
        searchValue={search}
        onSearchChange={setSearch}
        filterContent={
          <>
            <Select value={principalFilter} onValueChange={setPrincipalFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Principals" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Principals</SelectItem>
                {principals.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {PO_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No purchase orders found"
            description={
              orders.length === 0
                ? 'Create your first purchase order to get started.'
                : 'Try adjusting your search or filters.'
            }
            action={
              orders.length === 0 ? (
                <Link href="/purchase/orders/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    New PO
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
                  <TableHead>PO Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead className="text-center">Items</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">GST</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Expected Delivery</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium">
                      {order.po_number}
                    </TableCell>
                    <TableCell>{formatDate(order.po_date)}</TableCell>
                    <TableCell>{order.principal?.name ?? '-'}</TableCell>
                    <TableCell className="text-center">
                      {order.items?.length ?? 0}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(order.subtotal)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(order.gst_amount)}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(order.total_amount)}
                    </TableCell>
                    <TableCell>
                      {formatDate(order.expected_delivery_date)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={getStatusColor(order.status)}
                      >
                        {formatStatus(order.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/purchase/orders/${order.id}`}>
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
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
