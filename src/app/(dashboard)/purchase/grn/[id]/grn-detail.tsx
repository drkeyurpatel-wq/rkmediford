'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ClipboardCheck,
  Loader2,
  Package,
  Hash,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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
import { Separator } from '@/components/ui/separator'
import { formatDate, getStatusColor } from '@/lib/utils'
import type { GoodsReceiptNote, GRNStatus } from '@/types/database'

interface GRNDetailProps {
  grn: GoodsReceiptNote & {
    received_by_member?: { id: string; full_name: string } | null
  }
}

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

type StatusAction = {
  label: string
  status: GRNStatus
  icon: React.ElementType
  variant: 'default' | 'destructive' | 'outline' | 'secondary'
  description: string
}

function getAvailableActions(currentStatus: GRNStatus): StatusAction[] {
  const actions: Record<GRNStatus, StatusAction[]> = {
    draft: [
      {
        label: 'Mark Inspected',
        status: 'inspected',
        icon: ClipboardCheck,
        variant: 'default',
        description: 'Mark this GRN as inspected after quality check.',
      },
    ],
    inspected: [
      {
        label: 'Accept All',
        status: 'accepted',
        icon: CheckCircle,
        variant: 'default',
        description: 'Accept all items in this GRN.',
      },
      {
        label: 'Reject All',
        status: 'rejected',
        icon: XCircle,
        variant: 'destructive',
        description: 'Reject all items in this GRN.',
      },
      {
        label: 'Partial Accept',
        status: 'partial_accept',
        icon: AlertTriangle,
        variant: 'secondary',
        description: 'Some items accepted, some rejected.',
      },
    ],
    accepted: [],
    rejected: [],
    partial_accept: [],
  }

  return actions[currentStatus] || []
}

