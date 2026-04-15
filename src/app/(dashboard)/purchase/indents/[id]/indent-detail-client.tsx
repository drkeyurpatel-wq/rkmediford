'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Send,
  CheckCircle,
  XCircle,
  ShoppingCart,
  Loader2,
  ClipboardList,
} from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import type { PurchaseIndent, IndentStatus } from '@/types/database'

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

interface IndentDetailClientProps {
  indent: PurchaseIndent
}

export function IndentDetailClient({ indent }: IndentDetailClientProps) {
  const router = useRouter()
  const [updating, setUpdating] = useState(false)

  const estimatedTotal = (indent.items || []).reduce((sum, item) => {
    if (!item.estimated_price) return sum
    return sum + item.qty * item.estimated_price
  }, 0)

  async function handleStatusChange(newStatus: IndentStatus) {
    setUpdating(true)
    const supabase = createClient()

    const updateData: Record<string, unknown> = { status: newStatus }
    if (newStatus === 'approved') {
      // approved_by could be set to the current user if we had session info,
      // but we keep it simple for now
      updateData.updated_at = new Date().toISOString()
    }

    const { error } = await supabase
      .from('purchase_indents')
      .update(updateData)
      .eq('id', indent.id)

    if (error) {
      toast.error(`Failed to update status`, { description: error.message })
      setUpdating(false)
      return
    }

    const messages: Record<string, string> = {
      submitted: 'Indent submitted for approval',
      approved: 'Indent approved successfully',
      cancelled: 'Indent cancelled',
    }
    toast.success(messages[newStatus] || 'Status updated')
    router.refresh()
    setUpdating(false)
  }

  return (
    <div>
      <PageHeader title={indent.indent_number} description="Purchase Indent Details">
        <Link href="/purchase/indents">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to List
          </Button>
        </Link>
      </PageHeader>

      <div className="space-y-6">
        {/* Status & Workflow Actions */}
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
            <div className="flex items-center gap-3">
              <ClipboardList className="h-5 w-5 text-gray-500" />
              <span className="text-sm font-medium text-gray-500">Status:</span>
              <Badge
                variant="secondary"
                className={getStatusColor(indent.status)}
              >
                {formatStatus(indent.status)}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              {indent.status === 'draft' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={updating}
                    onClick={() => handleStatusChange('cancelled')}
                  >
                    {updating ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="mr-2 h-4 w-4" />
                    )}
                    Cancel Indent
                  </Button>
                  <Button
                    size="sm"
                    disabled={updating}
                    onClick={() => handleStatusChange('submitted')}
                  >
                    {updating ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
                    )}
                    Submit for Approval
                  </Button>
                </>
              )}

              {indent.status === 'submitted' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={updating}
                    onClick={() => handleStatusChange('cancelled')}
                  >
                    {updating ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="mr-2 h-4 w-4" />
                    )}
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    disabled={updating}
                    onClick={() => handleStatusChange('approved')}
                  >
                    {updating ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle className="mr-2 h-4 w-4" />
                    )}
                    Approve
                  </Button>
                </>
              )}

              {indent.status === 'approved' && (
                <Link href={`/purchase/orders/new?indent_id=${indent.id}`}>
                  <Button size="sm">
                    <ShoppingCart className="mr-2 h-4 w-4" />
                    Create PO
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Indent Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Indent Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <InfoField label="Indent Number" value={indent.indent_number} />
              <InfoField label="Indent Date" value={formatDate(indent.indent_date)} />
              <InfoField
                label="Reason"
                value={
                  indent.reason
                    ? REASON_LABELS[indent.reason] || indent.reason
                    : '-'
                }
              />
              <InfoField
                label="Raised By"
                value={indent.raised_by_member?.full_name || '-'}
              />
              <InfoField
                label="Approved By"
                value={indent.approved_by_member?.full_name || '-'}
              />
              <InfoField
                label="Reference"
                value={indent.reference_text || '-'}
              />
              {indent.notes && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <InfoField label="Notes" value={indent.notes} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Items Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Items ({indent.items?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(!indent.items || indent.items.length === 0) ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No items in this indent.
              </p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[40px]">#</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Principal</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Est. Price</TableHead>
                      <TableHead className="text-right">Line Total</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {indent.items.map((item, index) => {
                      const lineTotal =
                        item.estimated_price != null
                          ? item.qty * item.estimated_price
                          : null
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="text-muted-foreground">
                            {index + 1}
                          </TableCell>
                          <TableCell className="font-medium">
                            {item.product?.name || '-'}
                            {item.product?.product_code && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                ({item.product.product_code})
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {item.product?.principal?.name || '-'}
                          </TableCell>
                          <TableCell className="text-right">{item.qty}</TableCell>
                          <TableCell className="text-right">
                            {item.estimated_price != null
                              ? formatCurrency(item.estimated_price)
                              : '-'}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {lineTotal != null ? formatCurrency(lineTotal) : '-'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.notes || '-'}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                  {estimatedTotal > 0 && (
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={5} className="text-right font-medium">
                          Estimated Total
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(estimatedTotal)}
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    </TableFooter>
                  )}
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Timestamps */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted-foreground">
              <span>Created: {formatDate(indent.created_at)}</span>
              <Separator orientation="vertical" className="h-4 self-center" />
              <span>Last Updated: {formatDate(indent.updated_at)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-gray-900">{value}</dd>
    </div>
  )
}
