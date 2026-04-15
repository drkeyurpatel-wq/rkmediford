'use client'

import { useState, useMemo, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Plus,
  Search,
  Building2,
  Pencil,
  Eye,
  Users,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import type { Customer, CustomerType } from '@/types/database'
import { PageHeader } from '@/components/layout/page-header'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

// --- Constants ---

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  private_hospital: 'Private Hospital',
  govt_hospital: 'Govt Hospital',
  clinic: 'Clinic',
  lab: 'Lab',
  govt_institution: 'Govt Institution',
  other: 'Other',
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
]

// --- Validation Schema ---

const customerSchema = z.object({
  name: z.string().min(1, 'Customer name is required').max(255),
  customer_type: z.enum([
    'private_hospital', 'govt_hospital', 'clinic', 'lab', 'govt_institution', 'other',
  ] as const),
  address: z.string().max(500).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().min(1, 'State is required'),
  pin_code: z
    .string()
    .regex(/^\d{6}$/, 'PIN code must be 6 digits')
    .nullable()
    .optional()
    .or(z.literal('')),
  gstin: z
    .string()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/, 'Invalid GSTIN format')
    .nullable()
    .optional()
    .or(z.literal('')),
  pan: z
    .string()
    .regex(/^[A-Z]{5}\d{4}[A-Z]{1}$/, 'Invalid PAN format')
    .nullable()
    .optional()
    .or(z.literal('')),
  payment_terms_days: z.number().int().min(0).max(365),
  credit_limit: z.number().min(0).nullable().optional(),
  is_gem_registered: z.boolean(),
  gem_buyer_id: z.string().max(100).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  is_active: z.boolean(),
})

type CustomerFormData = z.infer<typeof customerSchema>

// --- Helpers ---

function getPrimaryContact(customer: Customer) {
  const contacts = customer.customer_contacts || []
  const primary = contacts.find((c) => c.is_primary)
  return primary || contacts[0] || null
}

function formatCustomerType(type: CustomerType): string {
  return CUSTOMER_TYPE_LABELS[type] || type
}

// --- Component ---

interface CustomersClientProps {
  customers: Customer[]
}

