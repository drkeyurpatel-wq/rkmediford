'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus, Eye, FileText, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { DataTableShell } from '@/components/layout/data-table-shell'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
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
import type { PurchaseInvoice, Principal, PInvStatus } from '@/types/database'

interface InvoicesClientProps {
  invoices: PurchaseInvoice[]
  principals: Pick<Principal, 'id' | 'name' | 'short_code'>[]
}

const INVOICE_STATUSES: { value: PInvStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'matched', label: 'Matched' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
]

function formatStatus(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function isOverdue(invoice: PurchaseInvoice): boolean {
  if (!invoice.due_date) return false
  if (invoice.status === 'paid') return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(invoice.due_date)
  due.setHours(0, 0, 0, 0)
  return due < today
}

export function InvoicesClient({ invoices, principals }: InvoicesClientProps) {
  const [search, setSearch] = useState('')
  const [principalFilter, setPrincipalFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      const matchesSearch =
        !search || inv.invoice_number.toLowerCase().includes(search.toLowerCase())
      const matchesPrincipal =
        principalFilter === 'all' || inv.principal_id === principalFilter
      const matchesStatus =
        statusFilter === 'all' || inv.status === statusFilter
      return matchesSearch && matchesPrincipal && matchesStatus
    })
  }, [invoices, search, principalFilter, statusFilter])

  const totalBalance = useMemo(() => {
    return filtered.reduce((sum, inv) => sum + (inv.balance_amount || 0), 0)
  }, [filtered])

  const overdueCount = useMemo(() => {
    return filtered.filter(isOverdue).length
  }, [filtered])

  return (
    <div>
      <PageHeader title="Purchase Invoices" description="Manage invoices from principals and track payments">
        <Link href="/purchase/invoices/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Record Invoice
          </Button>
        </Link>
      </PageHeader>

      {overdueCount > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4" />
          <span>
            <strong>{overdueCount}</strong> invoice{overdueCount > 1 ? 's' : ''} overdue
          </span>
        </div>
      )}

      <DataTableShell
        searchPlaceholder="Search invoice number..."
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
                {INVOICE_STATUSES.map((s) => (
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
            icon={FileText}
            title="No invoices found"
            description={
              invoices.length === 0
                ? 'Record your first purchase invoice to get started.'
                : 'Try adjusting your search or filters.'
            }
            action={
              invoices.length === 0 ? (
                <Link href="/purchase/invoices/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Record Invoice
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
                  <TableHead>Invoice Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead>PO Number</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((inv) => {
                  const overdue = isOverdue(inv)
                  return (
                    <TableRow
                      key={inv.id}
                      className={overdue ? 'bg-red-50 hover:bg-red-100' : undefined}
                    >
                      <TableCell className="font-medium">
                        {inv.invoice_number}
                      </TableCell>
                      <TableCell>{formatDate(inv.invoice_date)}</TableCell>
                      <TableCell>{inv.principal?.name ?? '-'}</TableCell>
                      <TableCell>
                        {inv.purchase_order ? (
                          <Link
                            href={`/purchase/orders/${inv.po_id}`}
                            className="text-blue-600 hover:underline"
                          >
                            {inv.purchase_order.po_number}
                          </Link>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(inv.total_amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(inv.paid_amount)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(inv.balance_amount)}
                      </TableCell>
                      <TableCell>
                        <span className={overdue ? 'font-semibold text-red-600' : ''}>
                          {formatDate(inv.due_date)}
                        </span>
                        {overdue && (
                          <span className="ml-1 text-xs text-red-500">Overdue</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={getStatusColor(inv.status)}
                        >
                          {formatStatus(inv.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/purchase/invoices/${inv.id}`}>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={6} className="text-right font-semibold">
                    Total Outstanding Balance
                  </TableCell>
                  <TableCell className="text-right font-bold text-lg">
                    {formatCurrency(totalBalance)}
                  </TableCell>
                  <TableCell colSpan={3} />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        )}
      </DataTableShell>
    </div>
  )
}
