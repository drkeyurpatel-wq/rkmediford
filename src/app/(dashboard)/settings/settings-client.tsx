'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { TeamMember, DocSequence, Role } from '@/types/database'
import {
  Plus,
  Pencil,
  Users,
  FileText,
  Building2,
  Save,
  RotateCcw,
} from 'lucide-react'

// ---------- Constants ----------

const ROLES: { value: Role; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'purchase', label: 'Purchase' },
  { value: 'sales', label: 'Sales' },
  { value: 'service', label: 'Service' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'accounts', label: 'Accounts' },
  { value: 'field_rep', label: 'Field Rep' },
]

const ROLE_COLORS: Record<Role, string> = {
  admin: 'bg-purple-100 text-purple-800',
  purchase: 'bg-blue-100 text-blue-800',
  sales: 'bg-green-100 text-green-800',
  service: 'bg-orange-100 text-orange-800',
  warehouse: 'bg-yellow-100 text-yellow-800',
  accounts: 'bg-indigo-100 text-indigo-800',
  field_rep: 'bg-cyan-100 text-cyan-800',
}

const COMPANY_STORAGE_KEY = 'rk_mediford_company_profile'

interface CompanyProfile {
  company_name: string
  address: string
  city: string
  state: string
  phone: string
  email: string
  gstin: string
  pan: string
}

const DEFAULT_COMPANY: CompanyProfile = {
  company_name: 'RK Mediford',
  address: '',
  city: '',
  state: '',
  phone: '',
  email: '',
  gstin: '',
  pan: '',
}

interface TeamMemberForm {
  full_name: string
  email: string
  phone: string
  role: Role
  designation: string
  department: string
}

const EMPTY_FORM: TeamMemberForm = {
  full_name: '',
  email: '',
  phone: '',
  role: 'purchase',
  designation: '',
  department: '',
}

// ---------- Props ----------

interface SettingsClientProps {
  teamMembers: TeamMember[]
  docSequences: DocSequence[]
}

// ---------- Component ----------

