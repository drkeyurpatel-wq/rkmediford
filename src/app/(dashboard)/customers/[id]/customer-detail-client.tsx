'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Plus,
  Pencil,
  Trash2,
  User,
  ShieldCheck,
  Star,
  Package,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import type { Customer, CustomerContact, InventorySerial } from '@/types/database'
import { formatDate, formatCurrency, getStatusColor } from '@/lib/utils'
import { PageHeader } from '@/components/layout/page-header'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

// --- Constants ---

const CUSTOMER_TYPE_LABELS: Record<string, string> = {
  private_hospital: 'Private Hospital',
  govt_hospital: 'Govt Hospital',
  clinic: 'Clinic',
  lab: 'Lab',
  govt_institution: 'Govt Institution',
  other: 'Other',
}

// --- Contact Schema ---

const contactSchema = z.object({
  name: z.string().min(1, 'Contact name is required').max(255),
  designation: z.string().max(100).nullable().optional(),
  department: z.string().max(100).nullable().optional(),
  phone: z
    .string()
    .regex(/^[\d\s\-+()]{7,15}$/, 'Invalid phone number')
    .nullable()
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .email('Invalid email address')
    .nullable()
    .optional()
    .or(z.literal('')),
  is_primary: z.boolean(),
  is_decision_maker: z.boolean(),
})

type ContactFormData = z.infer<typeof contactSchema>

// --- Component ---

interface CustomerDetailClientProps {
  customer: Customer
  installedEquipment: InventorySerial[]
}

