'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  FileText,
  Truck,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatDate, getStatusColor, cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'

interface Props {
  invoice: any
  items: any[]
  payments: any[]
  poTotal: number
  poQtyTotal: number
  grnQtyTotal: number
}

export function InvoiceDetailClient({
  invoice,
  items,
  payments,
  poTotal,
  poQtyTotal,
  grnQtyTotal,
}: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [updating, setUpdating] = useState(false)

  const invoiceTotal = invoice.total_amount || 0
  const invoiceQtyTotal = items.reduce((s: number, i: any) => s + i.qty, 0)
  const matchTolerance = 0.01
  const amountMatched =
    poTotal > 0 && Math.abs(invoiceTotal - poTotal) / poTotal <= matchTolerance
  const qtyMatched = poQtyTotal > 0 && grnQtyTotal >= poQtyTotal

  const updateStatus = async (status: string) => {
    setUpdating(true)
    try {
      const { error } = await supabase
        .from('purchase_invoices')
        .update({ status })
        .eq('id', invoice.id)
      if (error) throw error
      toast.success(`Invoice marked as ${status}`)
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status')
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/purchase/invoices">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <PageHeader title={`Invoice: ${invoice.invoice_number}`}>
          <Badge className={getStatusColor(invoice.status)}>
            {invoice.status?.replace(/_/g, ' ')}
          </Badge>
          {invoice.status === 'pending' && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateStatus('matched')}
                disabled={updating}
              >
                <CheckCircle2 className="h-4 w-4 mr-1" /> Mark Matched
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateStatus('disputed')}
                disabled={updating}
                className="text-red-600"
              >
                <AlertTriangle className="h-4 w-4 mr-1" /> Mark Disputed
              </Button>
            </>
          )}
          <Link href="/purchase/payments">
            <Button size="sm">
              <CreditCard className="h-4 w-4 mr-1" /> Record Payment
            </Button>
          </Link>
        </PageHeader>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Header */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Invoice Number</p>
                  <p className="font-medium">{invoice.invoice_number}</p>
                </div>
                <div>
                  <p className="text-gray-500">Invoice Date</p>
                  <p className="font-medium">{formatDate(invoice.invoice_date)}</p>
                </div>
                <div>
                  <p className="text-gray-500">Principal</p>
                  <p className="font-medium">
                    {invoice.principal?.name || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Purchase Order</p>
                  <p className="font-medium">
                    {invoice.purchase_order ? (
                      <Link href={`/purchase/orders/${invoice.po_id}`} className="text-blue-600 hover:underline">
                        {invoice.purchase_order.po_number}
                      </Link>
                    ) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">GRN</p>
                  <p className="font-medium">
                    {invoice.grn ? (
                      <Link href={`/purchase/grn/${invoice.grn_id}`} className="text-blue-600 hover:underline">
                        {invoice.grn.grn_number}
                      </Link>
                    ) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Due Date</p>
                  <p className={cn('font-medium', invoice.due_date && new Date(invoice.due_date) < new Date() && invoice.status !== 'paid' && 'text-red-600')}>
                    {formatDate(invoice.due_date)}
                    {invoice.due_date && new Date(invoice.due_date) < new Date() && invoice.status !== 'paid' && ' (Overdue)'}
                  </p>
                </div>
              </div>

              <Separator className="my-4" />

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Subtotal</p>
                  <p className="font-medium">{formatCurrency(invoice.subtotal)}</p>
                </div>
                <div>
                  <p className="text-gray-500">GST</p>
                  <p className="font-medium">{formatCurrency(invoice.gst_amount)}</p>
                </div>
                <div>
                  <p className="text-gray-500">Total Amount</p>
                  <p className="font-semibold">{formatCurrency(invoice.total_amount)}</p>
                </div>
                {invoice.tds_applicable && (
                  <div>
                    <p className="text-gray-500">TDS ({invoice.tds_rate}%)</p>
                    <p className="font-medium text-red-600">-{formatCurrency(invoice.tds_amount)}</p>
                  </div>
                )}
                <div>
                  <p className="text-gray-500">Net Payable</p>
                  <p className="font-semibold text-lg">{formatCurrency(invoice.net_payable)}</p>
                </div>
                <div>
                  <p className="text-gray-500">Paid</p>
                  <p className="font-medium text-green-600">{formatCurrency(invoice.paid_amount)}</p>
                </div>
                <div>
                  <p className="text-gray-500">Balance</p>
                  <p className={cn('font-semibold', invoice.balance_amount > 0 ? 'text-red-600' : 'text-green-600')}>
                    {formatCurrency(invoice.balance_amount)}
                  </p>
                </div>
              </div>

              {invoice.notes && (
                <>
                  <Separator className="my-4" />
                  <div>
                    <p className="text-sm text-gray-500">Notes</p>
                    <p className="text-sm">{invoice.notes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Items</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">GST %</TableHead>
                    <TableHead className="text-right">GST Amount</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">
                        {item.product?.name || 'Unknown'}
                        {item.product?.product_code && (
                          <span className="text-xs text-gray-500 ml-2">{item.product.product_code}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{item.qty}</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.unit_price)}</TableCell>
                      <TableCell className="text-right">{item.gst_rate}%</TableCell>
                      <TableCell className="text-right">{formatCurrency(item.gst_amount)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(item.total_amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={5} className="text-right font-medium">Total</TableCell>
                    <TableCell className="text-right font-semibold">{formatCurrency(invoice.total_amount)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>

          {/* Payment History */}
          <Card>
            <CardHeader>
              <CardTitle>Payment History</CardTitle>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <p className="text-sm text-gray-500 py-4 text-center">No payments recorded yet</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Payment #</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">TDS</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((p: any) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.payment_number}</TableCell>
                        <TableCell>{formatDate(p.payment_date)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{p.payment_mode?.toUpperCase()}</Badge>
                        </TableCell>
                        <TableCell>{p.reference_number || '-'}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(p.amount)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(p.tds_deducted)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={4} className="text-right font-medium">Total Paid</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(payments.reduce((s: number, p: any) => s + p.amount, 0))}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 3-Way Match sidebar */}
        <div className="space-y-6">
          {invoice.po_id && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  3-Way Match
                </CardTitle>
                <CardDescription>PO vs GRN vs Invoice comparison</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Amount Match</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">PO Total</span>
                      <span>{formatCurrency(poTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Invoice Total</span>
                      <span>{formatCurrency(invoiceTotal)}</span>
                    </div>
                    {poTotal > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-500">Variance</span>
                        <span className={invoiceTotal - poTotal === 0 ? 'text-green-600' : 'text-yellow-600'}>
                          {formatCurrency(invoiceTotal - poTotal)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="pt-1">
                    {amountMatched ? (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Matched
                      </Badge>
                    ) : poTotal > 0 ? (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <AlertTriangle className="h-3 w-3 mr-1" /> Mismatch
                      </Badge>
                    ) : (
                      <Badge variant="outline">No PO linked</Badge>
                    )}
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Quantity Match</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">PO Qty</span>
                      <span>{poQtyTotal}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">GRN Received</span>
                      <span>{grnQtyTotal}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Invoice Qty</span>
                      <span>{invoiceQtyTotal}</span>
                    </div>
                  </div>
                  <div className="pt-1">
                    {qtyMatched ? (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Matched
                      </Badge>
                    ) : poQtyTotal > 0 ? (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <AlertTriangle className="h-3 w-3 mr-1" /> Mismatch
                      </Badge>
                    ) : (
                      <Badge variant="outline">No PO linked</Badge>
                    )}
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Overall Status</h4>
                  {amountMatched && qtyMatched ? (
                    <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                      <span className="text-sm font-medium text-green-800">
                        All checks passed
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 p-3 bg-yellow-50 rounded-lg">
                      <AlertTriangle className="h-5 w-5 text-yellow-600" />
                      <span className="text-sm font-medium text-yellow-800">
                        Review required
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Quick Links */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Links</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {invoice.principal && (
                <Link
                  href={`/principals/${invoice.principal.id}`}
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  Principal: {invoice.principal.name}
                </Link>
              )}
              {invoice.purchase_order && (
                <Link
                  href={`/purchase/orders/${invoice.po_id}`}
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  <FileText className="h-4 w-4" /> {invoice.purchase_order.po_number}
                </Link>
              )}
              {invoice.grn && (
                <Link
                  href={`/purchase/grn/${invoice.grn_id}`}
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  <Truck className="h-4 w-4" /> {invoice.grn.grn_number}
                </Link>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
