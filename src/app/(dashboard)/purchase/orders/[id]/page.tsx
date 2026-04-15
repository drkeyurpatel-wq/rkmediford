import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'

import { PageHeader } from '@/components/layout/page-header'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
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
  ArrowLeft,
  FileText,
  Package,
  Truck,
} from 'lucide-react'

import { POStatusActions } from './status-actions'

interface POItemRow {
  id: string
  po_id: string
  product_id: string
  qty: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
  qty_received: number
  notes: string | null
  product: { id: string; name: string; product_code: string | null; unit: string } | null
}

interface PurchaseOrderDetailPageProps {
  params: Promise<{ id: string }>
}

function formatStatus(status: string): string {
  return status
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export default async function PurchaseOrderDetailPage({
  params,
}: PurchaseOrderDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: order, error } = await supabase
    .from('purchase_orders')
    .select(
      `
      *,
      principal:principals(*),
      items:purchase_order_items(
        *,
        product:products(id, name, product_code, unit)
      )
    `
    )
    .eq('id', id)
    .single()

  if (error || !order) {
    notFound()
  }

  // Fetch linked GRNs
  const { data: grns } = await supabase
    .from('goods_receipt_notes')
    .select('id, grn_number, grn_date, status')
    .eq('po_id', id)
    .order('grn_date', { ascending: false })

  const linkedGrns = grns || []

  return (
    <div>
      <PageHeader
        title={order.po_number}
        description={`Purchase Order to ${order.principal?.name ?? 'Unknown Principal'}`}
      >
        <div className="flex items-center gap-3">
          <POStatusActions orderId={order.id} status={order.status} />
          <Button variant="outline" asChild>
            <Link href="/purchase/orders">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Orders
            </Link>
          </Button>
        </div>
      </PageHeader>

      {/* PO Header Card */}
      <Card className="mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Order Details</CardTitle>
            <Badge variant="outline" className={getStatusColor(order.status)}>
              {formatStatus(order.status)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500">PO Number</p>
                <p className="mt-1 text-sm font-mono text-gray-900">
                  {order.po_number}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">PO Date</p>
                <p className="mt-1 text-sm text-gray-900">
                  {formatDate(order.po_date)}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Principal</p>
                <p className="mt-1 text-sm text-gray-900">
                  {order.principal ? (
                    <Link
                      href={`/principals/${order.principal.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {order.principal.name} ({order.principal.short_code})
                    </Link>
                  ) : (
                    '-'
                  )}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Payment Terms</p>
                <p className="mt-1 text-sm text-gray-900">
                  {order.payment_terms || '-'}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Expected Delivery Date
                </p>
                <p className="mt-1 text-sm text-gray-900">
                  {formatDate(order.expected_delivery_date)}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Delivery Address</p>
                <p className="mt-1 text-sm text-gray-900">
                  {order.delivery_address}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Subtotal</p>
                <p className="mt-1 text-sm text-gray-900">
                  {formatCurrency(order.subtotal)}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">GST Amount</p>
                <p className="mt-1 text-sm text-gray-900">
                  {formatCurrency(order.gst_amount)}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Total Amount</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">
                  {formatCurrency(order.total_amount)}
                </p>
              </div>
            </div>
          </div>

          {order.notes && (
            <>
              <Separator className="my-4" />
              <div>
                <p className="text-sm font-medium text-gray-500">Notes</p>
                <p className="mt-1 text-sm text-gray-900 whitespace-pre-wrap">
                  {order.notes}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Items Table */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">
            Items ({order.items?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!order.items || order.items.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No items"
              description="This purchase order has no line items."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">#</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">GST %</TableHead>
                    <TableHead className="text-right">GST Amt</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Qty Received</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(order.items as POItemRow[]).map((item: POItemRow, index: number) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell className="font-medium">
                        {item.product?.name ?? '-'}
                        {item.product?.product_code && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({item.product.product_code})
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{item.qty}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.unit_price)}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.gst_rate}%
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.gst_amount)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(item.total_amount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={
                            item.qty_received >= item.qty
                              ? 'text-green-600 font-medium'
                              : item.qty_received > 0
                              ? 'text-yellow-600 font-medium'
                              : 'text-gray-500'
                          }
                        >
                          {item.qty_received} / {item.qty}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={5} />
                    <TableCell className="text-right font-medium">Subtotal</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(order.subtotal)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5} />
                    <TableCell className="text-right font-medium">Total GST</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(order.gst_amount)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5} />
                    <TableCell className="text-right text-base font-semibold">
                      Grand Total
                    </TableCell>
                    <TableCell className="text-right text-base font-semibold">
                      {formatCurrency(order.total_amount)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Linked GRNs */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="text-lg">
            Goods Receipt Notes ({linkedGrns.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {linkedGrns.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="No goods receipts"
              description="No GRNs have been created against this purchase order yet."
              action={
                (order.status === 'acknowledged' ||
                  order.status === 'partially_received') ? (
                  <Button asChild>
                    <Link href={`/purchase/grn/new?po_id=${order.id}`}>
                      <FileText className="mr-2 h-4 w-4" />
                      Create GRN
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>GRN Number</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {linkedGrns.map((grn) => (
                    <TableRow key={grn.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/purchase/grn/${grn.id}`}
                          className="text-blue-600 hover:underline"
                        >
                          {grn.grn_number}
                        </Link>
                      </TableCell>
                      <TableCell>{formatDate(grn.grn_date)}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={getStatusColor(grn.status)}
                        >
                          {formatStatus(grn.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/purchase/grn/${grn.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
