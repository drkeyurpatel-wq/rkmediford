'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Send,
  Loader2,
} from 'lucide-react'

import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
} from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import type { IndentStatus } from '@/types/database'

interface ProductWithPrincipal {
  id: string
  name: string
  is_active: boolean
  principal?: { id: string; name: string; short_code: string } | null
}

interface PriceListEntry {
  product_id: string
  base_price: number
}

interface IndentItemRow {
  key: string
  product_id: string
  qty: number
  estimated_price: number | null
  notes: string
}

const REASON_OPTIONS = [
  { value: 'customer_order', label: 'Customer Order' },
  { value: 'stock_replenish', label: 'Stock Replenish' },
  { value: 'demo_request', label: 'Demo Request' },
]

function createEmptyItem(): IndentItemRow {
  return {
    key: crypto.randomUUID(),
    product_id: '',
    qty: 1,
    estimated_price: null,
    notes: '',
  }
}

export default function NewIndentPage() {
  const router = useRouter()
  const supabase = createClient()

  const [products, setProducts] = useState<ProductWithPrincipal[]>([])
  const [priceList, setPriceList] = useState<PriceListEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Form state
  const [indentDate, setIndentDate] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [reason, setReason] = useState('')
  const [referenceText, setReferenceText] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<IndentItemRow[]>([createEmptyItem()])

  useEffect(() => {
    async function loadData() {
      const [productsRes, priceRes] = await Promise.all([
        supabase
          .from('products')
          .select('*, principal:principals(id, name, short_code)')
          .eq('is_active', true)
          .order('name'),
        supabase
          .from('principal_price_list')
          .select('product_id, base_price')
          .order('effective_from', { ascending: false }),
      ])

      setProducts(productsRes.data || [])
      setPriceList(priceRes.data || [])
      setLoading(false)
    }
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const getLatestPrice = useCallback(
    (productId: string): number | null => {
      const entry = priceList.find((p) => p.product_id === productId)
      return entry?.base_price ?? null
    },
    [priceList]
  )

  function updateItem(key: string, field: keyof IndentItemRow, value: string | number | null) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item
        const updated = { ...item, [field]: value }
        // Auto-fill price when product is selected
        if (field === 'product_id' && typeof value === 'string' && value) {
          const price = getLatestPrice(value)
          if (price !== null) {
            updated.estimated_price = price
          }
        }
        return updated
      })
    )
  }

  function addItem() {
    setItems((prev) => [...prev, createEmptyItem()])
  }

  function removeItem(key: string) {
    setItems((prev) => {
      if (prev.length <= 1) {
        toast.error('At least one item is required')
        return prev
      }
      return prev.filter((item) => item.key !== key)
    })
  }

  function validateForm(): boolean {
    if (!indentDate) {
      toast.error('Indent date is required')
      return false
    }
    if (!reason) {
      toast.error('Please select a reason')
      return false
    }
    const validItems = items.filter((item) => item.product_id)
    if (validItems.length === 0) {
      toast.error('Please add at least one item with a product')
      return false
    }
    for (const item of validItems) {
      if (item.qty < 1) {
        toast.error('Quantity must be at least 1 for all items')
        return false
      }
    }
    return true
  }

  async function handleSave(status: IndentStatus) {
    if (!validateForm()) return

    setSaving(true)
    try {
      // Generate indent number via RPC
      const { data: indentNumber, error: rpcError } = await supabase.rpc(
        'next_doc_number',
        { p_doc_type: 'indent' }
      )

      if (rpcError) {
        toast.error('Failed to generate indent number', {
          description: rpcError.message,
        })
        setSaving(false)
        return
      }

      // Insert the indent
      const { data: indent, error: indentError } = await supabase
        .from('purchase_indents')
        .insert({
          indent_number: indentNumber,
          indent_date: indentDate,
          reason,
          reference_text: referenceText || null,
          notes: notes || null,
          status,
        })
        .select('id')
        .single()

      if (indentError) {
        toast.error('Failed to create indent', {
          description: indentError.message,
        })
        setSaving(false)
        return
      }

      // Insert items (filter out empty rows)
      const validItems = items.filter((item) => item.product_id)
      if (validItems.length > 0) {
        const { error: itemsError } = await supabase
          .from('purchase_indent_items')
          .insert(
            validItems.map((item) => ({
              indent_id: indent.id,
              product_id: item.product_id,
              qty: item.qty,
              estimated_price: item.estimated_price,
              notes: item.notes || null,
            }))
          )

        if (itemsError) {
          toast.error('Indent created but failed to add items', {
            description: itemsError.message,
          })
          router.push(`/purchase/indents/${indent.id}`)
          return
        }
      }

      toast.success(
        status === 'submitted'
          ? 'Indent submitted successfully'
          : 'Indent saved as draft'
      )
      router.push(`/purchase/indents/${indent.id}`)
    } catch {
      toast.error('An unexpected error occurred')
    } finally {
      setSaving(false)
    }
  }

  const estimatedTotal = items.reduce((sum, item) => {
    if (!item.product_id || !item.estimated_price) return sum
    return sum + item.qty * item.estimated_price
  }, 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="New Purchase Indent" description="Create a new purchase indent request">
        <Link href="/purchase/indents">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </Link>
      </PageHeader>

      <div className="space-y-6">
        {/* Indent Details Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Indent Details</CardTitle>
            <CardDescription>Basic information about this indent request</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="indent_date">Indent Date *</Label>
                <Input
                  id="indent_date"
                  type="date"
                  value={indentDate}
                  onChange={(e) => setIndentDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Reason *</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger id="reason">
                    <SelectValue placeholder="Select reason" />
                  </SelectTrigger>
                  <SelectContent>
                    {REASON_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reference_text">Reference</Label>
                <Input
                  id="reference_text"
                  placeholder="e.g. Customer PO, enquiry ref"
                  value={referenceText}
                  onChange={(e) => setReferenceText(e.target.value)}
                />
              </div>

              <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Any additional notes or instructions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Items Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Items</CardTitle>
                <CardDescription>Products to be procured</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addItem}>
                <Plus className="mr-2 h-4 w-4" />
                Add Item
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">#</TableHead>
                    <TableHead className="min-w-[250px]">Product *</TableHead>
                    <TableHead className="w-[100px]">Qty *</TableHead>
                    <TableHead className="w-[160px]">Est. Price</TableHead>
                    <TableHead className="w-[120px] text-right">Line Total</TableHead>
                    <TableHead className="min-w-[180px]">Notes</TableHead>
                    <TableHead className="w-[50px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, index) => (
                    <TableRow key={item.key}>
                      <TableCell className="text-muted-foreground text-center">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={item.product_id}
                          onValueChange={(val) => updateItem(item.key, 'product_id', val)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select product" />
                          </SelectTrigger>
                          <SelectContent>
                            {products.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name}
                                {p.principal ? ` (${p.principal.short_code})` : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) =>
                            updateItem(item.key, 'qty', parseInt(e.target.value) || 1)
                          }
                          className="w-full"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="0.00"
                          value={item.estimated_price ?? ''}
                          onChange={(e) =>
                            updateItem(
                              item.key,
                              'estimated_price',
                              e.target.value ? parseFloat(e.target.value) : null
                            )
                          }
                          className="w-full"
                        />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {item.product_id && item.estimated_price
                          ? formatCurrency(item.qty * item.estimated_price)
                          : '-'}
                      </TableCell>
                      <TableCell>
                        <Input
                          placeholder="Item notes"
                          value={item.notes}
                          onChange={(e) =>
                            updateItem(item.key, 'notes', e.target.value)
                          }
                          className="w-full"
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:text-red-700"
                          onClick={() => removeItem(item.key)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Remove item</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Estimated total */}
            {estimatedTotal > 0 && (
              <div className="mt-4 flex justify-end">
                <div className="w-64 space-y-2">
                  <Separator />
                  <div className="flex justify-between text-sm font-medium">
                    <span>Estimated Total</span>
                    <span>{formatCurrency(estimatedTotal)}</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pb-8">
          <Link href="/purchase/indents">
            <Button variant="outline" disabled={saving}>
              Cancel
            </Button>
          </Link>
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => handleSave('draft')}
          >
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save as Draft
          </Button>
          <Button
            disabled={saving}
            onClick={() => handleSave('submitted')}
          >
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            Submit
          </Button>
        </div>
      </div>
    </div>
  )
}