export function GRNDetail({ grn }: GRNDetailProps) {
  const router = useRouter()
  const supabase = createClient()

  const [updating, setUpdating] = useState(false)
  const [statusDialogOpen, setStatusDialogOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<StatusAction | null>(null)
  const [inspectionNotes, setInspectionNotes] = useState(grn.inspection_notes || '')

  const actions = getAvailableActions(grn.status)

  async function handleStatusChange() {
    if (!pendingAction) return

    setUpdating(true)
    try {
      const { error } = await supabase
        .from('goods_receipt_notes')
        .update({
          status: pendingAction.status,
          inspection_notes: inspectionNotes || null,
        })
        .eq('id', grn.id)

      if (error) throw error

      setStatusDialogOpen(false)
      setPendingAction(null)
      router.refresh()
    } catch (error) {
      console.error('Failed to update status:', error)
    } finally {
      setUpdating(false)
    }
  }

  function openStatusDialog(action: StatusAction) {
    setPendingAction(action)
    setStatusDialogOpen(true)
  }

  const equipmentItems = (grn.items || []).filter(
    (item) => item.product?.product_type === 'equipment'
  )

  return (
    <div>
      <PageHeader
        title={`GRN: ${grn.grn_number}`}
        description={`Goods Receipt Note for PO ${grn.purchase_order?.po_number || '-'}`}
      >
        <div className="flex items-center gap-2">
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <Button
                key={action.status}
                variant={action.variant}
                size="sm"
                onClick={() => openStatusDialog(action)}
              >
                <Icon className="mr-1 h-4 w-4" />
                {action.label}
              </Button>
            )
          })}
          <Button variant="outline" size="sm" asChild>
            <Link href="/purchase/grn">
              <ArrowLeft className="mr-1 h-4 w-4" />
              Back
            </Link>
          </Button>
        </div>
      </PageHeader>

      {/* GRN Header Info */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">GRN Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">GRN Number</p>
                <p className="font-medium">{grn.grn_number}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">GRN Date</p>
                <p className="font-medium">{formatDate(grn.grn_date)}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge className={getStatusColor(grn.status)}>
                  {formatStatus(grn.status)}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Purchase Order</p>
                <Link
                  href={`/purchase/orders/${grn.po_id}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {grn.purchase_order?.po_number || '-'}
                </Link>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Principal</p>
                <p className="font-medium">{grn.principal?.name || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Received By</p>
                <p className="font-medium">
                  {grn.received_by_member?.full_name || '-'}
                </p>
              </div>
            </div>

            {grn.notes && (
              <div className="mt-4 rounded-md bg-muted/50 p-3">
                <p className="text-sm text-muted-foreground">Notes</p>
                <p className="mt-1 text-sm">{grn.notes}</p>
              </div>
            )}

            {grn.inspection_notes && (
              <div className="mt-3 rounded-md bg-blue-50 p-3">
                <p className="text-sm font-medium text-blue-800">Inspection Notes</p>
                <p className="mt-1 text-sm text-blue-700">{grn.inspection_notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Items</span>
              <span className="font-medium">{grn.items?.length || 0}</span>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Received</span>
              <span className="font-medium">
                {grn.items?.reduce((sum, item) => sum + item.qty_received, 0) || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-green-700">Total Accepted</span>
              <span className="font-medium text-green-700">
                {grn.items?.reduce((sum, item) => sum + item.qty_accepted, 0) || 0}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-red-700">Total Rejected</span>
              <span className="font-medium text-red-700">
                {grn.items?.reduce((sum, item) => sum + item.qty_rejected, 0) || 0}
              </span>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Equipment Serials</span>
              <span className="font-medium">
                {equipmentItems.reduce(
                  (sum, item) => sum + (item.serials?.length || 0),
                  0
                )}
              </span>
            </div>
            <Separator />
            <div>
              <p className="text-sm text-muted-foreground">PO Status</p>
              {grn.purchase_order?.status && (
                <Badge className={`mt-1 ${getStatusColor(grn.purchase_order.status)}`}>
                  {formatStatus(grn.purchase_order.status)}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Items Table */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Received Items</CardTitle>
          <CardDescription>
            Items received against PO {grn.purchase_order?.po_number}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-center">Type</TableHead>
                  <TableHead className="text-center">Qty Received</TableHead>
                  <TableHead className="text-center">Qty Accepted</TableHead>
                  <TableHead className="text-center">Qty Rejected</TableHead>
                  <TableHead>Rejection Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!grn.items || grn.items.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No items found.
                    </TableCell>
                  </TableRow>
                ) : (
                  grn.items.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">
                          {item.product?.name || 'Unknown'}
                        </div>
                        {item.product?.product_code && (
                          <div className="text-xs text-muted-foreground">
                            {item.product.product_code}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={
                            item.product?.product_type === 'equipment'
                              ? 'border-blue-300 text-blue-700'
                              : 'border-gray-300 text-gray-600'
                          }
                        >
                          {item.product?.product_type === 'equipment' && (
                            <Package className="mr-1 h-3 w-3" />
                          )}
                          {item.product?.product_type?.replace('_', ' ') || '-'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-medium">
                        {item.qty_received}
                      </TableCell>
                      <TableCell className="text-center font-medium text-green-700">
                        {item.qty_accepted}
                      </TableCell>
                      <TableCell className="text-center font-medium text-red-700">
                        {item.qty_rejected}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {item.rejection_reason || '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Serial Numbers for Equipment Items */}
      {equipmentItems.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Hash className="h-5 w-5" />
              Captured Serial Numbers
            </CardTitle>
            <CardDescription>
              Serial numbers recorded for equipment items
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {equipmentItems.map((item, itemIndex) => (
              <div key={item.id}>
                <div className="mb-3 flex items-center gap-3">
                  <Package className="h-4 w-4 text-blue-600" />
                  <h4 className="font-medium">{item.product?.name}</h4>
                  <Badge variant="outline" className="text-xs">
                    {item.serials?.length || 0} serial
                    {(item.serials?.length || 0) !== 1 ? 's' : ''}
                  </Badge>
                </div>

                {item.serials && item.serials.length > 0 ? (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-12">#</TableHead>
                          <TableHead>Serial Number</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {item.serials.map((grnSerial: any, serialIndex: number) => (
                          <TableRow key={grnSerial.id}>
                            <TableCell className="text-muted-foreground">
                              {serialIndex + 1}
                            </TableCell>
                            <TableCell className="font-mono font-medium">
                              {grnSerial.serial?.serial_number || '-'}
                            </TableCell>
                            <TableCell>
                              {grnSerial.serial?.status && (
                                <Badge
                                  className={getStatusColor(grnSerial.serial.status)}
                                >
                                  {formatStatus(grnSerial.serial.status)}
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No serial numbers captured.
                  </p>
                )}

                {itemIndex < equipmentItems.length - 1 && (
                  <Separator className="mt-4" />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Status Change Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.label || 'Update Status'}
            </DialogTitle>
            <DialogDescription>
              {pendingAction?.description}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">Current Status:</span>
              <Badge className={getStatusColor(grn.status)}>
                {formatStatus(grn.status)}
              </Badge>
              <span className="text-muted-foreground">→</span>
              {pendingAction && (
                <Badge className={getStatusColor(pendingAction.status)}>
                  {formatStatus(pendingAction.status)}
                </Badge>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="inspection_notes">Inspection Notes</Label>
              <Textarea
                id="inspection_notes"
                placeholder="Enter inspection observations or notes..."
                value={inspectionNotes}
                onChange={(e) => setInspectionNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setStatusDialogOpen(false)
                setPendingAction(null)
              }}
              disabled={updating}
            >
              Cancel
            </Button>
            <Button
              variant={pendingAction?.variant || 'default'}
              onClick={handleStatusChange}
              disabled={updating}
            >
              {updating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                pendingAction?.label || 'Confirm'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
