'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import {
  Barcode,
  Warehouse,
  Monitor,
  ShoppingCart,
  Package,
  Eye,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { PageHeader } from '@/components/layout/page-header'
import { DataTableShell } from '@/components/layout/data-table-shell'
import { EmptyState } from '@/components/layout/empty-state'
import { StatCard } from '@/components/layout/stat-card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import type { InventorySerial, Principal, SerialStatus } from '@/types/database'

interface SerialsClientProps {
  serials: InventorySerial[]
  principals: Pick<Principal, 'id' | 'name' | 'short_code'>[]
  statusCounts: {
    in_warehouse: number
    demo_deployed: number
    sold: number
    installed: number
    total: number
  }
}

const STATUS_OPTIONS: { value: SerialStatus; label: string }[] = [
  { value: 'in_warehouse', label: 'In Warehouse' },
  { value: 'demo_deployed', label: 'Demo Deployed' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
  { value: 'installed', label: 'Installed' },
  { value: 'in_service', label: 'In Service' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'scrapped', label: 'Scrapped' },
  { value: 'returned_to_principal', label: 'Returned to Principal' },
]

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function SerialsClient({
  serials,
  principals,
  statusCounts,
}: SerialsClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterPrincipal, setFilterPrincipal] = useState<string>('all')

  // Update Status dialog state
  const [statusDialogOpen, setStatusDialogOpen] = useState(false)
  const [selectedSerial, setSelectedSerial] = useState<InventorySerial | null>(null)
  const [newStatus, setNewStatus] = useState('')
  const [newLocation, setNewLocation] = useState('')
  const [statusNotes, setStatusNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const filteredSerials = useMemo(() => {
    return serials.filter((s) => {
      const term = search.toLowerCase()
      const matchesSearch =
        !term ||
        s.serial_number.toLowerCase().includes(term) ||
        s.product?.name?.toLowerCase().includes(term) ||
        s.batch_number?.toLowerCase().includes(term)
      const matchesStatus =
        filterStatus === 'all' || s.status === filterStatus
      const matchesPrincipal =
        filterPrincipal === 'all' || s.principal_id === filterPrincipal
      return matchesSearch && matchesStatus && matchesPrincipal
    })
  }, [serials, search, filterStatus, filterPrincipal])

  function openStatusDialog(serial: InventorySerial) {
    setSelectedSerial(serial)
    setNewStatus(serial.status)
    setNewLocation(serial.location || '')
    setStatusNotes('')
    setStatusDialogOpen(true)
  }

  function resetStatusForm() {
    setSelectedSerial(null)
    setNewStatus('')
    setNewLocation('')
    setStatusNotes('')
  }

  async function handleUpdateStatus() {
    if (!selectedSerial || !newStatus) return

    setSaving(true)
    try {
      const oldStatus = selectedSerial.status
      const oldLocation = selectedSerial.location

      // Update the serial record
      const { error: updateError } = await supabase
        .from('inventory_serials')
        .update({
          status: newStatus,
          location: newLocation || selectedSerial.location,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedSerial.id)
      if (updateError) throw updateError

      // Create a stock movement record
      const { error: movementError } = await supabase
        .from('stock_movements')
        .insert({
          movement_type: 'adjustment',
          movement_date: new Date().toISOString().split('T')[0],
          product_id: selectedSerial.product_id,
          serial_id: selectedSerial.id,
          qty: 1,
          from_location: oldLocation || null,
          to_location: newLocation || oldLocation || null,
          notes: statusNotes
            ? `Status: ${formatStatus(oldStatus)} -> ${formatStatus(newStatus)}. ${statusNotes}`
            : `Status: ${formatStatus(oldStatus)} -> ${formatStatus(newStatus)}`,
        })
      if (movementError) throw movementError

      setStatusDialogOpen(false)
      resetStatusForm()
      toast.success('Status updated successfully')
      router.refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred'
      toast.error('Failed to update status', { description: message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Serialized Inventory"
        description="Track individual serialized equipment and assets"
      />

      {/* Summary stat cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="In Warehouse"
          value={statusCounts.in_warehouse}
          icon={Warehouse}
        />
        <StatCard
          title="Demo Deployed"
          value={statusCounts.demo_deployed}
          icon={Monitor}
        />
        <StatCard
          title="Sold"
          value={statusCounts.sold}
          icon={ShoppingCart}
        />
        <StatCard
          title="Installed"
          value={statusCounts.installed}
          icon={CheckCircle2}
        />
        <StatCard
          title="Total Serials"
          value={statusCounts.total}
          icon={Package}
        />
      </div>

      {serials.length === 0 ? (
        <EmptyState
          icon={Barcode}
          title="No serialized items"
          description="Serialized inventory will appear here once items are received through GRN."
        />
      ) : (
        <DataTableShell
          searchPlaceholder="Search by serial number, product name, or batch..."
          searchValue={search}
          onSearchChange={setSearch}
          filterContent={
            <>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
            </>
          }
        >
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Serial Number</TableHead>
                  <TableHead>Product Name</TableHead>
                  <TableHead>Principal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Purchase Date</TableHead>
                  <TableHead className="text-right">Purchase Price</TableHead>
                  <TableHead>Warranty End</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSerials.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No results found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredSerials.map((serial) => (
                    <TableRow key={serial.id}>
                      <TableCell className="font-medium">
                        {serial.serial_number}
                      </TableCell>
                      <TableCell>{serial.product?.name || '-'}</TableCell>
                      <TableCell>{serial.principal?.name || '-'}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(serial.status)}>
                          {formatStatus(serial.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>{serial.location || '-'}</TableCell>
                      <TableCell>{formatDate(serial.purchase_date)}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(serial.purchase_price)}
                      </TableCell>
                      <TableCell>{formatDate(serial.warranty_end)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/inventory/serials/${serial.id}`}>
                              <Eye className="mr-1 h-4 w-4" />
                              View
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openStatusDialog(serial)}
                          >
                            <RefreshCw className="mr-1 h-4 w-4" />
                            Status
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </DataTableShell>
      )}

      {/* Update Status Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update Status</DialogTitle>
            <DialogDescription>
              Change status for serial{' '}
              <span className="font-semibold">
                {selectedSerial?.serial_number}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {selectedSerial && (
              <div className="rounded-md bg-gray-50 p-3 text-sm">
                <p>
                  <strong>Product:</strong>{' '}
                  {selectedSerial.product?.name || '-'}
                </p>
                <p>
                  <strong>Current Status:</strong>{' '}
                  {formatStatus(selectedSerial.status)}
                </p>
                <p>
                  <strong>Current Location:</strong>{' '}
                  {selectedSerial.location || '-'}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="newStatus">New Status *</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select new status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newLocation">New Location</Label>
              <Input
                id="newLocation"
                placeholder="e.g., Main Warehouse, Customer Site"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="statusNotes">Notes</Label>
              <Textarea
                id="statusNotes"
                placeholder="Reason for status change..."
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setStatusDialogOpen(false)
                resetStatusForm()
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateStatus}
              disabled={saving || !newStatus}
            >
              {saving ? 'Updating...' : 'Update Status'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
