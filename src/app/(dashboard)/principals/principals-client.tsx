'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import type { Principal } from '@/types/database'

import { PageHeader } from '@/components/layout/page-header'
import { DataTableShell } from '@/components/layout/data-table-shell'
import { EmptyState } from '@/components/layout/empty-state'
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Building2,
  Plus,
  MoreHorizontal,
  Eye,
  Pencil,
  Loader2,
} from 'lucide-react'

const principalSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  short_code: z
    .string()
    .min(1, 'Short code is required')
    .max(10, 'Short code must be 10 characters or less')
    .transform((val) => val.toUpperCase()),
  contact_person: z.string().max(255).optional().or(z.literal('')),
  phone: z.string().max(20).optional().or(z.literal('')),
  email: z
    .string()
    .email('Invalid email address')
    .optional()
    .or(z.literal('')),
  address: z.string().max(500).optional().or(z.literal('')),
  city: z.string().max(100).optional().or(z.literal('')),
  state: z.string().min(1, 'State is required').max(100),
  gstin: z
    .string()
    .max(15)
    .optional()
    .or(z.literal('')),
  pan: z
    .string()
    .max(10)
    .optional()
    .or(z.literal('')),
  payment_terms_days: z
    .number()
    .int()
    .min(0, 'Must be 0 or more')
    .max(365, 'Must be 365 or less'),
  notes: z.string().max(1000).optional().or(z.literal('')),
})

type PrincipalFormData = z.infer<typeof principalSchema>

interface PrincipalsClientProps {
  principals: Principal[]
}

export function PrincipalsClient({ principals }: PrincipalsClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPrincipal, setEditingPrincipal] = useState<Principal | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<PrincipalFormData>({
    resolver: zodResolver(principalSchema),
    defaultValues: {
      name: '',
      short_code: '',
      contact_person: '',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: 'Gujarat',
      gstin: '',
      pan: '',
      payment_terms_days: 30,
      notes: '',
    },
  })

  const filteredPrincipals = useMemo(() => {
    return principals.filter((p) => {
      const matchesSearch =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.short_code.toLowerCase().includes(search.toLowerCase())

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && p.is_active) ||
        (statusFilter === 'inactive' && !p.is_active)

      return matchesSearch && matchesStatus
    })
  }, [principals, search, statusFilter])

  function openCreateDialog() {
    setEditingPrincipal(null)
    form.reset({
      name: '',
      short_code: '',
      contact_person: '',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: 'Gujarat',
      gstin: '',
      pan: '',
      payment_terms_days: 30,
      notes: '',
    })
    setDialogOpen(true)
  }

  function openEditDialog(principal: Principal) {
    setEditingPrincipal(principal)
    form.reset({
      name: principal.name,
      short_code: principal.short_code,
      contact_person: principal.contact_person || '',
      phone: principal.phone || '',
      email: principal.email || '',
      address: principal.address || '',
      city: principal.city || '',
      state: principal.state,
      gstin: principal.gstin || '',
      pan: principal.pan || '',
      payment_terms_days: principal.payment_terms_days,
      notes: principal.notes || '',
    })
    setDialogOpen(true)
  }

  async function onSubmit(data: PrincipalFormData) {
    setIsSubmitting(true)

    try {
      const payload = {
        name: data.name,
        short_code: data.short_code,
        contact_person: data.contact_person || null,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        city: data.city || null,
        state: data.state,
        gstin: data.gstin || null,
        pan: data.pan || null,
        payment_terms_days: data.payment_terms_days,
        notes: data.notes || null,
      }

      if (editingPrincipal) {
        const { error } = await supabase
          .from('principals')
          .update(payload)
          .eq('id', editingPrincipal.id)

        if (error) throw error
        toast.success('Principal updated successfully')
      } else {
        const { error } = await supabase.from('principals').insert(payload)

        if (error) throw error
        toast.success('Principal created successfully')
      }

      setDialogOpen(false)
      form.reset()
      router.refresh()
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'An unexpected error occurred'
      toast.error(editingPrincipal ? 'Failed to update principal' : 'Failed to create principal', {
        description: message,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      <PageHeader title="Principals" description="Manage your principal companies and manufacturers">
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Add Principal
        </Button>
      </PageHeader>

      <DataTableShell
        searchPlaceholder="Search by name or short code..."
        searchValue={search}
        onSearchChange={setSearch}
        filterContent={
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        }
      >
        {filteredPrincipals.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No principals found"
            description={
              search || statusFilter !== 'all'
                ? 'Try adjusting your search or filter criteria.'
                : 'Get started by adding your first principal company.'
            }
            action={
              !search && statusFilter === 'all' ? (
                <Button onClick={openCreateDialog}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Principal
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Short Code</TableHead>
                  <TableHead>Contact Person</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Payment Terms</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[70px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPrincipals.map((principal) => (
                  <TableRow key={principal.id}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/principals/${principal.id}`}
                        className="hover:underline text-blue-600"
                      >
                        {principal.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{principal.short_code}</Badge>
                    </TableCell>
                    <TableCell>{principal.contact_person || '-'}</TableCell>
                    <TableCell>{principal.phone || '-'}</TableCell>
                    <TableCell>{principal.email || '-'}</TableCell>
                    <TableCell>{principal.city || '-'}</TableCell>
                    <TableCell>{principal.payment_terms_days} days</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          principal.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }
                      >
                        {principal.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Open menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/principals/${principal.id}`}>
                              <Eye className="mr-2 h-4 w-4" />
                              View
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(principal)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DataTableShell>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPrincipal ? 'Edit Principal' : 'Add New Principal'}
            </DialogTitle>
            <DialogDescription>
              {editingPrincipal
                ? 'Update the principal company details.'
                : 'Add a new principal company to your system.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">
                  Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="e.g. Siemens Healthineers"
                  {...form.register('name')}
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="short_code">
                  Short Code <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="short_code"
                  placeholder="e.g. SIE"
                  className="uppercase"
                  {...form.register('short_code')}
                />
                {form.formState.errors.short_code && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.short_code.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="contact_person">Contact Person</Label>
                <Input
                  id="contact_person"
                  placeholder="e.g. John Smith"
                  {...form.register('contact_person')}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  placeholder="e.g. +91 98765 43210"
                  {...form.register('phone')}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="e.g. contact@company.com"
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <p className="text-sm text-red-500">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                placeholder="Full address"
                rows={2}
                {...form.register('address')}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  placeholder="e.g. Mumbai"
                  {...form.register('city')}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="state">
                  State <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="state"
                  placeholder="e.g. Gujarat"
                  {...form.register('state')}
                />
                {form.formState.errors.state && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.state.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="gstin">GSTIN</Label>
                <Input
                  id="gstin"
                  placeholder="e.g. 24AABCS1429B1Z4"
                  className="uppercase"
                  {...form.register('gstin')}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="pan">PAN</Label>
                <Input
                  id="pan"
                  placeholder="e.g. AABCS1429B"
                  className="uppercase"
                  {...form.register('pan')}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment_terms_days">Payment Terms (days)</Label>
              <Input
                id="payment_terms_days"
                type="number"
                min={0}
                max={365}
                {...form.register('payment_terms_days', { valueAsNumber: true })}
              />
              {form.formState.errors.payment_terms_days && (
                <p className="text-sm text-red-500">
                  {form.formState.errors.payment_terms_days.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Any additional notes..."
                rows={3}
                {...form.register('notes')}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingPrincipal ? 'Update Principal' : 'Create Principal'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