export function SettingsClient({
  teamMembers: initialTeamMembers,
  docSequences: initialDocSequences,
}: SettingsClientProps) {
  const supabase = createClient()

  // --- Team Members State ---
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(initialTeamMembers)
  const [memberDialogOpen, setMemberDialogOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null)
  const [memberForm, setMemberForm] = useState<TeamMemberForm>(EMPTY_FORM)
  const [memberSaving, setMemberSaving] = useState(false)

  // --- Doc Sequences State ---
  const [docSequences, setDocSequences] = useState<DocSequence[]>(initialDocSequences)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<DocSequence | null>(null)
  const [resetSaving, setResetSaving] = useState(false)

  // --- Company Profile State ---
  const [company, setCompany] = useState<CompanyProfile>(DEFAULT_COMPANY)
  const [companySaving, setCompanySaving] = useState(false)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(COMPANY_STORAGE_KEY)
      if (stored) {
        setCompany(JSON.parse(stored))
      }
    } catch {
      // Ignore parse errors
    }
  }, [])

  // =============================================
  // Team Members Handlers
  // =============================================

  const openAddMember = useCallback(() => {
    setEditingMember(null)
    setMemberForm(EMPTY_FORM)
    setMemberDialogOpen(true)
  }, [])

  const openEditMember = useCallback((member: TeamMember) => {
    setEditingMember(member)
    setMemberForm({
      full_name: member.full_name,
      email: member.email || '',
      phone: member.phone || '',
      role: member.role,
      designation: member.designation || '',
      department: member.department || '',
    })
    setMemberDialogOpen(true)
  }, [])

  const handleSaveMember = async () => {
    if (!memberForm.full_name.trim()) {
      toast.error('Full name is required')
      return
    }

    setMemberSaving(true)

    try {
      if (editingMember) {
        // Update existing
        const { data, error } = await supabase
          .from('team_members')
          .update({
            full_name: memberForm.full_name.trim(),
            email: memberForm.email.trim() || null,
            phone: memberForm.phone.trim() || null,
            role: memberForm.role,
            designation: memberForm.designation.trim() || null,
            department: memberForm.department.trim() || null,
          })
          .eq('id', editingMember.id)
          .select()
          .single()

        if (error) throw error

        setTeamMembers((prev) =>
          prev.map((m) => (m.id === editingMember.id ? data : m))
        )
        toast.success('Team member updated')
      } else {
        // Create new
        const { data, error } = await supabase
          .from('team_members')
          .insert({
            full_name: memberForm.full_name.trim(),
            email: memberForm.email.trim() || null,
            phone: memberForm.phone.trim() || null,
            role: memberForm.role,
            designation: memberForm.designation.trim() || null,
            department: memberForm.department.trim() || null,
            is_active: true,
          })
          .select()
          .single()

        if (error) throw error

        setTeamMembers((prev) =>
          [...prev, data].sort((a, b) => a.full_name.localeCompare(b.full_name))
        )
        toast.success('Team member added')
      }

      setMemberDialogOpen(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save team member'
      toast.error(message)
    } finally {
      setMemberSaving(false)
    }
  }

  const handleToggleActive = async (member: TeamMember) => {
    const newActive = !member.is_active
    const { error } = await supabase
      .from('team_members')
      .update({ is_active: newActive })
      .eq('id', member.id)

    if (error) {
      toast.error('Failed to update status')
      return
    }

    setTeamMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, is_active: newActive } : m))
    )
    toast.success(`${member.full_name} ${newActive ? 'activated' : 'deactivated'}`)
  }

  // =============================================
  // Doc Sequences Handlers
  // =============================================

  const openResetDialog = (seq: DocSequence) => {
    setResetTarget(seq)
    setResetDialogOpen(true)
  }

  const handleResetFY = async () => {
    if (!resetTarget) return

    setResetSaving(true)

    try {
      const now = new Date()
      const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
      const newFY = `${fyStart}-${(fyStart + 1).toString().slice(2)}`

      const { data, error } = await supabase
        .from('doc_sequences')
        .update({ current_fy: newFY, last_number: 0 })
        .eq('id', resetTarget.id)
        .select()
        .single()

      if (error) throw error

      setDocSequences((prev) =>
        prev.map((s) => (s.id === resetTarget.id ? data : s))
      )
      toast.success(`FY reset for ${resetTarget.doc_type} to ${newFY}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reset FY'
      toast.error(message)
    } finally {
      setResetSaving(false)
      setResetDialogOpen(false)
      setResetTarget(null)
    }
  }

  // =============================================
  // Company Profile Handlers
  // =============================================

  const handleSaveCompany = () => {
    setCompanySaving(true)
    try {
      localStorage.setItem(COMPANY_STORAGE_KEY, JSON.stringify(company))
      toast.success('Company profile saved')
    } catch {
      toast.error('Failed to save company profile')
    } finally {
      setCompanySaving(false)
    }
  }

  const updateCompanyField = (field: keyof CompanyProfile, value: string) => {
    setCompany((prev) => ({ ...prev, [field]: value }))
  }

  // =============================================
  // Render
  // =============================================

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage team members, document sequences, and company profile."
      />

      <Tabs defaultValue="team-members">
        <TabsList>
          <TabsTrigger value="team-members" className="gap-2">
            <Users className="h-4 w-4" />
            Team Members
          </TabsTrigger>
          <TabsTrigger value="doc-sequences" className="gap-2">
            <FileText className="h-4 w-4" />
            Document Sequences
          </TabsTrigger>
          <TabsTrigger value="company-profile" className="gap-2">
            <Building2 className="h-4 w-4" />
            Company Profile
          </TabsTrigger>
        </TabsList>

        {/* ==================== Team Members Tab ==================== */}
        <TabsContent value="team-members">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base font-semibold">Team Members</CardTitle>
                <CardDescription>
                  Manage team members. Creating a member here does not create an auth user.
                </CardDescription>
              </div>
              <Button onClick={openAddMember} size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Add Team Member
              </Button>
            </CardHeader>
            <CardContent>
              {teamMembers.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">
                  No team members yet. Click &quot;Add Team Member&quot; to get started.
                </p>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Designation</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teamMembers.map((member) => (
                        <TableRow key={member.id}>
                          <TableCell className="font-medium">
                            {member.full_name}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {member.email || '-'}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {member.phone || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={ROLE_COLORS[member.role]}
                              variant="secondary"
                            >
                              {member.role.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {member.designation || '-'}
                          </TableCell>
                          <TableCell className="text-sm text-gray-600">
                            {member.department || '-'}
                          </TableCell>
                          <TableCell>
                            <Switch
                              checked={member.is_active}
                              onCheckedChange={() => handleToggleActive(member)}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditMember(member)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== Document Sequences Tab ==================== */}
        <TabsContent value="doc-sequences">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Document Sequences</CardTitle>
              <CardDescription>
                System-managed document number sequences. Only admins can reset the financial year.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {docSequences.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">
                  No document sequences configured.
                </p>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document Type</TableHead>
                        <TableHead>Prefix</TableHead>
                        <TableHead>Current FY</TableHead>
                        <TableHead className="text-right">Last Number</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {docSequences.map((seq) => (
                        <TableRow key={seq.id}>
                          <TableCell className="font-medium capitalize">
                            {seq.doc_type.replace(/_/g, ' ')}
                          </TableCell>
                          <TableCell>
                            <code className="rounded bg-gray-100 px-2 py-0.5 text-sm">
                              {seq.prefix}
                            </code>
                          </TableCell>
                          <TableCell>{seq.current_fy}</TableCell>
                          <TableCell className="text-right font-mono">
                            {seq.last_number}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openResetDialog(seq)}
                            >
                              <RotateCcw className="mr-2 h-3.5 w-3.5" />
                              Reset FY
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== Company Profile Tab ==================== */}
        <TabsContent value="company-profile">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Company Profile</CardTitle>
              <CardDescription>
                Basic company information. Saved locally for now.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid max-w-2xl grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="company_name">Company Name</Label>
                  <Input
                    id="company_name"
                    className="mt-1.5"
                    value={company.company_name}
                    onChange={(e) => updateCompanyField('company_name', e.target.value)}
                    placeholder="Company name"
                  />
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Textarea
                    id="address"
                    className="mt-1.5"
                    value={company.address}
                    onChange={(e) => updateCompanyField('address', e.target.value)}
                    placeholder="Full address"
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="city">City</Label>
                  <Input
                    id="city"
                    className="mt-1.5"
                    value={company.city}
                    onChange={(e) => updateCompanyField('city', e.target.value)}
                    placeholder="City"
                  />
                </div>

                <div>
                  <Label htmlFor="state">State</Label>
                  <Input
                    id="state"
                    className="mt-1.5"
                    value={company.state}
                    onChange={(e) => updateCompanyField('state', e.target.value)}
                    placeholder="State"
                  />
                </div>

                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    className="mt-1.5"
                    value={company.phone}
                    onChange={(e) => updateCompanyField('phone', e.target.value)}
                    placeholder="Phone number"
                  />
                </div>

                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    className="mt-1.5"
                    type="email"
                    value={company.email}
                    onChange={(e) => updateCompanyField('email', e.target.value)}
                    placeholder="Email address"
                  />
                </div>

                <div>
                  <Label htmlFor="gstin">GSTIN</Label>
                  <Input
                    id="gstin"
                    className="mt-1.5"
                    value={company.gstin}
                    onChange={(e) => updateCompanyField('gstin', e.target.value.toUpperCase())}
                    placeholder="22AAAAA0000A1Z5"
                    maxLength={15}
                  />
                </div>

                <div>
                  <Label htmlFor="pan">PAN</Label>
                  <Input
                    id="pan"
                    className="mt-1.5"
                    value={company.pan}
                    onChange={(e) => updateCompanyField('pan', e.target.value.toUpperCase())}
                    placeholder="AAAAA0000A"
                    maxLength={10}
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <Button onClick={handleSaveCompany} disabled={companySaving}>
                    <Save className="mr-2 h-4 w-4" />
                    {companySaving ? 'Saving...' : 'Save Profile'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ==================== Add/Edit Team Member Dialog ==================== */}
      <Dialog open={memberDialogOpen} onOpenChange={setMemberDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingMember ? 'Edit Team Member' : 'Add Team Member'}
            </DialogTitle>
            <DialogDescription>
              {editingMember
                ? 'Update team member details.'
                : 'Add a new team member. This does not create an auth user.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div>
              <Label htmlFor="member_name">Full Name *</Label>
              <Input
                id="member_name"
                className="mt-1.5"
                value={memberForm.full_name}
                onChange={(e) =>
                  setMemberForm((prev) => ({ ...prev, full_name: e.target.value }))
                }
                placeholder="John Doe"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="member_email">Email</Label>
                <Input
                  id="member_email"
                  className="mt-1.5"
                  type="email"
                  value={memberForm.email}
                  onChange={(e) =>
                    setMemberForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="john@example.com"
                />
              </div>
              <div>
                <Label htmlFor="member_phone">Phone</Label>
                <Input
                  id="member_phone"
                  className="mt-1.5"
                  value={memberForm.phone}
                  onChange={(e) =>
                    setMemberForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="member_role">Role</Label>
              <Select
                value={memberForm.role}
                onValueChange={(value: Role) =>
                  setMemberForm((prev) => ({ ...prev, role: value }))
                }
              >
                <SelectTrigger className="mt-1.5">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="member_designation">Designation</Label>
                <Input
                  id="member_designation"
                  className="mt-1.5"
                  value={memberForm.designation}
                  onChange={(e) =>
                    setMemberForm((prev) => ({ ...prev, designation: e.target.value }))
                  }
                  placeholder="Manager"
                />
              </div>
              <div>
                <Label htmlFor="member_department">Department</Label>
                <Input
                  id="member_department"
                  className="mt-1.5"
                  value={memberForm.department}
                  onChange={(e) =>
                    setMemberForm((prev) => ({ ...prev, department: e.target.value }))
                  }
                  placeholder="Operations"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMemberDialogOpen(false)}
              disabled={memberSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveMember} disabled={memberSaving}>
              {memberSaving
                ? 'Saving...'
                : editingMember
                  ? 'Update Member'
                  : 'Add Member'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ==================== Reset FY Confirm Dialog ==================== */}
      <AlertDialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Financial Year?</AlertDialogTitle>
            <AlertDialogDescription>
              This will reset the sequence counter for{' '}
              <strong className="text-foreground">
                {resetTarget?.doc_type.replace(/_/g, ' ')}
              </strong>{' '}
              to 0 and update the financial year. This action should only be performed
              at the start of a new financial year.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={resetSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleResetFY} disabled={resetSaving}>
              {resetSaving ? 'Resetting...' : 'Reset FY'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
