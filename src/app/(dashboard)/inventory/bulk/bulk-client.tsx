'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  Boxes,
  AlertTriangle,
  Plus,
  Minus,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { PageHeader } from '@/components/layout/page-header'
import { DataTableShell } from '@/components/layout/data-table-shell'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn, formatCurrency } from '@/lib/utils'
import type { InventoryBulk, Principal } from '@/types/database'

interface BulkClientProps {
  bulkItems: InventoryBulk[]
  principals: Pick<Principal, 'id' | 'name' | 'short_code'>[]
}

export function BulkClient({ bulkItems, principals }: BulkClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const [search, setSearch] = useState('')
  const [filterPrincipal, setFilterPrincipal] = useState<string>('all')

  // Adjust Stock dialog state
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState<InventoryBulk | null>(null)
  const [adjustmentType, setAdjustmentType] = useState<'add' | 'subtract'>('add')
  const [adjustmentQty, setAdjustmentQty] = useState('')
  const [adjustmentNotes, setAdjustmentNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const filteredItems = useMemo(() => {
    return bulkItems.filter((item) => {
      const term = search.toLowerCase()
      const matchesSearch =
        !term ||
        item.product?.name?.toLowerCase().includes(term) ||
        item.product?.product_code?.toLowerCase().includes(term)
      const matchesPrincipal =
        filterPrincipal === 'all' || item.principal_id === filterPrincipal
      return matchesSearch && matchesPrincipal
    })
  }, [bulkItems, search, filterPrincipal])

  function openAdjustDialog(item: InventoryBulk) {
    setSelectedItem(item)
    setAdjustmentType('add')
    setAdjustmentQty('')
    setAdjustmentNotes('')
    setAdjustDialogOpen(true)
  }

  function resetAdjustForm() {
    setSelectedItem(null)
    setAdjustmentType('add')
    setAdjustmentQty('')
    setAdjustmentNotes('')
  }

  async function handleAdjustStock() {
    if (!selectedItem || !adjustmentQty) return

    const qty = parseInt(adjustmentQty, 10)
    if (isNaN(qty) || qty <= 0) return

    const actualQty = adjustmentType === 'subtract' ? -qty : qty

    // Prevent subtracting more than available
    if (adjustmentType === 'subtract' && qty > selectedItem.qty_available) {
      return
    }

    setSaving(true)
    try {
      const newOnHand = selectedItem.qty_on_hand + actualQty
      const newAvailable = selectedItem.qty_available + actualQty

      // Update the bulk inventory record
      const { error: updateError } = await supabase
        .from('inventory_bulk')
        .update({
          qty_on_hand: newOnHand,
          qty_available: newAvailable,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedItem.id)
      if (updateError) throw updateError

      // Create a stock movement record
      const { error: movementError } = await supabase
        .from('stock_movements')
        .insert({
          movement_type: 'adjustment',
          movement_date: new Date().toISOString().split('T')[0],
          product_id: selectedItem.product_id,
          qty: Math.abs(actualQty),
          from_location: adjustmentType === 'subtract' ? selectedItem.location : null,
          to_location: adjustmentType === 'add' ? selectedItem.location : null,
          notes: adjustmentNotes
            ? `Stock adjustment (${adjustmentType === 'add' ? '+' : '-'}${qty}). ${adjustmentNotes}`
            : `Stock adjustment (${adjustmentType === 'add' ? '+' : '-'}${qty})`,
        })
      if (movementError) throw movementError

      setAdjustDialogOpen(false)
      resetAdjustForm()
      router.refresh()
    } catch (err) {
      console.error('Failed to adjust stock:', err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Bulk Inventory"
        description="Track consumables, spare parts, and non-serialized stock"
      />

      {bulkItems.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No bulk inventory items"
          description="Bulk inventory will appear here once products are received through GRN."
        />
      ) : (
        <DataTableShell
          searchPlaceholder="Search by product name or code..."
          searchValue={search}
          onSearchChange={setSearch}
          filterContent={
            <Select value={filterPrincipal} onValueChange={setFilterPrincipal}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by principal" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Principals</SelectItem>
                {principals.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        >
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Name</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead className="text-right">On Hand</TableHead>
                  <TableHead className="text-right">Reserved</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Reorder Level</TableHead>
                  <TableHead className="text-right">Last Purchase Price</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No results found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((item) => {
                    const isLowStock =
                      item.qty_available <= item.reorder_level
                    return (
                      <TableRow
                        key={item.id}
                        className={cn(
                          isLowStock && 'bg-red-50 hover:bg-red-100/70'
                        )}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {item.product?.name || '-'}
                            </span>
                            {isLowStock && (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                          {item.product?.product_code && (
                            <p className="text-xs text-muted-foreground">
                              {item.product.product_code}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>{item.principal?.name || '-'}</TableCell>
                        <TableCell className="text-right">
                          {item.qty_on_hand}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.qty_reserved}
                        </TableCell>
                        <TableCell
                          className={cn(
                            'text-right font-medium',
                            isLowStock && 'text-red-600'
                          )}
                        >
                          {item.qty_available}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.reorder_level}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.last_purchase_price)}
                        </TableCell>
                        <TableCell>{item.location || '-'}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openAdjustDialog(item)}
                          >
                            Adjust Stock
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </DataTableShell>
      )}

      {/* Adjust Stock Dialog */}
      <Dialog open={adjustDialogOpen} onOpenChange={setAdjustDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Stock</DialogTitle>
            <DialogDescription>
              Manually adjust stock for{' '}
              <span className="font-semibold">
                {selectedItem?.product?.name}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {selectedItem && (
              <div className="rounded-md bg-gray-50 p-3 text-sm">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-gray-500">On Hand</p>
                    <p className="font-medium">{selectedItem.qty_on_hand}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Reserved</p>
                    <p className="font-medium">{selectedItem.qty_reserved}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Available</p>
                    <p className="font-medium">{selectedItem.qty_available}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Adjustment Type *</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={adjustmentType === 'add' ? 'default' : 'outline'}
                  onClick={() => setAdjustmentType('add')}
                  className="w-full"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add Stock
                </Button>
                <Button
                  type="button"
                  variant={adjustmentType === 'subtract' ? 'destructive' : 'outline'}
                  onClick={() => setAdjustmentType('subtract')}
                  className="w-full"
                >
                  <Minus className="mr-2 h-4 w-4" />
                  Remove Stock
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="adjustQty">Quantity *</Label>
              <Input
                id="adjustQty"
                type="number"
                min="1"
                max={
                  adjustmentType === 'subtract'
                    ? selectedItem?.qty_available
                    : undefined
                }
                placeholder="Enter quantity"
                value={adjustmentQty}
                onChange={(e) => setAdjustmentQty(e.target.value)}
              />
              {adjustmentType === 'subtract' && selectedItem && (
                <p className="text-xs text-muted-foreground">
                  Max: {selectedItem.qty_available} (available stock)
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="adjustNotes">Notes *</Label>
              <Textarea
                id="adjustNotes"
                placeholder="Reason for adjustment..."
                value={adjustmentNotes}
                onChange={(e) => setAdjustmentNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setAdjustDialogOpen(false)
                resetAdjustForm()
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAdjustStock}
              disabled={
                saving ||
                !adjustmentQty ||
                parseInt(adjustmentQty, 10) <= 0 ||
                (adjustmentType === 'subtract' &&
                  selectedItem != null &&
                  parseInt(adjustmentQty, 10) > selectedItem.qty_available)
              }
            >
              {saving ? 'Saving...' : 'Apply Adjustment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
