'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  CreditCard,
  Plus,
  Clock,
  AlertTriangle,
  AlertCircle,
  IndianRupee,
  Banknote,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn, formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'
import type { PaymentOut, Principal, PurchaseInvoice, PInvStatus } from '@/types/database'

type UnpaidInvoice = {
  id: string
  invoice_number: string
  principal_id: string
  net_payable: number
  paid_amount: number
  balance_amount: number
  due_date: string | null
  status: PInvStatus
  invoice_date: string
  principal?: Pick<Principal, 'id' | 'name' | 'short_code'>
}

interface PaymentsClientProps {
  payments: PaymentOut[]
  principals: Pick<Principal, 'id' | 'name' | 'short_code'>[]
  unpaidInvoices: UnpaidInvoice[]
}

type PaymentModeOption = {
  value: string
  label: string
}

const PAYMENT_MODES: PaymentModeOption[] = [
  { value: 'neft', label: 'NEFT' },
  { value: 'rtgs', label: 'RTGS' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'upi', label: 'UPI' },
  { value: 'cash', label: 'Cash' },
  { value: 'lc', label: 'Letter of Credit' },
  { value: 'advance', label: 'Advance' },
]

type AgingBucket = {
  label: string
  key: string
  min: number
  max: number
  color: string
  icon: LucideIcon
}

const AGING_BUCKETS: AgingBucket[] = [
  { label: 'Current', key: 'current', min: -Infinity, max: 0, color: 'text-green-600', icon: IndianRupee },
  { label: '1-30 Days', key: '1-30', min: 1, max: 30, color: 'text-blue-600', icon: Clock },
  { label: '31-60 Days', key: '31-60', min: 31, max: 60, color: 'text-yellow-600', icon: Clock },
  { label: '61-90 Days', key: '61-90', min: 61, max: 90, color: 'text-orange-600', icon: AlertTriangle },
  { label: '90+ Days', key: '90+', min: 91, max: Infinity, color: 'text-red-600', icon: AlertCircle },
]

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function getDaysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(dueDate)
  due.setHours(0, 0, 0, 0)
  return Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24))
}

