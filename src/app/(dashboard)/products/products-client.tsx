'use client'

import { useState, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Plus,
  Package,
  Pencil,
  Trash2,
  Eye,
  X,
  MoreHorizontal,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import type { Product, ProductType } from '@/types/database'

import { PageHeader } from '@/components/layout/page-header'
import { DataTableShell } from '@/components/layout/data-table-shell'
import { EmptyState } from '@/components/layout/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PrincipalOption {
  id: string
  name: string
  short_code: string
}

interface ProductsClientProps {
  products: Product[]
  principals: PrincipalOption[]
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PRODUCT_TYPES: { value: ProductType; label: string }[] = [
  { value: 'equipment', label: 'Equipment' },
  { value: 'consumable', label: 'Consumable' },
  { value: 'spare_part', label: 'Spare Part' },
]

const CATEGORIES = [
  'Imaging',
  'Surgical',
  'ICU',
  'Lab',
  'Cardiology',
  'Diagnostics',
  'Respiratory',
  'Orthopaedic',
  'Dental',
  'Ophthalmic',
] as const

const UNITS = ['NOS', 'SET', 'BOX', 'PKT'] as const

function getTypeBadgeColor(type: ProductType): string {
  switch (type) {
    case 'equipment':
      return 'bg-blue-100 text-blue-800'
    case 'consumable':
      return 'bg-emerald-100 text-emerald-800'
    case 'spare_part':
      return 'bg-amber-100 text-amber-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

function formatProductType(type: ProductType): string {
  return type
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

// ---------------------------------------------------------------------------
// Zod schema
// ---------------------------------------------------------------------------

const productSchema = z.object({
  principal_id: z.string().min(1, 'Principal is required'),
  name: z.string().min(1, 'Product name is required'),
  product_code: z.string().optional(),
  sku: z.string().optional(),
  product_type: z.enum(['equipment', 'consumable', 'spare_part']),
  category: z.string().optional(),
  sub_category: z.string().optional(),
  hsn_code: z.string().optional(),
  gst_rate: z.coerce.number().min(0).max(100),
  unit: z.string().min(1, 'Unit is required'),
  description: z.string().optional(),
  warranty_months: z.coerce.number().int().min(0),
})

type ProductFormValues = {
  principal_id: string
  name: string
  product_code?: string
  sku?: string
  product_type: ProductType
  category?: string
  sub_category?: string
  hsn_code?: string
  gst_rate: number
  unit: string
  description?: string
  warranty_months: number
}

// ---------------------------------------------------------------------------
// Spec Key-Value Editor
// ---------------------------------------------------------------------------

interface SpecRow {
  key: string
  value: string
}

function SpecificationsEditor({
  specs,
  onChange,
}: {
  specs: SpecRow[]
  onChange: (specs: SpecRow[]) => void
}) {
  const addRow = () => onChange([...specs, { key: '', value: '' }])

  const removeRow = (idx: number) => {
    const next = specs.filter((_, i) => i !== idx)
    onChange(next)
  }

  const updateRow = (idx: number, field: 'key' | 'value', val: string) => {
    const next = specs.map((r, i) => (i === idx ? { ...r, [field]: val } : r))
    onChange(next)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Specifications</Label>
        <Button type="button" variant="outline" size="sm" onClick={addRow}>
          <Plus className="mr-1 h-3 w-3" />
          Add
        </Button>
      </div>
      {specs.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No specifications added yet.
        </p>
      )}
      {specs.map((row, idx) => (
        <div key={idx} className="flex items-center gap-2">
          <Input
            placeholder="Key (e.g. Weight)"
            value={row.key}
            onChange={(e) => updateRow(idx, 'key', e.target.value)}
            className="flex-1"
          />
          <Input
            placeholder="Value (e.g. 12 kg)"
            value={row.value}
            onChange={(e) => updateRow(idx, 'value', e.target.value)}
            className="flex-1"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => removeRow(idx)}
            className="shrink-0"
          >
            <X className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function ProductsClient({ products, principals }: ProductsClientProps) {
  const router = useRouter()
  const supabase = createClient()

  // Filters
  const [search, setSearch] = useState('')
  const [filterPrincipal, setFilterPrincipal] = useState<string>('all')
  const [filterType, setFilterType] = useState<string>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')

  // Dialog
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  // Specs
  const [specs, setSpecs] = useState<SpecRow[]>([])

  // Form
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as never,
    defaultValues: {
      principal_id: '',
      name: '',
      product_code: '',
      sku: '',
      product_type: 'equipment',
      category: '',
      sub_category: '',
      hsn_code: '',
      gst_rate: 18,
      unit: 'NOS',
      description: '',
      warranty_months: 12,
    },
  })

  // Unique categories from data
  const uniqueCategories = useMemo(() => {
    const cats = new Set<string>()
    products.forEach((p) => {
      if (p.category) cats.add(p.category)
    })
    return Array.from(cats).sort()
  }, [products])

  // Filter products
  const filtered = useMemo(() => {
    let list = products
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q)) ||
          (p.product_code && p.product_code.toLowerCase().includes(q))
      )
    }
    if (filterPrincipal !== 'all') {
      list = list.filter((p) => p.principal_id === filterPrincipal)
    }
    if (filterType !== 'all') {
      list = list.filter((p) => p.product_type === filterType)
    }
    if (filterCategory !== 'all') {
      list = list.filter((p) => p.category === filterCategory)
    }
    return list
  }, [products, search, filterPrincipal, filterType, filterCategory])

  // Open dialog for create
  const openCreate = useCallback(() => {
    setEditingProduct(null)
    form.reset({
      principal_id: '',
      name: '',
      product_code: '',
      sku: '',
      product_type: 'equipment',
      category: '',
      sub_category: '',
      hsn_code: '',
      gst_rate: 18,
      unit: 'NOS',
      description: '',
      warranty_months: 12,
    })
    setSpecs([])
    setDialogOpen(true)
  }, [form])

  // Open dialog for edit
  const openEdit = useCallback(
    (product: Product) => {
      setEditingProduct(product)
      form.reset({
        principal_id: product.principal_id,
        name: product.name,
        product_code: product.product_code || '',
        sku: product.sku || '',
        product_type: product.product_type,
        category: product.category || '',
        sub_category: product.sub_category || '',
        hsn_code: product.hsn_code || '',
        gst_rate: product.gst_rate,
        unit: product.unit,
        description: product.description || '',
        warranty_months: product.warranty_months,
      })
      const existingSpecs = product.specifications
        ? Object.entries(product.specifications).map(([key, value]) => ({
            key,
            value,
          }))
        : []
      setSpecs(existingSpecs)
      setDialogOpen(true)
    },
    [form]
  )

  // Save
  const onSubmit = async (values: ProductFormValues) => {
    setSaving(true)
    try {
      // Build specifications JSONB
      const specifications: Record<string, string> = {}
      for (const row of specs) {
        const k = row.key.trim()
        if (k) specifications[k] = row.value.trim()
      }

      const payload = {
        principal_id: values.principal_id,
        name: values.name.trim(),
        product_code: values.product_code?.trim() || null,
        sku: values.sku?.trim() || null,
        product_type: values.product_type,
        category: values.category?.trim() || null,
        sub_category: values.sub_category?.trim() || null,
        hsn_code: values.hsn_code?.trim() || null,
        gst_rate: values.gst_rate,
        unit: values.unit,
        description: values.description?.trim() || null,
        warranty_months: values.warranty_months,
        specifications:
          Object.keys(specifications).length > 0 ? specifications : null,
      }

      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id)
        if (error) throw error
        toast.success('Product updated successfully')
      } else {
        const { error } = await supabase.from('products').insert(payload)
        if (error) throw error
        toast.success('Product created successfully')
      }

      setDialogOpen(false)
      router.refresh()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong'
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  // Delete
  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return
    setDeleting(id)
    try {
      const { error } = await supabase.from('products').delete().eq('id', id)
      if (error) throw error
      toast.success('Product deleted')
      router.refresh()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete product'
      toast.error(message)
    } finally {
      setDeleting(null)
    }
  }

