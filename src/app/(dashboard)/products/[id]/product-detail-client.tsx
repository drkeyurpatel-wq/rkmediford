'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Plus,
  Package,
  DollarSign,
  Boxes,
  ShieldCheck,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { cn, formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import type { Product, PrincipalPriceList, InventorySerial } from '@/types/database'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProductDetailClientProps {
  product: Product
  priceHistory: PrincipalPriceList[]
  serials: InventorySerial[]
  serialCount: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getTypeBadgeColor(type: string): string {
  switch (type) {
    case 'equipment':
      return 'bg-blue-100 text-blue-800'
    case 'consumable':
      return 'bg-emerald-100 text-emerald-800'
    case 'spare_part':
      return 'bg-amber-100 text-amber-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

function formatProductType(type: string): string {
  return type
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

// ---------------------------------------------------------------------------
// Price form schema
// ---------------------------------------------------------------------------

const priceSchema = z.object({
  base_price: z.coerce.number().positive('Price must be greater than zero'),
  effective_from: z.string().min(1, 'Effective from date is required'),
  effective_to: z.string().optional(),
  notes: z.string().optional(),
})

type PriceFormValues = {
  base_price: number
  effective_from: string
  effective_to?: string
  notes?: string
}

// ---------------------------------------------------------------------------
// Info Row
// ---------------------------------------------------------------------------

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string
  value: React.ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex justify-between py-2">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn('text-sm font-medium text-right', mono && 'font-mono')}>
        {value || <span className="text-muted-foreground">-</span>}
      </dd>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function ProductDetailClient({
  product,
  priceHistory,
  serials,
  serialCount,
}: ProductDetailClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const [priceDialogOpen, setPriceDialogOpen] = useState(false)
  const [savingPrice, setSavingPrice] = useState(false)

  const priceForm = useForm<PriceFormValues>({
    resolver: zodResolver(priceSchema) as never,
    defaultValues: {
      base_price: 0,
      effective_from: new Date().toISOString().split('T')[0],
      effective_to: '',
      notes: '',
    },
  })

  const onSubmitPrice = async (values: PriceFormValues) => {
    setSavingPrice(true)
    try {
      const payload = {
        product_id: product.id,
        principal_id: product.principal_id,
        base_price: values.base_price,
        currency: 'INR',
        effective_from: values.effective_from,
        effective_to: values.effective_to?.trim() || null,
        notes: values.notes?.trim() || null,
      }

      const { error } = await supabase
        .from('principal_price_list')
        .insert(payload)
      if (error) throw error

      toast.success('Price entry added successfully')
      setPriceDialogOpen(false)
      priceForm.reset({
        base_price: 0,
        effective_from: new Date().toISOString().split('T')[0],
        effective_to: '',
        notes: '',
      })
      router.refresh()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to add price entry'
      toast.error(message)
    } finally {
      setSavingPrice(false)
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center gap-4 pb-6">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/products">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-gray-900">
              {product.name}
            </h1>
            <Badge
              className={cn(
                'font-normal',
                getTypeBadgeColor(product.product_type)
              )}
              variant="secondary"
            >
              {formatProductType(product.product_type)}
            </Badge>
            <Badge
              className={cn(
                'font-normal',
                product.is_active
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-800'
              )}
              variant="secondary"
            >
              {product.is_active ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          {product.product_code && (
            <p className="mt-1 text-sm text-muted-foreground">
              Code: {product.product_code}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Product Info Card */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Product Information</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y">
                <InfoRow
                  label="Principal"
                  value={
                    product.principal
                      ? `${product.principal.short_code} - ${product.principal.name}`
                      : '-'
                  }
                />
                <InfoRow label="Product Code" value={product.product_code} mono />
                <InfoRow label="SKU" value={product.sku} mono />
                <InfoRow
                  label="Type"
                  value={formatProductType(product.product_type)}
                />
                <InfoRow label="Category" value={product.category} />
                <InfoRow label="Sub-category" value={product.sub_category} />
                <InfoRow label="HSN Code" value={product.hsn_code} mono />
                <InfoRow label="GST Rate" value={`${product.gst_rate}%`} />
                <InfoRow label="Unit" value={product.unit} />
                <InfoRow
                  label="Warranty"
                  value={
                    product.warranty_months > 0
                      ? `${product.warranty_months} months`
                      : 'None'
                  }
                />
                <InfoRow label="Created" value={formatDate(product.created_at)} />
                <InfoRow label="Updated" value={formatDate(product.updated_at)} />
              </dl>

              {product.description && (
                <>
                  <Separator className="my-4" />
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">
                      Description
                    </h4>
                    <p className="text-sm whitespace-pre-wrap">
                      {product.description}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Specifications */}
          {product.specifications &&
            Object.keys(product.specifications).length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Specifications</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="divide-y">
                    {Object.entries(product.specifications).map(
                      ([key, value]) => (
                        <InfoRow key={key} label={key} value={value} />
                      )
                    )}
                  </dl>
                </CardContent>
              </Card>
            )}
        </div>

        {/* Summary Cards */}
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                  <DollarSign className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Current Price
                  </p>
                  <p className="text-lg font-semibold">
                    {priceHistory.length > 0
                      ? formatCurrency(priceHistory[0].base_price)
                      : 'Not set'}
                  </p>
                </div>
              </div>
              {priceHistory.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Effective from {formatDate(priceHistory[0].effective_from)}
                  {priceHistory[0].effective_to &&
                    ` to ${formatDate(priceHistory[0].effective_to)}`}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50">
                  <Boxes className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    Inventory Units
                  </p>
                  <p className="text-lg font-semibold">{serialCount}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Total tracked serial numbers
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50">
                  <ShieldCheck className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Warranty</p>
                  <p className="text-lg font-semibold">
                    {product.warranty_months > 0
                      ? `${product.warranty_months} months`
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tabs: Price History & Inventory */}
      <div className="mt-8">
        <Tabs defaultValue="price-history">
          <TabsList>
            <TabsTrigger value="price-history">
              Price History ({priceHistory.length})
            </TabsTrigger>
            <TabsTrigger value="inventory">
              Inventory ({serialCount})
            </TabsTrigger>
          </TabsList>

          {/* Price History Tab */}
          <TabsContent value="price-history" className="mt-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium">Price History</h3>
              <Button
                size="sm"
                onClick={() => {
                  priceForm.reset({
                    base_price: 0,
                    effective_from: new Date().toISOString().split('T')[0],
                    effective_to: '',
                    notes: '',
                  })
                  setPriceDialogOpen(true)
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Price
              </Button>
            </div>

            {priceHistory.length === 0 ? (
              <Card>
                <CardContent className="py-12">
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 mb-3">
                      <DollarSign className="h-6 w-6 text-gray-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-900">
                      No price entries yet
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add the first price for this product.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Base Price</TableHead>
                      <TableHead>Currency</TableHead>
                      <TableHead>Effective From</TableHead>
                      <TableHead>Effective To</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Added</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priceHistory.map((price, idx) => (
                      <TableRow key={price.id}>
                        <TableCell className="font-semibold">
                          {formatCurrency(price.base_price)}
                          {idx === 0 && (
                            <Badge
                              className="ml-2 bg-green-100 text-green-800 font-normal"
                              variant="secondary"
                            >
                              Current
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>{price.currency}</TableCell>
                        <TableCell>{formatDate(price.effective_from)}</TableCell>
                        <TableCell>
                          {price.effective_to
                            ? formatDate(price.effective_to)
                            : 'Ongoing'}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {price.notes || '-'}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(price.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* Inventory Tab */}
          <TabsContent value="inventory" className="mt-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium">Inventory Serial Numbers</h3>
            </div>

            {serials.length === 0 ? (
              <Card>
                <CardContent className="py-12">
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 mb-3">
                      <Package className="h-6 w-6 text-gray-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-900">
                      No serial numbers tracked
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Serial numbers are created when goods are received via GRN.
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Serial Number</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Purchase Date</TableHead>
                      <TableHead>Purchase Price</TableHead>
                      <TableHead>Warranty End</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {serials.map((serial) => (
                      <TableRow key={serial.id}>
                        <TableCell className="font-mono text-sm font-medium">
                          {serial.serial_number}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              'font-normal',
                              getStatusColor(serial.status)
                            )}
                            variant="secondary"
                          >
                            {serial.status
                              .split('_')
                              .map(
                                (w) =>
                                  w.charAt(0).toUpperCase() + w.slice(1)
                              )
                              .join(' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>{serial.location}</TableCell>
                        <TableCell>
                          {formatDate(serial.purchase_date)}
                        </TableCell>
                        <TableCell>
                          {serial.purchase_price != null
                            ? formatCurrency(serial.purchase_price)
                            : '-'}
                        </TableCell>
                        <TableCell>
                          {formatDate(serial.warranty_end)}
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

      {/* Add Price Dialog */}
      <Dialog open={priceDialogOpen} onOpenChange={setPriceDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Price Entry</DialogTitle>
            <DialogDescription>
              Add a new price for {product.name}.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={priceForm.handleSubmit(onSubmitPrice)}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="base_price">
                Base Price (INR) <span className="text-red-500">*</span>
              </Label>
              <Input
                id="base_price"
                type="number"
                step="0.01"
                min={0}
                placeholder="0.00"
                {...priceForm.register('base_price')}
              />
              {priceForm.formState.errors.base_price && (
                <p className="text-xs text-red-500">
                  {priceForm.formState.errors.base_price.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="effective_from">
                  Effective From <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="effective_from"
                  type="date"
                  {...priceForm.register('effective_from')}
                />
                {priceForm.formState.errors.effective_from && (
                  <p className="text-xs text-red-500">
                    {priceForm.formState.errors.effective_from.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="effective_to">Effective To</Label>
                <Input
                  id="effective_to"
                  type="date"
                  {...priceForm.register('effective_to')}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="price_notes">Notes</Label>
              <Textarea
                id="price_notes"
                placeholder="Any notes about this price entry..."
                rows={3}
                {...priceForm.register('notes')}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPriceDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingPrice}>
                {savingPrice ? 'Saving...' : 'Add Price'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
