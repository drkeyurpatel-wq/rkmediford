'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Save, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toast } from 'sonner'

interface Principal {
  id: string
  name: string
  short_code: string
  payment_terms_days: number
}

interface PO {
  id: string
  po_number: string
  total_amount: number
  status: string
}

interface GRN {
  id: string
  grn_number: string
}

interface POItem {
  id: string
  product_id: string
  qty: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
  product: { name: string; product_code: string | null }
}

interface InvoiceItem {
  product_id: string
  product_name: string
  qty: number
  unit_price: number
  gst_rate: number
  gst_amount: number
  total_amount: number
}

export default function NewInvoicePage() {
  const router = useRouter()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)

  // Lookups
  const [principals, setPrincipals] = useState<Principal[]>([])
  const [pos, setPOs] = useState<PO[]>([])
  const [grns, setGRNs] = useState<GRN[]>([])

  // Form state
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0])
  const [principalId, setPrincipalId] = useState('')
  const [poId, setPoId] = useState('')
  const [grnId, setGrnId] = useState('')
  const [notes, setNotes] = useState('')
  const [tdsApplicable, setTdsApplicable] = useState(false)
  const [tdsRate, setTdsRate] = useState(0)
  const [items, setItems] = useState<InvoiceItem[]>([])

  // 3-way match data
  const [poTotal, setPoTotal] = useState(0)
  const [grnQtyTotal, setGrnQtyTotal] = useState(0)
  const [poQtyTotal, setPoQtyTotal] = useState(0)

  // Computed values
  const subtotal = items.reduce((sum, i) => sum + i.unit_price * i.qty, 0)
  const gstAmount = items.reduce((sum, i) => sum + i.gst_amount, 0)
  const totalAmount = subtotal + gstAmount
  const tdsAmount = tdsApplicable ? (totalAmount * tdsRate) / 100 : 0
  const netPayable = totalAmount - tdsAmount

  const selectedPrincipal = principals.find((p) => p.id === principalId)
  const dueDate =
    invoiceDate && selectedPrincipal
      ? new Date(
          new Date(invoiceDate).getTime() +
            selectedPrincipal.payment_terms_days * 86400000
        )
          .toISOString()
          .split('T')[0]
      : ''

  // Match status
  const invoiceTotal = totalAmount
  const matchTolerance = 0.01
  const amountMatched =
    poTotal > 0 && Math.abs(invoiceTotal - poTotal) / poTotal <= matchTolerance
  const qtyMatched = poQtyTotal > 0 && grnQtyTotal >= poQtyTotal

  useEffect(() => {
    async function loadPrincipals() {
      const { data } = await supabase
        .from('principals')
        .select('id, name, short_code, payment_terms_days')
        .eq('is_active', true)
        .order('name')
      setPrincipals(data || [])
    }
    loadPrincipals()
  }, [])

  useEffect(() => {
    if (!principalId) {
      setPOs([])
      setPoId('')
      return
    }
    async function loadPOs() {
      const { data } = await supabase
        .from('purchase_orders')
        .select('id, po_number, total_amount, status')
        .eq('principal_id', principalId)
        .in('status', ['sent', 'acknowledged', 'partially_received', 'fully_received'])
        .order('po_date', { ascending: false })
      setPOs(data || [])
    }
    loadPOs()
  }, [principalId])

  useEffect(() => {
    if (!poId) {
      setGRNs([])
      setGrnId('')
      setItems([])
      setPoTotal(0)
      setPoQtyTotal(0)
      setGrnQtyTotal(0)
      return
    }
    async function loadPOData() {
      // Load PO items
      const { data: poItems } = await supabase
        .from('purchase_order_items')
        .select('id, product_id, qty, unit_price, gst_rate, gst_amount, total_amount, product:products(name, product_code)')
        .eq('po_id', poId) as { data: POItem[] | null }

      if (poItems) {
        setItems(
          poItems.map((item) => ({
            product_id: item.product_id,
            product_name: (item.product as any)?.name || 'Unknown',
            qty: item.qty,
            unit_price: item.unit_price,
            gst_rate: item.gst_rate,
            gst_amount: item.qty * item.unit_price * item.gst_rate / 100,
            total_amount: item.qty * item.unit_price * (1 + item.gst_rate / 100),
          }))
        )
        setPoTotal(poItems.reduce((s, i) => s + i.total_amount, 0))
        setPoQtyTotal(poItems.reduce((s, i) => s + i.qty, 0))
      }

      // Load GRNs for this PO
      const { data: grnData } = await supabase
        .from('goods_receipt_notes')
        .select('id, grn_number')
        .eq('po_id', poId)
        .order('grn_date', { ascending: false })
      setGRNs(grnData || [])

      // Calculate total GRN qty
      const { data: grnItems } = await supabase
        .from('grn_items')
        .select('qty_received, grn_id')
      if (grnItems && grnData) {
        const grnIds = new Set(grnData.map((g) => g.id))
        const totalRecv = grnItems
          .filter((gi) => grnIds.has(gi.grn_id))
          .reduce((s, gi) => s + gi.qty_received, 0)
        setGrnQtyTotal(totalRecv)
      }
    }
    loadPOData()
  }, [poId])

  const updateItem = (index: number, field: string, value: number) => {
    setItems((prev) => {
      const updated = [...prev]
      const item = { ...updated[index], [field]: value }
      item.gst_amount = item.qty * item.unit_price * item.gst_rate / 100
      item.total_amount = item.qty * item.unit_price + item.gst_amount
      updated[index] = item
      return updated
    })
  }

  const handleSave = async () => {
    if (!invoiceNumber.trim()) {
      toast.error('Invoice number is required')
      return
    }
    if (!principalId) {
      toast.error('Please select a principal')
      return
    }
    if (items.length === 0) {
      toast.error('At least one item is required')
      return
    }

    setSaving(true)
    try {
      const { data: invoice, error: invError } = await supabase
        .from('purchase_invoices')
        .insert({
          invoice_number: invoiceNumber,
          invoice_date: invoiceDate,
          principal_id: principalId,
          po_id: poId || null,
          grn_id: grnId || null,
          status: 'pending',
          subtotal,
          gst_amount: gstAmount,
          total_amount: totalAmount,
          tds_applicable: tdsApplicable,
          tds_rate: tdsApplicable ? tdsRate : 0,
          tds_amount: tdsAmount,
          net_payable: netPayable,
          due_date: dueDate || null,
          paid_amount: 0,
          balance_amount: netPayable,
          notes: notes || null,
        })
        .select('id')
        .single()

      if (invError) throw invError

      // Insert items
      const invoiceItems = items.map((item) => ({
        invoice_id: invoice.id,
        product_id: item.product_id,
        qty: item.qty,
        unit_price: item.unit_price,
        gst_rate: item.gst_rate,
        gst_amount: item.gst_amount,
        total_amount: item.total_amount,
      }))

      const { error: itemsError } = await supabase
        .from('purchase_invoice_items')
        .insert(invoiceItems)

      if (itemsError) throw itemsError

      toast.success('Invoice recorded successfully')
      router.push(`/purchase/invoices/${invoice.id}`)
    } catch (error: any) {
      toast.error(error.message || 'Failed to save invoice')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/purchase/invoices">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <PageHeader
          title="Record Purchase Invoice"
          description="Enter invoice received from principal"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Invoice Details */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Invoice Number *</Label>
                  <Input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="Principal's invoice number"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Invoice Date *</Label>
                  <Input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Principal *</Label>
                  <Select value={principalId} onValueChange={setPrincipalId}>
                    <SelectTrigger><SelectValue placeholder="Select principal" /></SelectTrigger>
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
                  <Label>Purchase Order</Label>
                  <Select value={poId} onValueChange={setPoId}>
                    <SelectTrigger><SelectValue placeholder="Link to PO (optional)" /></SelectTrigger>
                    <SelectContent>
                      {pos.map((po) => (
                        <SelectItem key={po.id} value={po.id}>
                          {po.po_number} ({formatCurrency(po.total_amount)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>GRN</Label>
                  <Select value={grnId} onValueChange={setGrnId}>
                    <SelectTrigger><SelectValue placeholder="Link to GRN (optional)" /></SelectTrigger>
                    <SelectContent>
                      {grns.map((g) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.grn_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Due Date</Label>
                  <Input type="date" value={dueDate} readOnly className="bg-gray-50" />
                  {selectedPrincipal && (
                    <p className="text-xs text-gray-500">
                      {selectedPrincipal.payment_terms_days} days from invoice date
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional notes..."
                  rows={2}
                />
              </div>
            </CardContent>
          </Card>

          {/* Items */}
          <Card>
            <CardHeader>
              <CardTitle>Invoice Items</CardTitle>
              <CardDescription>
                {poId ? 'Items loaded from PO. Adjust quantities and prices as per invoice.' : 'Select a PO to auto-fill items, or add manually.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="w-20">Qty</TableHead>
                    <TableHead className="w-28">Unit Price</TableHead>
                    <TableHead className="w-20">GST %</TableHead>
                    <TableHead className="w-28">GST Amount</TableHead>
                    <TableHead className="w-28">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-medium">{item.product_name}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) => updateItem(idx, 'qty', parseInt(e.target.value) || 0)}
                          className="w-20"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) => updateItem(idx, 'unit_price', parseFloat(e.target.value) || 0)}
                          className="w-28"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.gst_rate}
                          onChange={(e) => updateItem(idx, 'gst_rate', parseFloat(e.target.value) || 0)}
                          className="w-20"
                        />
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(item.gst_amount)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(item.total_amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={4} className="text-right font-medium">Subtotal</TableCell>
                    <TableCell className="text-right">{formatCurrency(gstAmount)}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(totalAmount)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right sidebar */}
        <div className="space-y-6">
          {/* TDS */}
          <Card>
            <CardHeader>
              <CardTitle>TDS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="tds"
                  checked={tdsApplicable}
                  onCheckedChange={(c) => setTdsApplicable(!!c)}
                />
                <Label htmlFor="tds">TDS Applicable</Label>
              </div>
              {tdsApplicable && (
                <div className="space-y-2">
                  <Label>TDS Rate (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={tdsRate}
                    onChange={(e) => setTdsRate(parseFloat(e.target.value) || 0)}
                  />
                  <p className="text-sm text-gray-500">
                    TDS Amount: {formatCurrency(tdsAmount)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">GST</span>
                <span>{formatCurrency(gstAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-medium border-t pt-2">
                <span>Total Amount</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
              {tdsApplicable && (
                <div className="flex justify-between text-sm text-red-600">
                  <span>Less: TDS ({tdsRate}%)</span>
                  <span>-{formatCurrency(tdsAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-semibold border-t pt-2">
                <span>Net Payable</span>
                <span>{formatCurrency(netPayable)}</span>
              </div>
              {dueDate && (
                <p className="text-xs text-gray-500">Due: {dueDate}</p>
              )}
            </CardContent>
          </Card>

          {/* 3-Way Match */}
          {poId && (
            <Card>
              <CardHeader>
                <CardTitle>3-Way Match</CardTitle>
                <CardDescription>PO vs GRN vs Invoice</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">PO Amount</span>
                    <span>{formatCurrency(poTotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Invoice Amount</span>
                    <span>{formatCurrency(invoiceTotal)}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {amountMatched ? (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Amount Matched
                      </Badge>
                    ) : (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <AlertTriangle className="h-3 w-3 mr-1" /> Amount Mismatch
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="space-y-2 border-t pt-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">PO Qty</span>
                    <span>{poQtyTotal}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">GRN Qty Received</span>
                    <span>{grnQtyTotal}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {qtyMatched ? (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Qty Matched
                      </Badge>
                    ) : (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <AlertTriangle className="h-3 w-3 mr-1" /> Qty Mismatch
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Save */}
          <Button onClick={handleSave} disabled={saving} className="w-full" size="lg">
            {saving ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
            ) : (
              <><Save className="h-4 w-4 mr-2" /> Save Invoice</>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
