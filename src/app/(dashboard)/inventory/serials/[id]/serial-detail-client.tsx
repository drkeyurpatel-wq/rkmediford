'use client'

import Link from 'next/link'
import {
  ArrowLeft,
  Barcode,
  Package,
  MapPin,
  Shield,
  ShoppingCart,
  FileText,
  Clock,
  ArrowRight,
  User,
} from 'lucide-react'

import { cn, formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import type { InventorySerial, StockMovement } from '@/types/database'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SerialDetailClientProps {
  serial: InventorySerial
  movements: (StockMovement & {
    performed_by_member?: { id: string; full_name: string } | null
  })[]
  poNumber: string | null
  grnNumber: string | null
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function getWarrantyInfo(serial: InventorySerial) {
  if (!serial.warranty_end) return null

  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const end = new Date(serial.warranty_end)
  end.setHours(0, 0, 0, 0)

  const diffMs = end.getTime() - now.getTime()
  const totalDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  const months = Math.floor(totalDays / 30)
  const days = totalDays % 30
  const isExpired = totalDays < 0

  return {
    months: isExpired ? 0 : months,
    days: isExpired ? 0 : days,
    totalDays,
    isExpired,
  }
}

function getMovementTypeLabel(type: string) {
  const labels: Record<string, string> = {
    grn_inward: 'GRN Inward',
    sale_outward: 'Sale Outward',
    demo_out: 'Demo Out',
    demo_return: 'Demo Return',
    service_out: 'Service Out',
    service_return: 'Service Return',
    transfer: 'Transfer',
    adjustment: 'Adjustment',
    scrap: 'Scrap',
    return_to_principal: 'Return to Principal',
  }
  return labels[type] || formatStatus(type)
}

function getMovementColor(type: string) {
  const colors: Record<string, string> = {
    grn_inward: 'bg-green-100 text-green-800',
    sale_outward: 'bg-purple-100 text-purple-800',
    demo_out: 'bg-blue-100 text-blue-800',
    demo_return: 'bg-blue-100 text-blue-800',
    service_out: 'bg-orange-100 text-orange-800',
    service_return: 'bg-orange-100 text-orange-800',
    transfer: 'bg-cyan-100 text-cyan-800',
    adjustment: 'bg-yellow-100 text-yellow-800',
    scrap: 'bg-red-100 text-red-800',
    return_to_principal: 'bg-gray-100 text-gray-800',
  }
  return colors[type] || 'bg-gray-100 text-gray-800'
}

function getMovementDotColor(type: string) {
  const colors: Record<string, string> = {
    grn_inward: 'bg-green-500',
    sale_outward: 'bg-purple-500',
    demo_out: 'bg-blue-500',
    demo_return: 'bg-blue-400',
    service_out: 'bg-orange-500',
    service_return: 'bg-orange-400',
    transfer: 'bg-cyan-500',
    adjustment: 'bg-yellow-500',
    scrap: 'bg-red-500',
    return_to_principal: 'bg-gray-500',
  }
  return colors[type] || 'bg-gray-400'
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function SerialDetailClient({
  serial,
  movements,
  poNumber,
  grnNumber,
}: SerialDetailClientProps) {
  const warrantyInfo = getWarrantyInfo(serial)

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between pb-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/inventory/serials">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">
                {serial.serial_number}
              </h1>
              <Badge className={getStatusColor(serial.status)}>
                {formatStatus(serial.status)}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {serial.product?.name || 'Unknown Product'} &middot;{' '}
              {serial.principal?.name || 'Unknown Principal'}
            </p>
          </div>
        </div>
      </div>

      {/* Info Cards Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Product Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Barcode className="h-4 w-4" />
              Product Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="font-medium text-gray-500">Serial Number</dt>
                <dd className="mt-0.5 text-gray-900">{serial.serial_number}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Batch Number</dt>
                <dd className="mt-0.5 text-gray-900">
                  {serial.batch_number || '-'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Product</dt>
                <dd className="mt-0.5 text-gray-900">
                  {serial.product?.name || '-'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Product Code</dt>
                <dd className="mt-0.5 text-gray-900">
                  {serial.product?.product_code || '-'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Principal</dt>
                <dd className="mt-0.5 text-gray-900">
                  {serial.principal?.name || '-'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Category</dt>
                <dd className="mt-0.5 text-gray-900">
                  {serial.product?.category || '-'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Status</dt>
                <dd className="mt-0.5">
                  <Badge className={getStatusColor(serial.status)}>
                    {formatStatus(serial.status)}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Location</dt>
                <dd className="mt-0.5 text-gray-900">
                  {serial.location || '-'}
                </dd>
              </div>
              {serial.location_customer && (
                <div className="col-span-2">
                  <dt className="font-medium text-gray-500">
                    Location Customer
                  </dt>
                  <dd className="mt-0.5 text-gray-900">
                    {serial.location_customer.name}
                    {serial.location_customer.city &&
                      `, ${serial.location_customer.city}`}
                  </dd>
                </div>
              )}
              {serial.notes && (
                <div className="col-span-2">
                  <dt className="font-medium text-gray-500">Notes</dt>
                  <dd className="mt-0.5 text-gray-900">{serial.notes}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        {/* Purchase Trace */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4" />
              Purchase Trace
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="font-medium text-gray-500">PO Number</dt>
                <dd className="mt-0.5 text-gray-900">
                  {poNumber ? (
                    <Link
                      href={`/purchase/orders/${serial.po_id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {poNumber}
                    </Link>
                  ) : (
                    '-'
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">GRN Number</dt>
                <dd className="mt-0.5 text-gray-900">
                  {grnNumber ? (
                    <Link
                      href={`/purchase/grn/${serial.grn_id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {grnNumber}
                    </Link>
                  ) : (
                    '-'
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Purchase Price</dt>
                <dd className="mt-0.5 text-gray-900">
                  {formatCurrency(serial.purchase_price)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">Purchase Date</dt>
                <dd className="mt-0.5 text-gray-900">
                  {formatDate(serial.purchase_date)}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Sale Trace */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart className="h-4 w-4" />
              Sale Trace
            </CardTitle>
          </CardHeader>
          <CardContent>
            {serial.sold_to_customer ? (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div className="col-span-2">
                  <dt className="font-medium text-gray-500">Customer</dt>
                  <dd className="mt-0.5 text-gray-900">
                    <Link
                      href={`/customers/${serial.sold_to_customer_id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {serial.sold_to_customer.name}
                    </Link>
                    {serial.sold_to_customer.city &&
                      `, ${serial.sold_to_customer.city}`}
                    {serial.sold_to_customer.state &&
                      `, ${serial.sold_to_customer.state}`}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-gray-500">Sale Price</dt>
                  <dd className="mt-0.5 text-gray-900">
                    {formatCurrency(serial.sale_price)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-gray-500">Sale Date</dt>
                  <dd className="mt-0.5 text-gray-900">
                    {formatDate(serial.sale_date)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="font-medium text-gray-500">Invoice Number</dt>
                  <dd className="mt-0.5 text-gray-900">
                    {serial.sale_invoice_number || '-'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-gray-500">Not yet sold.</p>
            )}
          </CardContent>
        </Card>

        {/* Warranty Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              Warranty Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            {serial.warranty_start || serial.warranty_end ? (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="font-medium text-gray-500">Warranty Start</dt>
                  <dd className="mt-0.5 text-gray-900">
                    {formatDate(serial.warranty_start)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-gray-500">Warranty End</dt>
                  <dd className="mt-0.5 text-gray-900">
                    {formatDate(serial.warranty_end)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-gray-500">Warranty Period</dt>
                  <dd className="mt-0.5 text-gray-900">
                    {serial.warranty_months
                      ? `${serial.warranty_months} months`
                      : '-'}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-gray-500">Remaining</dt>
                  <dd className="mt-0.5">
                    {warrantyInfo ? (
                      warrantyInfo.isExpired ? (
                        <span className="font-medium text-red-600">
                          Expired ({Math.abs(warrantyInfo.totalDays)} days ago)
                        </span>
                      ) : warrantyInfo.totalDays <= 90 ? (
                        <span className="font-medium text-orange-600">
                          {warrantyInfo.months}m {warrantyInfo.days}d (
                          {warrantyInfo.totalDays} days)
                        </span>
                      ) : (
                        <span className="font-medium text-green-600">
                          {warrantyInfo.months}m {warrantyInfo.days}d (
                          {warrantyInfo.totalDays} days)
                        </span>
                      )
                    ) : (
                      '-'
                    )}
                  </dd>
                </div>
                {serial.amc_status && (
                  <div className="col-span-2">
                    <dt className="font-medium text-gray-500">AMC Status</dt>
                    <dd className="mt-0.5 text-gray-900">
                      {serial.amc_status}
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="text-sm text-gray-500">
                No warranty information available.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Lifecycle Timeline */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4" />
            Lifecycle Timeline
          </CardTitle>
          <CardDescription>
            Complete movement history for this serial
          </CardDescription>
        </CardHeader>
        <CardContent>
          {movements && movements.length > 0 ? (
            <div className="relative">
              {/* Vertical line */}
              <div className="absolute left-[19px] top-0 bottom-0 w-px bg-gray-200" />

              <div className="space-y-6">
                {movements.map((movement) => (
                  <div key={movement.id} className="relative flex gap-4">
                    {/* Timeline dot */}
                    <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-white bg-gray-100 shadow-sm">
                      <div
                        className={cn(
                          'h-3 w-3 rounded-full',
                          getMovementDotColor(movement.movement_type)
                        )}
                      />
                    </div>

                    {/* Content */}
                    <div className="flex-1 rounded-lg border bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge
                            className={getMovementColor(
                              movement.movement_type
                            )}
                          >
                            {getMovementTypeLabel(movement.movement_type)}
                          </Badge>
                          <span className="text-sm text-gray-500">
                            {formatDate(movement.movement_date)}
                          </span>
                        </div>
                        {movement.qty > 1 && (
                          <span className="text-sm text-gray-500">
                            Qty: {movement.qty}
                          </span>
                        )}
                      </div>

                      {(movement.from_location || movement.to_location) && (
                        <div className="mt-2 flex items-center gap-2 text-sm text-gray-700">
                          <MapPin className="h-3.5 w-3.5 text-gray-400" />
                          <span>{movement.from_location || 'N/A'}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                          <span>{movement.to_location || 'N/A'}</span>
                        </div>
                      )}

                      {movement.performed_by_member && (
                        <div className="mt-1.5 flex items-center gap-2 text-sm text-gray-500">
                          <User className="h-3.5 w-3.5" />
                          {movement.performed_by_member.full_name}
                        </div>
                      )}

                      {movement.notes && (
                        <p className="mt-2 text-sm text-gray-600">
                          {movement.notes}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-gray-500">
              No movement history recorded for this serial.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