export function CustomersClient({ customers: initialCustomers }: CustomersClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const [isPending, startTransition] = useTransition()

  // State
  const [customers, setCustomers] = useState(initialCustomers)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Form
  const form = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: '',
      customer_type: 'private_hospital',
      address: '',
      city: '',
      state: '',
      pin_code: '',
      gstin: '',
      pan: '',
      payment_terms_days: 30,
      credit_limit: null,
      is_gem_registered: false,
      gem_buyer_id: '',
      notes: '',
      is_active: true,
    },
  })

  const isGemRegistered = form.watch('is_gem_registered')

  // Filtered list
  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const query = searchQuery.toLowerCase()
      const matchesSearch =
        !query ||
        customer.name.toLowerCase().includes(query) ||
        (customer.city && customer.city.toLowerCase().includes(query))

      const matchesType = typeFilter === 'all' || customer.customer_type === typeFilter
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && customer.is_active) ||
        (statusFilter === 'inactive' && !customer.is_active)

      return matchesSearch && matchesType && matchesStatus
    })
  }, [customers, searchQuery, typeFilter, statusFilter])

  // Open create dialog
  function handleCreate() {
    setEditingCustomer(null)
    form.reset({
      name: '',
      customer_type: 'private_hospital',
      address: '',
      city: '',
      state: '',
      pin_code: '',
      gstin: '',
      pan: '',
      payment_terms_days: 30,
      credit_limit: null,
      is_gem_registered: false,
      gem_buyer_id: '',
      notes: '',
      is_active: true,
    })
    setDialogOpen(true)
  }

  // Open edit dialog
  function handleEdit(customer: Customer) {
    setEditingCustomer(customer)
    form.reset({
      name: customer.name,
      customer_type: customer.customer_type,
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state,
      pin_code: customer.pin_code || '',
      gstin: customer.gstin || '',
      pan: customer.pan || '',
      payment_terms_days: customer.payment_terms_days,
      credit_limit: customer.credit_limit,
      is_gem_registered: customer.is_gem_registered,
      gem_buyer_id: customer.gem_buyer_id || '',
      notes: customer.notes || '',
      is_active: customer.is_active,
    })
    setDialogOpen(true)
  }

  // Save (create or update)
  async function onSubmit(data: CustomerFormData) {
    setIsSaving(true)
    try {
      // Normalize empty strings to null
      const payload = {
        name: data.name.trim(),
        customer_type: data.customer_type,
        address: data.address?.trim() || null,
        city: data.city?.trim() || null,
        state: data.state,
        pin_code: data.pin_code?.trim() || null,
        gstin: data.gstin?.trim() || null,
        pan: data.pan?.trim() || null,
        payment_terms_days: data.payment_terms_days,
        credit_limit: data.credit_limit ?? null,
        is_gem_registered: data.is_gem_registered,
        gem_buyer_id: data.is_gem_registered ? (data.gem_buyer_id?.trim() || null) : null,
        notes: data.notes?.trim() || null,
        is_active: data.is_active,
      }

      if (editingCustomer) {
        const { data: updated, error } = await supabase
          .from('customers')
          .update(payload)
          .eq('id', editingCustomer.id)
          .select('*, customer_contacts(*)')
          .single()

        if (error) throw error

        setCustomers((prev) =>
          prev.map((c) => (c.id === editingCustomer.id ? updated : c))
        )
        toast.success('Customer updated successfully')
      } else {
        const { data: created, error } = await supabase
          .from('customers')
          .insert(payload)
          .select('*, customer_contacts(*)')
          .single()

        if (error) throw error

        setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
        toast.success('Customer created successfully')
      }

      setDialogOpen(false)
      startTransition(() => router.refresh())
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'An unexpected error occurred'
      toast.error(editingCustomer ? 'Failed to update customer' : 'Failed to create customer', {
        description: message,
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div>
      <PageHeader title="Customers" description="Manage your customer database">
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Customer
        </Button>
      </PageHeader>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Search by name or city..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {(Object.entries(CUSTOMER_TYPE_LABELS) as [CustomerType, string][]).map(
              ([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              )
            )}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={customers.length === 0 ? 'No customers yet' : 'No customers match your filters'}
          description={
            customers.length === 0
              ? 'Get started by adding your first customer.'
              : 'Try adjusting your search or filter criteria.'
          }
          action={
            customers.length === 0 ? (
              <Button onClick={handleCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Add Customer
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-lg border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>City</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead>GeM</TableHead>
                <TableHead>Primary Contact</TableHead>
                <TableHead>Payment Terms</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.map((customer) => {
                const primaryContact = getPrimaryContact(customer)
                return (
                  <TableRow key={customer.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {customer.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-normal">
                        {formatCustomerType(customer.customer_type)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-gray-600">
                      {customer.city || '-'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-gray-600">
                      {customer.gstin || '-'}
                    </TableCell>
                    <TableCell>
                      {customer.is_gem_registered ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                          Yes
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-gray-500">
                          No
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-gray-600">
                      {primaryContact ? (
                        <div>
                          <div className="text-sm">{primaryContact.name}</div>
                          {primaryContact.phone && (
                            <div className="text-xs text-gray-400">{primaryContact.phone}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-gray-600">
                      {customer.payment_terms_days} days
                    </TableCell>
                    <TableCell>
                      {customer.is_active ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                          Active
                        </Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
                          Inactive
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          asChild
                          className="h-8 w-8"
                        >
                          <Link href={`/customers/${customer.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleEdit(customer)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingCustomer ? 'Edit Customer' : 'Add Customer'}
            </DialogTitle>
            <DialogDescription>
              {editingCustomer
                ? 'Update the customer details below.'
                : 'Fill in the details to add a new customer.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Info */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="name">
                  Customer Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  {...form.register('name')}
                  placeholder="e.g. Apollo Hospitals, Chennai"
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-red-500">{form.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="customer_type">
                  Type <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={form.watch('customer_type')}
                  onValueChange={(val) => form.setValue('customer_type', val as CustomerType)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(CUSTOMER_TYPE_LABELS) as [CustomerType, string][]).map(
                      ([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
                {form.formState.errors.customer_type && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.customer_type.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="state">
                  State <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={form.watch('state')}
                  onValueChange={(val) => form.setValue('state', val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES.map((state) => (
                      <SelectItem key={state} value={state}>
                        {state}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.state && (
                  <p className="text-sm text-red-500">{form.formState.errors.state.message}</p>
                )}
              </div>
            </div>

            {/* Address */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  {...form.register('address')}
                  placeholder="Street address"
                  rows={2}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  {...form.register('city')}
                  placeholder="e.g. Chennai"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="pin_code">PIN Code</Label>
                <Input
                  id="pin_code"
                  {...form.register('pin_code')}
                  placeholder="e.g. 600001"
                  maxLength={6}
                />
                {form.formState.errors.pin_code && (
                  <p className="text-sm text-red-500">{form.formState.errors.pin_code.message}</p>
                )}
              </div>
            </div>

            {/* Tax Info */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="gstin">GSTIN</Label>
                <Input
                  id="gstin"
                  {...form.register('gstin')}
                  placeholder="e.g. 33AABCU9603R1ZM"
                  className="uppercase"
                  maxLength={15}
                />
                {form.formState.errors.gstin && (
                  <p className="text-sm text-red-500">{form.formState.errors.gstin.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="pan">PAN</Label>
                <Input
                  id="pan"
                  {...form.register('pan')}
                  placeholder="e.g. AABCU9603R"
                  className="uppercase"
                  maxLength={10}
                />
                {form.formState.errors.pan && (
                  <p className="text-sm text-red-500">{form.formState.errors.pan.message}</p>
                )}
              </div>
            </div>

            {/* Payment & Credit */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="payment_terms_days">
                  Payment Terms (days) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="payment_terms_days"
                  type="number"
                  {...form.register('payment_terms_days', { valueAsNumber: true })}
                  min={0}
                  max={365}
                />
                {form.formState.errors.payment_terms_days && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.payment_terms_days.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="credit_limit">Credit Limit</Label>
                <Input
                  id="credit_limit"
                  type="number"
                  {...form.register('credit_limit', { valueAsNumber: true })}
                  min={0}
                  placeholder="No limit"
                />
              </div>
            </div>

            {/* GeM */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is_gem_registered"
                  checked={isGemRegistered}
                  onCheckedChange={(checked) =>
                    form.setValue('is_gem_registered', checked === true)
                  }
                />
                <Label htmlFor="is_gem_registered" className="cursor-pointer">
                  GeM Registered
                </Label>
              </div>

              {isGemRegistered && (
                <div className="space-y-2">
                  <Label htmlFor="gem_buyer_id">GeM Buyer ID</Label>
                  <Input
                    id="gem_buyer_id"
                    {...form.register('gem_buyer_id')}
                    placeholder="GeM buyer ID"
                  />
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                {...form.register('notes')}
                placeholder="Internal notes about this customer..."
                rows={3}
              />
            </div>

            {/* Active Status */}
            {editingCustomer && (
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is_active"
                  checked={form.watch('is_active')}
                  onCheckedChange={(checked) =>
                    form.setValue('is_active', checked === true)
                  }
                />
                <Label htmlFor="is_active" className="cursor-pointer">
                  Active
                </Label>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? editingCustomer
                    ? 'Updating...'
                    : 'Creating...'
                  : editingCustomer
                    ? 'Update Customer'
                    : 'Create Customer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