  // Toggle active
  const toggleActive = async (product: Product) => {
    try {
      const { error } = await supabase
        .from('products')
        .update({ is_active: !product.is_active })
        .eq('id', product.id)
      if (error) throw error
      toast.success(
        product.is_active ? 'Product deactivated' : 'Product activated'
      )
      router.refresh()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to update status'
      toast.error(message)
    }
  }

  return (
    <div>
      <PageHeader title="Products" description="Manage your product catalogue">
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Product
        </Button>
      </PageHeader>

      <DataTableShell
        searchPlaceholder="Search by name, SKU, or code..."
        searchValue={search}
        onSearchChange={setSearch}
        filterContent={
          <>
            <Select value={filterPrincipal} onValueChange={setFilterPrincipal}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Principals" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Principals</SelectItem>
                {principals.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.short_code} - {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {PRODUCT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {uniqueCategories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products found"
            description={
              products.length === 0
                ? 'Get started by adding your first product.'
                : 'Try adjusting your search or filters.'
            }
            action={
              products.length === 0 ? (
                <Button onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Product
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
                  <TableHead>Principal</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>HSN</TableHead>
                  <TableHead className="text-right">GST%</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Warranty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[60px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <Link
                        href={`/products/${product.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {product.name}
                      </Link>
                      {product.product_code && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          ({product.product_code})
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {product.principal ? (
                        <span className="text-sm">
                          {product.principal.short_code}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          'font-normal',
                          getTypeBadgeColor(product.product_type)
                        )}
                        variant="secondary"
                      >
                        {formatProductType(product.product_type)}
                      </Badge>
                    </TableCell>
                    <TableCell>{product.category || '-'}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {product.sku || '-'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {product.hsn_code || '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      {product.gst_rate}%
                    </TableCell>
                    <TableCell>{product.unit}</TableCell>
                    <TableCell className="text-right">
                      {product.warranty_months > 0
                        ? `${product.warranty_months}m`
                        : '-'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={cn(
                          'font-normal',
                          product.is_active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        )}
                        variant="secondary"
                      >
                        {product.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/products/${product.id}`}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(product)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => toggleActive(product)}
                          >
                            {product.is_active ? 'Deactivate' : 'Activate'}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            disabled={deleting === product.id}
                            onClick={() => handleDelete(product.id)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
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

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? 'Edit Product' : 'Add Product'}
            </DialogTitle>
            <DialogDescription>
              {editingProduct
                ? 'Update the product details below.'
                : 'Fill in the details to add a new product to the catalogue.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Row 1: Principal + Name */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="principal_id">
                  Principal <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={form.watch('principal_id')}
                  onValueChange={(v) => form.setValue('principal_id', v, { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select principal" />
                  </SelectTrigger>
                  <SelectContent>
                    {principals.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.short_code} - {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.principal_id && (
                  <p className="text-xs text-red-500">
                    {form.formState.errors.principal_id.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">
                  Product Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="e.g. Digital X-Ray Machine"
                  {...form.register('name')}
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-red-500">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
            </div>

            {/* Row 2: Product Code + SKU */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="product_code">Product Code</Label>
                <Input
                  id="product_code"
                  placeholder="e.g. DXR-500"
                  {...form.register('product_code')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sku">SKU</Label>
                <Input
                  id="sku"
                  placeholder="e.g. PHI-DXR-500"
                  {...form.register('sku')}
                />
              </div>
            </div>

            {/* Row 3: Type + Category + Sub-category */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>
                  Product Type <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={form.watch('product_type')}
                  onValueChange={(v) =>
                    form.setValue('product_type', v as ProductType, { shouldValidate: true })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={form.watch('category') || ''}
                  onValueChange={(v) => form.setValue('category', v === '__none__' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                    {/* Include any unique categories from data not in standard list */}
                    {uniqueCategories
                      .filter(
                        (c) => !(CATEGORIES as readonly string[]).includes(c)
                      )
                      .map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sub_category">Sub-category</Label>
                <Input
                  id="sub_category"
                  placeholder="e.g. Portable"
                  {...form.register('sub_category')}
                />
              </div>
            </div>

            {/* Row 4: HSN + GST + Unit + Warranty */}
            <div className="grid grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hsn_code">HSN Code</Label>
                <Input
                  id="hsn_code"
                  placeholder="e.g. 90189099"
                  {...form.register('hsn_code')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="gst_rate">
                  GST Rate (%) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="gst_rate"
                  type="number"
                  min={0}
                  max={100}
                  {...form.register('gst_rate')}
                />
                {form.formState.errors.gst_rate && (
                  <p className="text-xs text-red-500">
                    {form.formState.errors.gst_rate.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>
                  Unit <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={form.watch('unit')}
                  onValueChange={(v) => form.setValue('unit', v, { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="warranty_months">Warranty (months)</Label>
                <Input
                  id="warranty_months"
                  type="number"
                  min={0}
                  {...form.register('warranty_months')}
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Product description..."
                rows={3}
                {...form.register('description')}
              />
            </div>

            {/* Specifications */}
            <SpecificationsEditor specs={specs} onChange={setSpecs} />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? 'Saving...'
                  : editingProduct
                    ? 'Update Product'
                    : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