export function PaymentsClient({
  payments,
  principals,
  unpaidInvoices,
}: PaymentsClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const [formPrincipalId, setFormPrincipalId] = useState('')
  const [formInvoiceId, setFormInvoiceId] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [formPaymentMode, setFormPaymentMode] = useState('')
  const [formPaymentDate, setFormPaymentDate] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [formReferenceNumber, setFormReferenceNumber] = useState('')
  const [formBankName, setFormBankName] = useState('')
  const [formTdsDeducted, setFormTdsDeducted] = useState('0')
  const [formNotes, setFormNotes] = useState('')

  const filteredPayments = payments.filter((p) => {
    const term = search.toLowerCase()
    return (
      p.payment_number.toLowerCase().includes(term) ||
      p.principal?.name?.toLowerCase().includes(term) ||
      p.invoice?.invoice_number?.toLowerCase().includes(term) ||
      p.reference_number?.toLowerCase().includes(term)
    )
  })

  const invoicesForPrincipal = useMemo(() => {
    if (!formPrincipalId) return []
    return unpaidInvoices.filter((inv) => inv.principal_id === formPrincipalId)
  }, [formPrincipalId, unpaidInvoices])

  const selectedInvoice = useMemo(() => {
    return unpaidInvoices.find((inv) => inv.id === formInvoiceId)
  }, [formInvoiceId, unpaidInvoices])

  // AP Aging data
  const agingData = useMemo(() => {
    const buckets: Record<string, typeof unpaidInvoices> = {}
    AGING_BUCKETS.forEach((b) => {
      buckets[b.key] = []
    })

    unpaidInvoices.forEach((inv) => {
      const days = getDaysOverdue(inv.due_date)
      for (const bucket of AGING_BUCKETS) {
        if (days >= bucket.min && days <= bucket.max) {
          buckets[bucket.key].push(inv)
          break
        }
      }
    })

    return buckets
  }, [unpaidInvoices])

  const agingTotals = useMemo(() => {
    const totals: Record<string, number> = {}
    for (const [key, invoices] of Object.entries(agingData)) {
      totals[key] = invoices.reduce((sum, inv) => sum + (inv.balance_amount || 0), 0)
    }
    return totals
  }, [agingData])

  function resetForm() {
    setFormPrincipalId('')
    setFormInvoiceId('')
    setFormAmount('')
    setFormPaymentMode('')
    setFormPaymentDate(new Date().toISOString().split('T')[0])
    setFormReferenceNumber('')
    setFormBankName('')
    setFormTdsDeducted('0')
    setFormNotes('')
  }

  async function handleSavePayment() {
    if (!formPrincipalId || !formAmount || !formPaymentMode || !formPaymentDate) return

    setSaving(true)
    try {
      // 1. Generate payment number
      const { data: paymentNumber, error: rpcError } = await supabase.rpc(
        'next_doc_number',
        { doc_type: 'payment_out' }
      )
      if (rpcError) throw rpcError

      const amount = parseFloat(formAmount)
      const tdsDeducted = parseFloat(formTdsDeducted) || 0

      // 2. Insert payment
      const { error: insertError } = await supabase
        .from('payments_out')
        .insert({
          payment_number: paymentNumber,
          payment_date: formPaymentDate,
          principal_id: formPrincipalId,
          invoice_id: formInvoiceId || null,
          amount,
          payment_mode: formPaymentMode,
          reference_number: formReferenceNumber || null,
          bank_name: formBankName || null,
          tds_deducted: tdsDeducted,
          notes: formNotes || null,
        })
      if (insertError) throw insertError

      // 3. Update invoice if one was selected
      if (formInvoiceId && selectedInvoice) {
        const newPaidAmount = (selectedInvoice.paid_amount || 0) + amount
        const newBalance = selectedInvoice.net_payable - newPaidAmount
        const newStatus = newBalance <= 0 ? 'paid' : 'partially_paid'

        const { error: updateError } = await supabase
          .from('purchase_invoices')
          .update({
            paid_amount: newPaidAmount,
            balance_amount: Math.max(0, newBalance),
            status: newStatus,
          })
          .eq('id', formInvoiceId)
        if (updateError) throw updateError
      }

      setDialogOpen(false)
      resetForm()
      router.refresh()
    } catch (err) {
      console.error('Failed to save payment:', err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader title="Payment Tracker" description="Track and record outgoing payments to principals">
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Record Payment
        </Button>
      </PageHeader>

      <Tabs defaultValue="payments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="aging">AP Aging</TabsTrigger>
        </TabsList>

        {/* ── Payments Tab ── */}
        <TabsContent value="payments">
          {payments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No payments recorded"
              description="Record your first payment against a purchase invoice."
              action={
                <Button onClick={() => setDialogOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Record Payment
                </Button>
              }
            />
          ) : (
            <DataTableShell
              searchPlaceholder="Search by payment number, principal, invoice, or reference..."
              searchValue={search}
              onSearchChange={setSearch}
            >
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Payment Number</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Principal</TableHead>
                      <TableHead>Invoice Number</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="text-right">TDS Deducted</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                          No results found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPayments.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell className="font-medium">
                            {payment.payment_number}
                          </TableCell>
                          <TableCell>{formatDate(payment.payment_date)}</TableCell>
                          <TableCell>{payment.principal?.name || '-'}</TableCell>
                          <TableCell>
                            {payment.invoice?.invoice_number || '-'}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatCurrency(payment.amount)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {payment.payment_mode.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell>{payment.reference_number || '-'}</TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(payment.tds_deducted)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </DataTableShell>
          )}
        </TabsContent>

        {/* ── AP Aging Tab ── */}
        <TabsContent value="aging" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {AGING_BUCKETS.map((bucket) => (
              <StatCard
                key={bucket.key}
                title={bucket.label}
                value={formatCurrency(agingTotals[bucket.key] || 0)}
                subtitle={`${agingData[bucket.key]?.length || 0} invoices`}
                icon={bucket.icon}
              />
            ))}
          </div>

          {AGING_BUCKETS.map((bucket) => {
            const invoices = agingData[bucket.key]
            if (!invoices || invoices.length === 0) return null

            return (
              <Card key={bucket.key}>
                <CardHeader>
                  <CardTitle className={cn('text-base', bucket.color)}>
                    {bucket.label} &mdash; {formatCurrency(agingTotals[bucket.key])}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Invoice Number</TableHead>
                          <TableHead>Principal</TableHead>
                          <TableHead>Invoice Date</TableHead>
                          <TableHead>Due Date</TableHead>
                          <TableHead className="text-right">Net Payable</TableHead>
                          <TableHead className="text-right">Paid</TableHead>
                          <TableHead className="text-right">Balance</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Days Overdue</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoices.map((inv) => {
                          const days = getDaysOverdue(inv.due_date)
                          return (
                            <TableRow key={inv.id}>
                              <TableCell className="font-medium">
                                {inv.invoice_number}
                              </TableCell>
                              <TableCell>{inv.principal?.name || '-'}</TableCell>
                              <TableCell>{formatDate(inv.invoice_date)}</TableCell>
                              <TableCell>{formatDate(inv.due_date)}</TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(inv.net_payable)}
                              </TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(inv.paid_amount)}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                {formatCurrency(inv.balance_amount)}
                              </TableCell>
                              <TableCell>
                                <Badge className={getStatusColor(inv.status)}>
                                  {formatStatus(inv.status)}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                {days > 0 ? (
                                  <span className="text-red-600 font-medium">{days}d</span>
                                ) : (
                                  <span className="text-green-600">Not due</span>
                                )}
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )
          })}

          {unpaidInvoices.length === 0 && (
            <EmptyState
              icon={Banknote}
              title="No outstanding invoices"
              description="All purchase invoices have been fully paid."
            />
          )}
        </TabsContent>
      </Tabs>

      {/* ── Record Payment Dialog ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>
              Record a payment to a principal against a purchase invoice.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Principal */}
              <div className="space-y-2">
                <Label htmlFor="principal">Principal *</Label>
                <Select
                  value={formPrincipalId}
                  onValueChange={(val) => {
                    setFormPrincipalId(val)
                    setFormInvoiceId('')
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select principal" />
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

              {/* Invoice */}
              <div className="space-y-2">
                <Label htmlFor="invoice">Invoice</Label>
                <Select
                  value={formInvoiceId}
                  onValueChange={setFormInvoiceId}
                  disabled={!formPrincipalId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={formPrincipalId ? 'Select invoice' : 'Select principal first'} />
                  </SelectTrigger>
                  <SelectContent>
                    {invoicesForPrincipal.map((inv) => (
                      <SelectItem key={inv.id} value={inv.id}>
                        {inv.invoice_number} (Bal: {formatCurrency(inv.balance_amount)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {selectedInvoice && (
              <div className="rounded-md bg-blue-50 p-3 text-sm text-blue-800">
                <p>
                  <strong>Net Payable:</strong> {formatCurrency(selectedInvoice.net_payable)}
                  {' | '}
                  <strong>Paid:</strong> {formatCurrency(selectedInvoice.paid_amount)}
                  {' | '}
                  <strong>Balance:</strong> {formatCurrency(selectedInvoice.balance_amount)}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              {/* Amount */}
              <div className="space-y-2">
                <Label htmlFor="amount">Amount *</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                />
              </div>

              {/* Payment Mode */}
              <div className="space-y-2">
                <Label htmlFor="mode">Payment Mode *</Label>
                <Select value={formPaymentMode} onValueChange={setFormPaymentMode}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select mode" />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_MODES.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Payment Date */}
              <div className="space-y-2">
                <Label htmlFor="paymentDate">Payment Date *</Label>
                <Input
                  id="paymentDate"
                  type="date"
                  value={formPaymentDate}
                  onChange={(e) => setFormPaymentDate(e.target.value)}
                />
              </div>

              {/* Reference Number */}
              <div className="space-y-2">
                <Label htmlFor="reference">Reference Number</Label>
                <Input
                  id="reference"
                  placeholder="e.g., UTR / Cheque No."
                  value={formReferenceNumber}
                  onChange={(e) => setFormReferenceNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Bank Name */}
              <div className="space-y-2">
                <Label htmlFor="bank">Bank Name</Label>
                <Input
                  id="bank"
                  placeholder="Bank name"
                  value={formBankName}
                  onChange={(e) => setFormBankName(e.target.value)}
                />
              </div>

              {/* TDS Deducted */}
              <div className="space-y-2">
                <Label htmlFor="tds">TDS Deducted</Label>
                <Input
                  id="tds"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formTdsDeducted}
                  onChange={(e) => setFormTdsDeducted(e.target.value)}
                />
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Optional notes..."
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDialogOpen(false)
                resetForm()
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSavePayment}
              disabled={saving || !formPrincipalId || !formAmount || !formPaymentMode || !formPaymentDate}
            >
              {saving ? 'Saving...' : 'Save Payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