export function CustomerDetailClient({
  customer: initialCustomer,
  installedEquipment,
}: CustomerDetailClientProps) {
  const router = useRouter()
  const supabase = createClient()
  const [isPending, startTransition] = useTransition()

  // State
  const [customer, setCustomer] = useState(initialCustomer)
  const [contacts, setContacts] = useState<CustomerContact[]>(
    initialCustomer.customer_contacts || []
  )
  const [contactDialogOpen, setContactDialogOpen] = useState(false)
  const [editingContact, setEditingContact] = useState<CustomerContact | null>(null)
  const [deleteContactId, setDeleteContactId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Contact form
  const contactForm = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      designation: '',
      department: '',
      phone: '',
      email: '',
      is_primary: false,
      is_decision_maker: false,
    },
  })

  // --- Contact Handlers ---

  function handleAddContact() {
    setEditingContact(null)
    contactForm.reset({
      name: '',
      designation: '',
      department: '',
      phone: '',
      email: '',
      is_primary: contacts.length === 0,
      is_decision_maker: false,
    })
    setContactDialogOpen(true)
  }

  function handleEditContact(contact: CustomerContact) {
    setEditingContact(contact)
    contactForm.reset({
      name: contact.name,
      designation: contact.designation || '',
      department: contact.department || '',
      phone: contact.phone || '',
      email: contact.email || '',
      is_primary: contact.is_primary,
      is_decision_maker: contact.is_decision_maker,
    })
    setContactDialogOpen(true)
  }

  async function onSubmitContact(data: ContactFormData) {
    setIsSaving(true)
    try {
      const payload = {
        customer_id: customer.id,
        name: data.name.trim(),
        designation: data.designation?.trim() || null,
        department: data.department?.trim() || null,
        phone: data.phone?.trim() || null,
        email: data.email?.trim() || null,
        is_primary: data.is_primary,
        is_decision_maker: data.is_decision_maker,
      }

      // If marking as primary, unmark others first
      if (data.is_primary) {
        const currentPrimary = contacts.find(
          (c) => c.is_primary && c.id !== editingContact?.id
        )
        if (currentPrimary) {
          await supabase
            .from('customer_contacts')
            .update({ is_primary: false })
            .eq('id', currentPrimary.id)
        }
      }

      if (editingContact) {
        const { data: updated, error } = await supabase
          .from('customer_contacts')
          .update(payload)
          .eq('id', editingContact.id)
          .select()
          .single()

        if (error) throw error

        setContacts((prev) =>
          prev.map((c) => {
            if (c.id === editingContact.id) return updated
            if (data.is_primary && c.is_primary) return { ...c, is_primary: false }
            return c
          })
        )
        toast.success('Contact updated successfully')
      } else {
        const { data: created, error } = await supabase
          .from('customer_contacts')
          .insert(payload)
          .select()
          .single()

        if (error) throw error

        setContacts((prev) => {
          const updated = data.is_primary
            ? prev.map((c) => ({ ...c, is_primary: false }))
            : prev
          return [...updated, created]
        })
        toast.success('Contact added successfully')
      }

      setContactDialogOpen(false)
      startTransition(() => router.refresh())
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'An unexpected error occurred'
      toast.error('Failed to save contact', { description: message })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDeleteContact() {
    if (!deleteContactId) return
    setIsSaving(true)
    try {
      const { error } = await supabase
        .from('customer_contacts')
        .delete()
        .eq('id', deleteContactId)

      if (error) throw error

      setContacts((prev) => prev.filter((c) => c.id !== deleteContactId))
      toast.success('Contact deleted successfully')
      startTransition(() => router.refresh())
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'An unexpected error occurred'
      toast.error('Failed to delete contact', { description: message })
    } finally {
      setIsSaving(false)
      setDeleteContactId(null)
    }
  }

  // --- Info rows helper ---
  function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
    return (
      <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-4">
        <dt className="w-40 shrink-0 text-sm font-medium text-gray-500">{label}</dt>
        <dd className="text-sm text-gray-900">{value || <span className="text-gray-400">-</span>}</dd>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href="/customers">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Customers
          </Link>
        </Button>
        <PageHeader title={customer.name}>
          <Badge
            className={
              customer.is_active
                ? 'bg-green-100 text-green-800 hover:bg-green-100'
                : 'bg-red-100 text-red-800 hover:bg-red-100'
            }
          >
            {customer.is_active ? 'Active' : 'Inactive'}
          </Badge>
          <Badge variant="secondary">
            {CUSTOMER_TYPE_LABELS[customer.customer_type] || customer.customer_type}
          </Badge>
        </PageHeader>
      </div>

      <Tabs defaultValue="details" className="space-y-6">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="contacts">
            Contacts ({contacts.length})
          </TabsTrigger>
          <TabsTrigger value="equipment">
            Installed Equipment ({installedEquipment.length})
          </TabsTrigger>
        </TabsList>

        {/* ========== DETAILS TAB ========== */}
        <TabsContent value="details" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Address & Location */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MapPin className="h-4 w-4" />
                  Address & Location
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y">
                  <InfoRow label="Address" value={customer.address} />
                  <InfoRow label="City" value={customer.city} />
                  <InfoRow label="State" value={customer.state} />
                  <InfoRow label="PIN Code" value={customer.pin_code} />
                </dl>
              </CardContent>
            </Card>

            {/* Tax & Compliance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Building2 className="h-4 w-4" />
                  Tax & Compliance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y">
                  <InfoRow
                    label="GSTIN"
                    value={
                      customer.gstin ? (
                        <span className="font-mono text-sm">{customer.gstin}</span>
                      ) : null
                    }
                  />
                  <InfoRow
                    label="PAN"
                    value={
                      customer.pan ? (
                        <span className="font-mono text-sm">{customer.pan}</span>
                      ) : null
                    }
                  />
                  <InfoRow
                    label="Payment Terms"
                    value={`${customer.payment_terms_days} days`}
                  />
                  <InfoRow
                    label="Credit Limit"
                    value={
                      customer.credit_limit != null
                        ? formatCurrency(customer.credit_limit)
                        : 'No limit'
                    }
                  />
                </dl>
              </CardContent>
            </Card>

            {/* GeM Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4" />
                  GeM Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y">
                  <InfoRow
                    label="GeM Registered"
                    value={
                      customer.is_gem_registered ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                          Yes
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-gray-500">
                          No
                        </Badge>
                      )
                    }
                  />
                  {customer.is_gem_registered && (
                    <InfoRow label="GeM Buyer ID" value={customer.gem_buyer_id} />
                  )}
                </dl>
              </CardContent>
            </Card>

            {/* Notes */}
            {customer.notes && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm text-gray-700">
                    {customer.notes}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Timestamps */}
          <div className="flex gap-6 text-xs text-gray-400">
            <span>Created: {formatDate(customer.created_at)}</span>
            <span>Updated: {formatDate(customer.updated_at)}</span>
          </div>
        </TabsContent>

        {/* ========== CONTACTS TAB ========== */}
        <TabsContent value="contacts" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Contacts</h2>
              <p className="text-sm text-gray-500">
                Manage contact persons for this customer
              </p>
            </div>
            <Button onClick={handleAddContact}>
              <Plus className="mr-2 h-4 w-4" />
              Add Contact
            </Button>
          </div>

          {contacts.length === 0 ? (
            <EmptyState
              icon={User}
              title="No contacts yet"
              description="Add contact persons to keep track of who to reach out to."
              action={
                <Button onClick={handleAddContact}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Contact
                </Button>
              }
            />
          ) : (
            <div className="rounded-lg border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contacts.map((contact) => (
                    <TableRow key={contact.id}>
                      <TableCell className="font-medium">
                        {contact.name}
                      </TableCell>
                      <TableCell className="text-gray-600">
                        {contact.designation || '-'}
                      </TableCell>
                      <TableCell className="text-gray-600">
                        {contact.department || '-'}
                      </TableCell>
                      <TableCell className="text-gray-600">
                        {contact.phone ? (
                          <a
                            href={`tel:${contact.phone}`}
                            className="text-blue-600 hover:underline"
                          >
                            {contact.phone}
                          </a>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className="text-gray-600">
                        {contact.email ? (
                          <a
                            href={`mailto:${contact.email}`}
                            className="text-blue-600 hover:underline"
                          >
                            {contact.email}
                          </a>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {contact.is_primary && (
                            <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                              <Star className="mr-1 h-3 w-3" />
                              Primary
                            </Badge>
                          )}
                          {contact.is_decision_maker && (
                            <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100">
                              Decision Maker
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleEditContact(contact)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-600"
                            onClick={() => setDeleteContactId(contact.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* ========== INSTALLED EQUIPMENT TAB ========== */}
        <TabsContent value="equipment" className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Installed Equipment</h2>
            <p className="text-sm text-gray-500">
              Equipment sold to or currently located at this customer
            </p>
          </div>

          {installedEquipment.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No equipment found"
              description="No serialized equipment is linked to this customer yet."
            />
          ) : (
            <div className="rounded-lg border bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Serial Number</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Principal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Relationship</TableHead>
                    <TableHead>Warranty End</TableHead>
                    <TableHead>Sale Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {installedEquipment.map((serial) => {
                    const isSoldTo = serial.sold_to_customer_id === customer.id
                    const isLocation = serial.location_customer_id === customer.id
                    return (
                      <TableRow key={serial.id}>
                        <TableCell className="font-mono text-sm font-medium">
                          {serial.serial_number}
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="text-sm font-medium">
                              {serial.product?.name || '-'}
                            </div>
                            {serial.product?.product_code && (
                              <div className="text-xs text-gray-400">
                                {serial.product.product_code}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {serial.product?.principal?.short_code ||
                            serial.product?.principal?.name ||
                            '-'}
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusColor(serial.status)}>
                            {serial.status.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {serial.location || '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {isSoldTo && (
                              <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100">
                                Sold To
                              </Badge>
                            )}
                            {isLocation && (
                              <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                                Located At
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {serial.warranty_end ? formatDate(serial.warranty_end) : '-'}
                        </TableCell>
                        <TableCell className="text-gray-600">
                          {serial.sale_date ? formatDate(serial.sale_date) : '-'}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ========== ADD / EDIT CONTACT DIALOG ========== */}
      <Dialog open={contactDialogOpen} onOpenChange={setContactDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingContact ? 'Edit Contact' : 'Add Contact'}
            </DialogTitle>
            <DialogDescription>
              {editingContact
                ? 'Update the contact details below.'
                : 'Add a new contact person for this customer.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={contactForm.handleSubmit(onSubmitContact)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="contact_name">
                Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="contact_name"
                {...contactForm.register('name')}
                placeholder="e.g. Dr. Rajesh Kumar"
              />
              {contactForm.formState.errors.name && (
                <p className="text-sm text-red-500">
                  {contactForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contact_designation">Designation</Label>
                <Input
                  id="contact_designation"
                  {...contactForm.register('designation')}
                  placeholder="e.g. HOD, Pathology"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact_department">Department</Label>
                <Input
                  id="contact_department"
                  {...contactForm.register('department')}
                  placeholder="e.g. Purchase"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contact_phone">Phone</Label>
                <Input
                  id="contact_phone"
                  {...contactForm.register('phone')}
                  placeholder="e.g. +91 98765 43210"
                />
                {contactForm.formState.errors.phone && (
                  <p className="text-sm text-red-500">
                    {contactForm.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact_email">Email</Label>
                <Input
                  id="contact_email"
                  type="email"
                  {...contactForm.register('email')}
                  placeholder="e.g. rajesh@hospital.com"
                />
                {contactForm.formState.errors.email && (
                  <p className="text-sm text-red-500">
                    {contactForm.formState.errors.email.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="contact_is_primary"
                  checked={contactForm.watch('is_primary')}
                  onCheckedChange={(checked) =>
                    contactForm.setValue('is_primary', checked === true)
                  }
                />
                <Label htmlFor="contact_is_primary" className="cursor-pointer">
                  Primary Contact
                </Label>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="contact_is_decision_maker"
                  checked={contactForm.watch('is_decision_maker')}
                  onCheckedChange={(checked) =>
                    contactForm.setValue('is_decision_maker', checked === true)
                  }
                />
                <Label htmlFor="contact_is_decision_maker" className="cursor-pointer">
                  Decision Maker
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setContactDialogOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? editingContact
                    ? 'Updating...'
                    : 'Adding...'
                  : editingContact
                    ? 'Update Contact'
                    : 'Add Contact'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========== DELETE CONTACT CONFIRMATION ========== */}
      <AlertDialog
        open={!!deleteContactId}
        onOpenChange={(open) => {
          if (!open) setDeleteContactId(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Contact</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this contact? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteContact}
              disabled={isSaving}
              className="bg-red-600 hover:bg-red-700"
            >
              {isSaving ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
