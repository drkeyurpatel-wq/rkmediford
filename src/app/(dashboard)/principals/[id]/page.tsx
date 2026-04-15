import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'

import { PageHeader } from '@/components/layout/page-header'
import { EmptyState } from '@/components/layout/empty-state'
import { StatCard } from '@/components/layout/stat-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  ArrowLeft,
  Building2,
  Package,
  FileText,
  Receipt,
  CreditCard,
  Mail,
  Phone,
  MapPin,
  Calendar,
} from 'lucide-react'

interface PrincipalDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function PrincipalDetailPage({ params }: PrincipalDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: principal, error } = await supabase
    .from('principals')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !principal) {
    notFound()
  }

  const [productsResult, posResult, invoicesResult, paymentsResult] =
    await Promise.all([
      supabase
        .from('products')
        .select('*')
        .eq('principal_id', id)
        .order('name'),
      supabase
        .from('purchase_orders')
        .select('*')
        .eq('principal_id', id)
        .order('po_date', { ascending: false }),
      supabase
        .from('purchase_invoices')
        .select('*')
        .eq('principal_id', id)
        .order('invoice_date', { ascending: false }),
      supabase
        .from('payments_out')
        .select('*')
        .eq('principal_id', id)
        .order('payment_date', { ascending: false }),
    ])

  const products = productsResult.data || []
  const purchaseOrders = posResult.data || []
  const invoices = invoicesResult.data || []
  const payments = paymentsResult.data || []

  const totalPOValue = purchaseOrders.reduce((sum, po) => sum + (po.total_amount || 0), 0)
  const totalInvoiceValue = invoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0)
  const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0)
  const outstandingBalance = totalInvoiceValue - totalPaid

  return (
    <div>
      <PageHeader
        title={principal.name}
        description={`Principal: ${principal.short_code}`}
      >
        <Button variant="outline" asChild>
          <Link href="/principals">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Principals
          </Link>
        </Button>
      </PageHeader>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard
          title="Products"
          value={products.length}
          subtitle={`${products.filter((p) => p.is_active).length} active`}
          icon={Package}
        />
        <StatCard
          title="Purchase Orders"
          value={purchaseOrders.length}
          subtitle={formatCurrency(totalPOValue)}
          icon={FileText}
        />
        <StatCard
          title="Invoices"
          value={invoices.length}
          subtitle={formatCurrency(totalInvoiceValue)}
          icon={Receipt}
        />
        <StatCard
          title="Outstanding"
          value={formatCurrency(outstandingBalance)}
          subtitle={`${formatCurrency(totalPaid)} paid`}
          icon={CreditCard}
        />
      </div>

      {/* Principal Info Card */}
      <Card className="mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Principal Details</CardTitle>
            <Badge
              className={
                principal.is_active
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-800'
              }
            >
              {principal.is_active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500">Company Name</p>
                <p className="mt-1 text-sm text-gray-900">{principal.name}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Short Code</p>
                <p className="mt-1 text-sm text-gray-900">
                  <Badge variant="outline">{principal.short_code}</Badge>
                </p>
              </div>
              {principal.contact_person && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Contact Person</p>
                  <p className="mt-1 text-sm text-gray-900">
                    {principal.contact_person}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {principal.phone && (
                <div className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-4 w-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium text-gray-500">Phone</p>
                    <p className="mt-1 text-sm text-gray-900">{principal.phone}</p>
                  </div>
                </div>
              )}
              {principal.email && (
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium text-gray-500">Email</p>
                    <p className="mt-1 text-sm text-gray-900">{principal.email}</p>
                  </div>
                </div>
              )}
              {(principal.address || principal.city) && (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium text-gray-500">Address</p>
                    <p className="mt-1 text-sm text-gray-900">
                      {[principal.address, principal.city, principal.state]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {principal.gstin && (
                <div>
                  <p className="text-sm font-medium text-gray-500">GSTIN</p>
                  <p className="mt-1 text-sm font-mono text-gray-900">
                    {principal.gstin}
                  </p>
                </div>
              )}
              {principal.pan && (
                <div>
                  <p className="text-sm font-medium text-gray-500">PAN</p>
                  <p className="mt-1 text-sm font-mono text-gray-900">
                    {principal.pan}
                  </p>
                </div>
              )}
              <div className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-4 w-4 text-gray-400" />
                <div>
                  <p className="text-sm font-medium text-gray-500">Payment Terms</p>
                  <p className="mt-1 text-sm text-gray-900">
                    {principal.payment_terms_days} days
                  </p>
                </div>
              </div>
              {principal.notes && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Notes</p>
                  <p className="mt-1 text-sm text-gray-900">{principal.notes}</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Separator className="my-6" />

      {/* Tabs */}
      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products">
            Products ({products.length})
          </TabsTrigger>
          <TabsTrigger value="purchase-orders">
            Purchase Orders ({purchaseOrders.length})
          </TabsTrigger>
          <TabsTrigger value="invoices">
            Invoices ({invoices.length})
          </TabsTrigger>
          <TabsTrigger value="payments">
            Payments ({payments.length})
          </TabsTrigger>
        </TabsList>

        {/* Products Tab */}
        <TabsContent value="products" className="mt-4">
          {products.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No products"
              description="No products have been added for this principal yet."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Product Code</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>HSN Code</TableHead>
                    <TableHead>GST Rate</TableHead>
                    <TableHead>Warranty</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/products/${product.id}`}
                          className="hover:underline text-blue-600"
                        >
                          {product.name}
                        </Link>
                      </TableCell>
                      <TableCell>{product.product_code || '-'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {product.product_type?.replace('_', ' ') || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell>{product.category || '-'}</TableCell>
                      <TableCell>{product.hsn_code || '-'}</TableCell>
                      <TableCell>{product.gst_rate}%</TableCell>
                      <TableCell>
                        {product.warranty_months
                          ? `${product.warranty_months} months`
                          : '-'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            product.is_active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }
                        >
                          {product.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Purchase Orders Tab */}
        <TabsContent value="purchase-orders" className="mt-4">
          {purchaseOrders.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No purchase orders"
              description="No purchase orders have been created for this principal yet."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Number</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Subtotal</TableHead>
                    <TableHead>GST</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Expected Delivery</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchaseOrders.map((po) => (
                    <TableRow key={po.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/purchase/orders/${po.id}`}
                          className="hover:underline text-blue-600"
                        >
                          {po.po_number}
                        </Link>
                      </TableCell>
                      <TableCell>{formatDate(po.po_date)}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(po.status)}>
                          {po.status?.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatCurrency(po.subtotal)}</TableCell>
                      <TableCell>{formatCurrency(po.gst_amount)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(po.total_amount)}
                      </TableCell>
                      <TableCell>
                        {formatDate(po.expected_delivery_date)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Invoices Tab */}
        <TabsContent value="invoices" className="mt-4">
          {invoices.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No invoices"
              description="No purchase invoices have been recorded for this principal yet."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice Number</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total Amount</TableHead>
                    <TableHead>TDS</TableHead>
                    <TableHead>Net Payable</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Due Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">
                        {invoice.invoice_number}
                      </TableCell>
                      <TableCell>{formatDate(invoice.invoice_date)}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(invoice.status)}>
                          {invoice.status?.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatCurrency(invoice.total_amount)}</TableCell>
                      <TableCell>{formatCurrency(invoice.tds_amount)}</TableCell>
                      <TableCell>{formatCurrency(invoice.net_payable)}</TableCell>
                      <TableCell>{formatCurrency(invoice.paid_amount)}</TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(invoice.balance_amount)}
                      </TableCell>
                      <TableCell>{formatDate(invoice.due_date)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* Payments Tab */}
        <TabsContent value="payments" className="mt-4">
          {payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No payments"
              description="No payments have been recorded for this principal yet."
            />
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment Number</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>TDS Deducted</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="font-medium">
                        {payment.payment_number}
                      </TableCell>
                      <TableCell>{formatDate(payment.payment_date)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="uppercase">
                          {payment.payment_mode}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(payment.amount)}
                      </TableCell>
                      <TableCell>{formatCurrency(payment.tds_deducted)}</TableCell>
                      <TableCell>{payment.reference_number || '-'}</TableCell>
                      <TableCell>{payment.bank_name || '-'}</TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {payment.notes || '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
