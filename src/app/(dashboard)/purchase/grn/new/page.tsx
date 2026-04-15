'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Save, Loader2, Package, Hash } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
import type {
  PurchaseOrderItem,
  Product,
  ProductType,
} from '@/types/database'

interface POOption {
  id: string
  po_number: string
  principal_id: string
  principal?: { id: string; name: string; short_code: string }
  status: string
}

interface POItemWithDetails extends PurchaseOrderItem {
  product?: Product
  already_received: number
}

interface GRNLineItem {
  po_item_id: string
  product_id: string
  product_name: string
  product_type: ProductType
  unit: string
  po_qty: number
  already_received: number
  max_receivable: number
  qty_receiving: number
  qty_accepted: number
  qty_rejected: number
  rejection_reason: string
  unit_price: number
  serials: string[]
}

export default function NewGRNPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-gray-400" /></div>}>
      <NewGRNContent />
    </Suspense>
  )
}

function NewGRNContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const preselectedPoId = searchParams.get('po_id')

  const supabase = createClient()

  const [saving, setSaving] = useState(false)
  const [loadingPOs, setLoadingPOs] = useState(true)
  const [loadingItems, setLoadingItems] = useState(false)

  const [purchaseOrders, setPurchaseOrders] = useState<POOption[]>([])
  const [selectedPoId, setSelectedPoId] = useState<string>('')
  const [selectedPO, setSelectedPO] = useState<POOption | null>(null)
  const [grnDate, setGrnDate] = useState(() => new Date().toISOString().split('T')[0])
  const [notes, setNotes] = useState('')
  const [lineItems, setLineItems] = useState<GRNLineItem[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Load available POs
  useEffect(() => {
    async function loadPOs() {
      setLoadingPOs(true)
      const { data } = await supabase
        .from('purchase_orders')
        .select('id, po_number, principal_id, status, principal:principals(id, name, short_code)')
        .in('status', ['sent', 'acknowledged', 'partially_received'])
        .order('po_date', { ascending: false })

      // Supabase returns joins as arrays; normalize to single object
      const normalized: POOption[] = (data || []).map((po: any) => ({
        ...po,
        principal: Array.isArray(po.principal) ? po.principal[0] : po.principal,
      }))
      setPurchaseOrders(normalized)
      setLoadingPOs(false)

      // Auto-select if po_id is in URL
      if (preselectedPoId && normalized.length > 0) {
        const match = normalized.find((po) => po.id === preselectedPoId)
        if (match) {
          setSelectedPoId(preselectedPoId)
          setSelectedPO(match)
        }
      }
    }
    loadPOs()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load PO items when PO changes
  const loadPOItems = useCallback(async (poId: string) => {
    if (!poId) {
      setLineItems([])
      return
    }

    setLoadingItems(true)
    setErrors({})

    // Fetch PO items with product details
    const { data: poItems } = await supabase
      .from('purchase_order_items')
      .select('*, product:products(id, name, product_type, unit, product_code)')
      .eq('po_id', poId)

    if (!poItems) {
      setLoadingItems(false)
      return
    }

    // Fetch already received quantities from previous GRNs for this PO
    const { data: existingGRNItems } = await supabase
      .from('grn_items')
      .select('po_item_id, qty_received, grn:goods_receipt_notes!inner(po_id)')
      .eq('grn.po_id', poId)

    // Calculate already received per PO item
    const receivedMap: Record<string, number> = {}
    if (existingGRNItems) {
      for (const item of existingGRNItems) {
        if (item.po_item_id) {
          receivedMap[item.po_item_id] = (receivedMap[item.po_item_id] || 0) + item.qty_received
        }
      }
    }

    const items: GRNLineItem[] = (poItems as POItemWithDetails[]).map((poItem) => {
      const alreadyReceived = receivedMap[poItem.id] || 0
      const maxReceivable = poItem.qty - alreadyReceived

      return {
        po_item_id: poItem.id,
        product_id: poItem.product_id,
        product_name: poItem.product?.name || 'Unknown',
        product_type: poItem.product?.product_type || 'consumable',
        unit: poItem.product?.unit || 'nos',
        po_qty: poItem.qty,
        already_received: alreadyReceived,
        max_receivable: maxReceivable,
        qty_receiving: 0,
        qty_accepted: 0,
        qty_rejected: 0,
        rejection_reason: '',
        unit_price: poItem.unit_price,
        serials: [],
      }
    })

    setLineItems(items)
    setLoadingItems(false)
  }, [supabase])

  useEffect(() => {
    if (selectedPoId) {
      loadPOItems(selectedPoId)
    }
  }, [selectedPoId, loadPOItems])

  function handlePOChange(poId: string) {
    setSelectedPoId(poId)
    const po = purchaseOrders.find((p) => p.id === poId) || null
    setSelectedPO(po)
  }

  function updateLineItem(index: number, field: keyof GRNLineItem, value: number | string) {
    setLineItems((prev) => {
      const updated = [...prev]
      const item = { ...updated[index] }

      if (field === 'qty_receiving') {
        const qty = Math.max(0, Math.min(Number(value), item.max_receivable))
        item.qty_receiving = qty
        // Default: all accepted, none rejected
        item.qty_accepted = qty
        item.qty_rejected = 0
        item.rejection_reason = ''

        // Reset serials array if equipment
        if (item.product_type === 'equipment') {
          item.serials = Array(qty).fill('')
        }
      } else if (field === 'qty_accepted') {
        const accepted = Math.max(0, Math.min(Number(value), item.qty_receiving))
        item.qty_accepted = accepted
        item.qty_rejected = item.qty_receiving - accepted
      } else if (field === 'qty_rejected') {
        const rejected = Math.max(0, Math.min(Number(value), item.qty_receiving))
        item.qty_rejected = rejected
        item.qty_accepted = item.qty_receiving - rejected
      } else if (field === 'rejection_reason') {
        item.rejection_reason = String(value)
      }

      updated[index] = item
      return updated
    })
  }

  function updateSerial(itemIndex: number, serialIndex: number, value: string) {
    setLineItems((prev) => {
      const updated = [...prev]
      const item = { ...updated[itemIndex] }
      const serials = [...item.serials]
      serials[serialIndex] = value
      item.serials = serials
      updated[itemIndex] = item
      return updated
    })
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {}

    if (!selectedPoId) {
      newErrors.po_id = 'Please select a purchase order'
    }

    if (!grnDate) {
      newErrors.grn_date = 'GRN date is required'
    }

    const hasAnyQty = lineItems.some((item) => item.qty_receiving > 0)
    if (!hasAnyQty) {
      newErrors.items = 'At least one item must have a quantity to receive'
    }

    // Validate serials for equipment items
    for (let i = 0; i < lineItems.length; i++) {
      const item = lineItems[i]
      if (item.product_type === 'equipment' && item.qty_receiving > 0) {
        for (let s = 0; s < item.serials.length; s++) {
          if (!item.serials[s].trim()) {
            newErrors[`serial_${i}_${s}`] = 'Serial number is required'
          }
        }

        // Check for duplicate serials within this item
        const trimmedSerials = item.serials.map((s) => s.trim()).filter(Boolean)
        const uniqueSerials = new Set(trimmedSerials)
        if (uniqueSerials.size !== trimmedSerials.length) {
          newErrors[`serial_dup_${i}`] = 'Duplicate serial numbers found'
        }
      }

      if (item.qty_rejected > 0 && !item.rejection_reason.trim()) {
        newErrors[`rejection_${i}`] = 'Rejection reason is required when qty is rejected'
      }
    }

    // Check for duplicate serials across all items
    const allSerials: string[] = []
    for (const item of lineItems) {
      if (item.product_type === 'equipment') {
        for (const serial of item.serials) {
          if (serial.trim()) {
            if (allSerials.includes(serial.trim())) {
              newErrors.serial_global = 'Duplicate serial numbers found across items'
            }
            allSerials.push(serial.trim())
          }
        }
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  async function handleSave() {
    if (!validate()) return

    setSaving(true)
    setErrors({})

    try {
      // 1. Generate GRN number
      const { data: grnNumber, error: seqError } = await supabase.rpc('next_doc_number', {
        p_doc_type: 'grn',
      })

      if (seqError) throw new Error(`Failed to generate GRN number: ${seqError.message}`)

      // 2. Insert GRN
      const { data: grn, error: grnError } = await supabase
        .from('goods_receipt_notes')
        .insert({
          grn_number: grnNumber,
          grn_date: grnDate,
          po_id: selectedPoId,
          principal_id: selectedPO!.principal_id,
          status: 'draft' as const,
          notes: notes || null,
        })
        .select('id')
        .single()

      if (grnError) throw new Error(`Failed to create GRN: ${grnError.message}`)

      const grnId = grn.id
      const activeItems = lineItems.filter((item) => item.qty_receiving > 0)

      // 3. Insert GRN items
      const grnItemsPayload = activeItems.map((item) => ({
        grn_id: grnId,
        po_item_id: item.po_item_id,
        product_id: item.product_id,
        qty_received: item.qty_receiving,
        qty_accepted: item.qty_accepted,
        qty_rejected: item.qty_rejected,
        rejection_reason: item.qty_rejected > 0 ? item.rejection_reason : null,
        notes: null,
      }))

      const { data: insertedGRNItems, error: itemsError } = await supabase
        .from('grn_items')
        .insert(grnItemsPayload)
        .select('id, po_item_id, product_id, qty_received')

      if (itemsError) throw new Error(`Failed to create GRN items: ${itemsError.message}`)

      // Build a map from po_item_id to grn_item_id for serial linking
      const grnItemMap: Record<string, string> = {}
      if (insertedGRNItems) {
        for (const grnItem of insertedGRNItems) {
          if (grnItem.po_item_id) {
            grnItemMap[grnItem.po_item_id] = grnItem.id
          }
        }
      }

      // 4. Process each active item for inventory
      for (const item of activeItems) {
        const grnItemId = grnItemMap[item.po_item_id]

        if (item.product_type === 'equipment') {
          // Equipment: create inventory_serials + grn_serials + stock_movements
          for (const serialNumber of item.serials) {
            if (!serialNumber.trim()) continue

            // Create inventory serial record
            const { data: serialRecord, error: serialError } = await supabase
              .from('inventory_serials')
              .insert({
                product_id: item.product_id,
                serial_number: serialNumber.trim(),
                principal_id: selectedPO!.principal_id,
                status: 'in_warehouse' as const,
                location: 'Main Warehouse',
                po_id: selectedPoId,
                grn_id: grnId,
                purchase_price: item.unit_price,
                purchase_date: grnDate,
              })
              .select('id')
              .single()

            if (serialError) throw new Error(`Failed to create serial ${serialNumber}: ${serialError.message}`)

            // Create grn_serials link
            await supabase
              .from('grn_serials')
              .insert({
                grn_item_id: grnItemId,
                serial_id: serialRecord.id,
                notes: null,
              })

            // Create stock movement for each serial
            await supabase
              .from('stock_movements')
              .insert({
                movement_type: 'grn_inward' as const,
                movement_date: grnDate,
                product_id: item.product_id,
                serial_id: serialRecord.id,
                qty: 1,
                from_location: null,
                to_location: 'Main Warehouse',
                reference_type: 'grn',
                reference_id: grnId,
                notes: `GRN ${grnNumber} - Serial: ${serialNumber.trim()}`,
              })
          }
        } else {
          // Consumable / Spare Part: upsert inventory_bulk + stock_movement
          // Try to find existing bulk record
          const { data: existingBulk } = await supabase
            .from('inventory_bulk')
            .select('id, qty_on_hand, qty_available')
            .eq('product_id', item.product_id)
            .eq('principal_id', selectedPO!.principal_id)
            .eq('location', 'Main Warehouse')
            .maybeSingle()

          if (existingBulk) {
            // Update existing
            await supabase
              .from('inventory_bulk')
              .update({
                qty_on_hand: existingBulk.qty_on_hand + item.qty_accepted,
                qty_available: existingBulk.qty_available + item.qty_accepted,
                last_purchase_price: item.unit_price,
              })
              .eq('id', existingBulk.id)
          } else {
            // Insert new
            await supabase
              .from('inventory_bulk')
              .insert({
                product_id: item.product_id,
                principal_id: selectedPO!.principal_id,
                qty_on_hand: item.qty_accepted,
                qty_reserved: 0,
                qty_available: item.qty_accepted,
                reorder_level: 0,
                last_purchase_price: item.unit_price,
                avg_purchase_price: item.unit_price,
                location: 'Main Warehouse',
              })
          }

          // Stock movement for bulk
          await supabase
            .from('stock_movements')
            .insert({
              movement_type: 'grn_inward' as const,
              movement_date: grnDate,
              product_id: item.product_id,
              serial_id: null,
              qty: item.qty_accepted,
              from_location: null,
              to_location: 'Main Warehouse',
              reference_type: 'grn',
              reference_id: grnId,
              notes: `GRN ${grnNumber} - Qty: ${item.qty_accepted}`,
            })
        }

        // 5. Update purchase_order_items.qty_received
        const { data: currentPOItem } = await supabase
          .from('purchase_order_items')
          .select('qty_received')
          .eq('id', item.po_item_id)
          .single()

        if (currentPOItem) {
          await supabase
            .from('purchase_order_items')
            .update({
              qty_received: currentPOItem.qty_received + item.qty_receiving,
            })
            .eq('id', item.po_item_id)
        }
      }

      // 6. Update PO status based on total received
      const { data: allPOItems } = await supabase
        .from('purchase_order_items')
        .select('qty, qty_received')
        .eq('po_id', selectedPoId)

      if (allPOItems) {
        const allFullyReceived = allPOItems.every(
          (poItem) => poItem.qty_received >= poItem.qty
        )
        const newPOStatus = allFullyReceived ? 'fully_received' : 'partially_received'

        await supabase
          .from('purchase_orders')
          .update({ status: newPOStatus })
          .eq('id', selectedPoId)
      }

      router.push(`/purchase/grn/${grnId}`)
    } catch (error) {
      console.error('Save error:', error)
      setErrors({ save: error instanceof Error ? error.message : 'Failed to save GRN' })
    } finally {
      setSaving(false)
    }
  }

  const totalReceiving = lineItems.reduce((sum, item) => sum + item.qty_receiving, 0)
  const totalAccepted = lineItems.reduce((sum, item) => sum + item.qty_accepted, 0)
  const totalRejected = lineItems.reduce((sum, item) => sum + item.qty_rejected, 0)

  return (
    <div>
      <PageHeader
        title="New Goods Receipt Note"
        description="Receive goods against a purchase order"
      >
        <Button variant="outline" asChild>
          <Link href="/purchase/grn">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to GRNs
          </Link>
        </Button>
      </PageHeader>

      {errors.save && (
        <div className="mb-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errors.save}
        </div>
      )}

      {/* Header Fields */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">GRN Details</CardTitle>
          <CardDescription>
            GRN number will be auto-generated on save
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="po_id">Purchase Order *</Label>
              {loadingPOs ? (
                <div className="flex h-10 items-center text-sm text-muted-foreground">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading orders...
                </div>
              ) : (
                <Select
                  value={selectedPoId}
                  onValueChange={handlePOChange}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a purchase order" />
                  </SelectTrigger>
                  <SelectContent>
                    {purchaseOrders.map((po) => (
                      <SelectItem key={po.id} value={po.id}>
                        {po.po_number} - {po.principal?.name || 'Unknown'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {errors.po_id && (
                <p className="text-sm text-red-600">{errors.po_id}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="grn_date">GRN Date *</Label>
              <Input
                id="grn_date"
                type="date"
                value={grnDate}
                onChange={(e) => setGrnDate(e.target.value)}
              />
              {errors.grn_date && (
                <p className="text-sm text-red-600">{errors.grn_date}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Principal</Label>
              <Input
                value={selectedPO?.principal?.name || '-'}
                disabled
                className="bg-muted"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes for this GRN..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      {/* PO Items Table */}
      {selectedPoId && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Receiving Items</CardTitle>
            <CardDescription>
              Enter quantities being received. For equipment items, serial numbers are mandatory.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingItems ? (
              <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading PO items...
              </div>
            ) : lineItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No items found for this purchase order.
              </p>
            ) : (
              <>
                {errors.items && (
                  <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    {errors.items}
                  </div>
                )}

                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[200px]">Product</TableHead>
                        <TableHead className="text-center">Type</TableHead>
                        <TableHead className="text-center">PO Qty</TableHead>
                        <TableHead className="text-center">Already Received</TableHead>
                        <TableHead className="text-center">Receivable</TableHead>
                        <TableHead className="text-center">Qty Receiving</TableHead>
                        <TableHead className="text-center">Accepted</TableHead>
                        <TableHead className="text-center">Rejected</TableHead>
                        <TableHead className="min-w-[180px]">Rejection Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lineItems.map((item, index) => (
                        <TableRow key={item.po_item_id}>
                          <TableCell>
                            <div className="font-medium">{item.product_name}</div>
                            <div className="text-xs text-muted-foreground">{item.unit}</div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant="outline"
                              className={
                                item.product_type === 'equipment'
                                  ? 'border-blue-300 text-blue-700'
                                  : 'border-gray-300 text-gray-600'
                              }
                            >
                              {item.product_type === 'equipment' ? (
                                <Package className="mr-1 h-3 w-3" />
                              ) : null}
                              {item.product_type.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-medium">
                            {item.po_qty}
                          </TableCell>
                          <TableCell className="text-center text-muted-foreground">
                            {item.already_received}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.max_receivable}
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={item.max_receivable}
                              value={item.qty_receiving || ''}
                              onChange={(e) =>
                                updateLineItem(index, 'qty_receiving', Number(e.target.value))
                              }
                              className="w-20 text-center mx-auto"
                              disabled={item.max_receivable === 0}
                            />
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={item.qty_receiving}
                              value={item.qty_accepted || ''}
                              onChange={(e) =>
                                updateLineItem(index, 'qty_accepted', Number(e.target.value))
                              }
                              className="w-20 text-center mx-auto"
                              disabled={item.qty_receiving === 0}
                            />
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={item.qty_receiving}
                              value={item.qty_rejected || ''}
                              onChange={(e) =>
                                updateLineItem(index, 'qty_rejected', Number(e.target.value))
                              }
                              className="w-20 text-center mx-auto"
                              disabled={item.qty_receiving === 0}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              placeholder="Reason..."
                              value={item.rejection_reason}
                              onChange={(e) =>
                                updateLineItem(index, 'rejection_reason', e.target.value)
                              }
                              disabled={item.qty_rejected === 0}
                              className="min-w-[160px]"
                            />
                            {errors[`rejection_${index}`] && (
                              <p className="mt-1 text-xs text-red-600">
                                {errors[`rejection_${index}`]}
                              </p>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Summary row */}
                <div className="mt-4 flex items-center gap-6 rounded-md bg-muted/50 px-4 py-3 text-sm">
                  <span className="font-medium">Totals:</span>
                  <span>Receiving: <strong>{totalReceiving}</strong></span>
                  <span>Accepted: <strong className="text-green-700">{totalAccepted}</strong></span>
                  <span>Rejected: <strong className="text-red-700">{totalRejected}</strong></span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Serial Number Capture for Equipment Items */}
      {lineItems.some(
        (item) => item.product_type === 'equipment' && item.qty_receiving > 0
      ) && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Hash className="h-5 w-5" />
              Serial Number Capture
            </CardTitle>
            <CardDescription>
              Enter serial numbers for each equipment item being received. Each unit requires a unique serial number.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {errors.serial_global && (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {errors.serial_global}
              </div>
            )}

            {lineItems.map((item, itemIndex) => {
              if (item.product_type !== 'equipment' || item.qty_receiving === 0) {
                return null
              }

              return (
                <div key={item.po_item_id} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Package className="h-4 w-4 text-blue-600" />
                    <h4 className="font-medium">{item.product_name}</h4>
                    <Badge variant="outline" className="text-xs">
                      {item.qty_receiving} unit{item.qty_receiving > 1 ? 's' : ''}
                    </Badge>
                  </div>

                  {errors[`serial_dup_${itemIndex}`] && (
                    <p className="text-sm text-red-600">
                      {errors[`serial_dup_${itemIndex}`]}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {item.serials.map((serial, serialIndex) => (
                      <div key={serialIndex} className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Serial #{serialIndex + 1}
                        </Label>
                        <Input
                          placeholder={`Enter serial number ${serialIndex + 1}`}
                          value={serial}
                          onChange={(e) =>
                            updateSerial(itemIndex, serialIndex, e.target.value)
                          }
                          className={
                            errors[`serial_${itemIndex}_${serialIndex}`]
                              ? 'border-red-500 focus-visible:ring-red-500'
                              : ''
                          }
                        />
                        {errors[`serial_${itemIndex}_${serialIndex}`] && (
                          <p className="text-xs text-red-600">
                            {errors[`serial_${itemIndex}_${serialIndex}`]}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {itemIndex <
                    lineItems.filter(
                      (i) => i.product_type === 'equipment' && i.qty_receiving > 0
                    ).length -
                      1 && <Separator className="mt-4" />}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Save Button */}
      {selectedPoId && (
        <div className="flex items-center justify-end gap-3 pb-8">
          <Button variant="outline" asChild>
            <Link href="/purchase/grn">Cancel</Link>
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving GRN...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save GRN
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
