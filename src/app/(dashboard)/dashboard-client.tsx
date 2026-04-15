'use client'

import Link from 'next/link'
import { formatCurrency, formatDate } from '@/lib/utils'
import { StatCard } from '@/components/layout/stat-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Building2,
  Package,
  ShoppingCart,
  Receipt,
  Boxes,
  AlertTriangle,
  Plus,
  FileText,
  ClipboardList,
  Truck,
} from 'lucide-react'

interface DashboardStats {
  activePrincipals: number
  activeProducts: number
  activeCustomers: number
  pendingPOCount: number
  pendingPOValue: number
  unpaidInvoiceCount: number
  unpaidInvoiceBalance: number
  inventoryInWarehouse: number
  warrantyExpiringSoon: number
}

interface RecentPO {
  id: string
  poNumber: string
  principalName: string
  amount: number
  expectedDelivery: string | null
  status: string
  daysSinceOrder: number
}

interface AgingBucket {
  bucket: string
  count: number
  amount: number
}

interface WarrantySerial {
  id: string
  serialNumber: string
  productName: string
  principalName: string
  customerName: string
  warrantyEnd: string
  daysRemaining: number
}

interface DashboardClientProps {
  stats: DashboardStats
  recentPOs: RecentPO[]
  agingSummary: AgingBucket[]
  warrantySerials: WarrantySerial[]
}

export function DashboardClient({
  stats,
  recentPOs,
  agingSummary,
  warrantySerials,
}: DashboardClientProps) {
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">{today}</p>
      </div>

      {/* KPI Stat Cards - Primary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Principals"
          value={stats.activePrincipals}
          icon={Building2}
        />
        <StatCard
          title="Active Products"
          value={stats.activeProducts}
          icon={Package}
        />
        <StatCard
          title="Pending POs"
          value={stats.pendingPOCount}
          subtitle={`Total value: ${formatCurrency(stats.pendingPOValue)}`}
          icon={ShoppingCart}
        />
        <StatCard
          title="Outstanding AP"
          value={stats.unpaidInvoiceCount}
          subtitle={`Total: ${formatCurrency(stats.unpaidInvoiceBalance)}`}
          icon={Receipt}
        />
      </div>

      {/* Second Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Inventory in Warehouse"
          value={stats.inventoryInWarehouse}
          icon={Boxes}
        />
        <StatCard
          title="Warranty Expiring Soon"
          value={stats.warrantyExpiringSoon}
          subtitle="Within 90 days"
          icon={AlertTriangle}
        />
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/purchase/indents">
            <ClipboardList className="mr-2 h-4 w-4" />
            New Indent
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/purchase/orders">
            <Plus className="mr-2 h-4 w-4" />
            New PO
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/purchase/grn">
            <Truck className="mr-2 h-4 w-4" />
            New GRN
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/purchase/invoices">
            <FileText className="mr-2 h-4 w-4" />
            Record Invoice
          </Link>
        </Button>
      </div>

      {/* Data Sections */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Pending Purchase Orders */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              Pending Purchase Orders
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentPOs.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No recent purchase orders.
              </p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>PO Number</TableHead>
                      <TableHead>Principal</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Expected Delivery</TableHead>
                      <TableHead className="text-right">Days Since</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentPOs.map((po) => (
                      <TableRow key={po.id}>
                        <TableCell className="font-medium">
                          <Link
                            href={`/purchase/orders`}
                            className="text-blue-600 hover:underline"
                          >
                            {po.poNumber}
                          </Link>
                        </TableCell>
                        <TableCell>{po.principalName}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(po.amount)}
                        </TableCell>
                        <TableCell>
                          {po.expectedDelivery
                            ? formatDate(po.expectedDelivery)
                            : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant="outline"
                            className={
                              po.daysSinceOrder > 30
                                ? 'border-red-200 text-red-700'
                                : po.daysSinceOrder > 14
                                  ? 'border-yellow-200 text-yellow-700'
                                  : 'border-gray-200 text-gray-700'
                            }
                          >
                            {po.daysSinceOrder}d
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* AP Aging Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              AP Aging Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Aging Bucket</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {agingSummary.map((row) => (
                    <TableRow key={row.bucket}>
                      <TableCell className="font-medium">
                        {row.bucket}
                      </TableCell>
                      <TableCell className="text-right">{row.count}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(row.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-gray-50 font-semibold">
                    <TableCell>Total</TableCell>
                    <TableCell className="text-right">
                      {agingSummary.reduce((sum, r) => sum + r.count, 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(
                        agingSummary.reduce((sum, r) => sum + r.amount, 0)
                      )}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Warranty Expiring Soon - Full Width */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Warranty Expiring Soon
          </CardTitle>
        </CardHeader>
        <CardContent>
          {warrantySerials.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No warranties expiring in the next 90 days.
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Serial</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Principal</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Warranty End</TableHead>
                    <TableHead className="text-right">Days Remaining</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {warrantySerials.map((serial) => (
                    <TableRow key={serial.id}>
                      <TableCell className="font-medium font-mono text-sm">
                        {serial.serialNumber}
                      </TableCell>
                      <TableCell>{serial.productName}</TableCell>
                      <TableCell>{serial.principalName}</TableCell>
                      <TableCell>{serial.customerName}</TableCell>
                      <TableCell>{formatDate(serial.warrantyEnd)}</TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className={
                            serial.daysRemaining <= 30
                              ? 'border-red-200 bg-red-50 text-red-700'
                              : serial.daysRemaining <= 60
                                ? 'border-yellow-200 bg-yellow-50 text-yellow-700'
                                : 'border-green-200 bg-green-50 text-green-700'
                          }
                        >
                          {serial.daysRemaining}d
                        </Badge>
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
