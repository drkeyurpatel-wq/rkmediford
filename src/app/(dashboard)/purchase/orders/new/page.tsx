'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Loader2,
  Save,
  Send,
} from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from '@/components/ui/table'
import { formatCurrency } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import type { Principal, Product, PrincipalPriceList } from '@/types/database'

interface LineItem {
  key: string
  product_id: string
  qty: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
  notes: string
}

function createEmptyItem(): LineItem {
  return {
    key: crypto.randomUUID(),
    product_id: '',
    qty: 1,
    unit_price: 0,
    gst_rate: 0,
    gst_amount: 0,
    total_amount: 0,
    notes: '',
  }
}

function recalcItem(item: LineItem): LineItem {
  const base = item.unit_price * item.qty
  const gst = base * item.gst_rate / 100
  return { ...item, gst_amount: gst, total_amount: base + gst }
}

export default function NewPurchaseOrderPage() {
  const router = useRouter()
  const supabase = createClient()

  // Master data
  const [principals, setPrincipals] = useState<Principal[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [priceLists, setPriceLists] = useState<PrincipalPriceList[]>([])

  // Form header
  const [principalId, setPrincipalId] = useState('')
  const [poDate, setPoDate] = useState(() => new Date().toISOString().split('T')[0])
  const [paymentTerms, setPaymentTerms] = useState('')
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('')
  const [deliveryAddress, setDeliveryAddress] = useState('RK Mediford Godown')
  const [notes, setNotes] = useState('')

  // Line items
  const [items, setItems] = useState<LineItem[]>([createEmptyItem()])

  // Submission state
  const [saving, setSaving] = useState(false)
  const [loadingData, setLoadingData] = useState(true)

  // Selected principal object
  const selectedPrincipal = useMemo(
    () => principals.find((p) => p.id === principalId) ?? null,
    [principals, principalId]
  )

  // Products filtered by selected principal
  const filteredProducts = useMemo(
    () => (principalId ? products.filter((p) => p.principal_id === principalId) : []),
    [products, principalId]
  )

  // Load master data
  useEffect(() => {
    async function load() {
      const [principalsRes, productsRes, priceListRes] = await Promise.all([
        supabase
          .from('principals')
          .select('*')
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('products')
          .select('*')
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('principal_price_list')
          .select('*')
          .order('effective_from', { ascending: false }),
      ])

      setPrincipals(principalsRes.data || [])
      setProducts(productsRes.data || [])
      setPriceLists(priceListRes.data || [])
      setLoadingData(false)
    }
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // When principal changes, set payment terms & clear items
  useEffect(() => {
    if (selectedPrincipal) {
      setPaymentTerms(`${selectedPrincipal.payment_terms_days} days`)
    }
    setItems([createEmptyItem()])
  }, [principalId, selectedPrincipal])

  // Get latest price for a product
  const getLatestPrice = useCallback(
    (productId: string): number => {
      const entry = priceLists.find(
        (pl) => pl.product_id === productId && pl.principal_id === principalId
      )
      return entry?.base_price ?? 0
    },
    [priceLists, principalId]
  )

  // Totals
  const subtotal = useMemo(() => items.reduce((s, i) => s + i.unit_price * i.qty, 0), [items])
  const totalGst = useMemo(() => items.reduce((s, i) => s + i.gst_amount, 0), [items])
  const grandTotal = useMemo(() => subtotal + totalGst, [subtotal, totalGst])

  // Update an item at index
  function updateItem(index: number, updates: Partial<LineItem>) {
    setItems((prev) => {
      const copy = [...prev]
      copy[index] = recalcItem({ ...copy[index], ...updates })
      return copy
    })
  }

  // Handle product selection in a row
  function handleProductSelect(index: number, productId: string) {
    const product = products.find((p) => p.id === productId)
    if (!product) return

    const latestPrice = getLatestPrice(productId)
    updateItem(index, {
      product_id: productId,
      gst_rate: product.gst_rate,
      unit_price: latestPrice,
    })
  }

  function addItem() {
    setItems((prev) => [...prev, createEmptyItem()])
  }

  function removeItem(index: number) {
    setItems((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((_, i) => i !== index)
    })
  }

  // Validate form
  function validate(): string | null {
    if (!principalId) return 'Please select a principal.'
    if (!poDate) return 'Please enter a PO date.'
    if (!deliveryAddress.trim()) return 'Please enter a delivery address.'
    const validItems = items.filter((i) => i.product_id)
    if (validItems.length === 0) return 'Please add at least one item.'
    for (let idx = 0; idx < validItems.length; idx++) {
      const item = validItems[idx]
      if (item.qty <= 0) return `Item ${idx + 1}: quantity must be greater than 0.`
      if (item.unit_price <= 0) return `Item ${idx + 1}: unit price must be greater than 0.`
    }
    return null
  }

  async function handleSave(sendAfterSave: boolean) {
    const error = validate()
    if (error) {
      toast.error('Validation Error', { description: error })
      return
    }

    setSaving(true)
    try {
      // Generate PO number
      const { data: poNumber, error: rpcError } = await supabase.rpc('next_doc_number', {
        p_doc_type: 'po',
        p_principal_code: selectedPrincipal!.short_code,
      })

      if (rpcError) throw rpcError

      const validItems = items.filter((i) => i.product_id)
      const calcSubtotal = validItems.reduce((s, i) => s + i.unit_price * i.qty, 0)
      const calcGst = validItems.reduce((s, i) => s + i.gst_amount, 0)
      const calcTotal = calcSubtotal + calcGst

      // Insert PO
      const { data: po, error: poError } = await supabase
        .from('purchase_orders')
        .insert({
          po_number: poNumber,
          po_date: poDate,
          principal_id: principalId,
          status: sendAfterSave ? 'sent' : 'draft',
          subtotal: calcSubtotal,
          gst_amount: calcGst,
          total_amount: calcTotal,
          payment_terms: paymentTerms || null,
          expected_delivery_date: expectedDeliveryDate || null,
          delivery_address: deliveryAddress,
          notes: notes || null,
        })
        .select('id')
        .single()

      if (poError) throw poError

      // Insert items
      const itemsPayload = validItems.map((item) => ({
        po_id: po.id,
        product_id: item.product_id,
        qty: item.qty,
        unit_price: item.unit_price,
        gst_rate: item.gst_rate,
        gst_amount: item.gst_amount,
        total_amount: item.total_amount,
        qty_received: 0,
        notes: item.notes || null,
      }))

      const { error: itemsError } = await supabase
        .from('purchase_order_items')
        .insert(itemsPayload)

      if (itemsError) throw itemsError

      toast.success(
        sendAfterSave
          ? 'Purchase order created and marked as sent'
          : 'Purchase order saved as draft'
      )
      router.push(`/purchase/orders/${po.id}`)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred'
      toast.error('Failed to create purchase order', { description: message })
    } finally {
      setSaving(false)
    }
  }

  if (loadingData) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="New Purchase Order" description="Create a new purchase order to a principal">
        <Button variant="outline" asChild>
          <Link href="/purchase/orders">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Orders
          </Link>
        </Button>
      </PageHeader>

      {/* Header Fields */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Order Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label>
                Principal <span className="text-red-500">*</span>
              </Label>
              <Select value={principalId} onValueChange={setPrincipalId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select principal..." />
                </SelectTrigger>
                <SelectContent>
                  {principals.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.short_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="po_date">
                PO Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="po_date"
                type="date"
                value={poDate}
                onChange={(e) => setPoDate(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment_terms">Payment Terms</Label>
              <Input
                id="payment_terms"
                placeholder="e.g. 30 days"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="expected_delivery_date">Expected Delivery Date</Label>
              <Input
                id="expected_delivery_date"
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="delivery_address">
                Delivery Address <span className="text-red-500">*</span>
              </Label>
              <Input
                id="delivery_address"
                placeholder="Delivery address"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
              />
            </div>

            <div className="space-y-2 md:col-span-2 lg:col-span-3">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                rows={2}
                placeholder="Any additional notes for this PO..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Items Section */}
      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Line Items</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItem}
            disabled={!principalId}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>
        </CardHeader>
        <CardContent>
          {!principalId ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Select a principal first to add items.
            </p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">#</TableHead>
                    <TableHead className="min-w-[220px]">Product</TableHead>
                    <TableHead className="w-[100px]">Qty</TableHead>
                    <TableHead className="w-[140px]">Unit Price</TableHead>
                    <TableHead className="w-[90px]">GST %</TableHead>
                    <TableHead className="w-[130px] text-right">GST Amt</TableHead>
                    <TableHead className="w-[140px] text-right">Total</TableHead>
                    <TableHead className="w-[50px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, index) => (
                    <TableRow key={item.key}>
                      <TableCell className="text-muted-foreground">{index + 1}</TableCell>
                      <TableCell>
                        <Select
                          value={item.product_id}
                          onValueChange={(val) => handleProductSelect(index, val)}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Select product..." />
                          </SelectTrigger>
                          <SelectContent>
                            {filteredProducts.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name}
                                {p.product_code ? ` (${p.product_code})` : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          className="h-9"
                          value={item.qty}
                          onChange={(e) =>
                            updateItem(index, { qty: Number(e.target.value) || 0 })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          className="h-9"
                          value={item.unit_price}
                          onChange={(e) =>
                            updateItem(index, {
                              unit_price: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          className="h-9"
                          value={item.gst_rate}
                          onChange={(e) =>
                            updateItem(index, {
                              gst_rate: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right text-sm">
                        {formatCurrency(item.gst_amount)}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium">
                        {formatCurrency(item.total_amount)}
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:text-red-700"
                          onClick={() => removeItem(index)}
                          disabled={items.length <= 1}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={5} className="text-right font-medium">
                      Subtotal
                    </TableCell>
                    <TableCell />
                    <TableCell className="text-right font-medium">
                      {formatCurrency(subtotal)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5} className="text-right font-medium">
                      Total GST
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(totalGst)}
                    </TableCell>
                    <TableCell />
                    <TableCell />
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={5} className="text-right text-base font-semibold">
                      Grand Total
                    </TableCell>
                    <TableCell />
                    <TableCell className="text-right text-base font-semibold">
                      {formatCurrency(grandTotal)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <Separator className="my-6" />
      <div className="flex items-center justify-end gap-3 pb-8">
        <Button variant="outline" asChild>
          <Link href="/purchase/orders">Cancel</Link>
        </Button>
        <Button
          variant="secondary"
          disabled={saving}
          onClick={() => handleSave(false)}
        >
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save Draft
        </Button>
        <Button
          disabled={saving}
          onClick={() => handleSave(true)}
        >
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-2 h-4 w-4" />
          )}
          Save &amp; Send
        </Button>
      </div>
    </div>
  )
}
