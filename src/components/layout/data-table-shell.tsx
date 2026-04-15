'use client'

import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'

interface DataTableShellProps {
  searchPlaceholder?: string
  searchValue: string
  onSearchChange: (value: string) => void
  children: React.ReactNode
  filterContent?: React.ReactNode
}

export function DataTableShell({
  searchPlaceholder = 'Search...',
  searchValue,
  onSearchChange,
  children,
  filterContent,
}: DataTableShellProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10"
          />
        </div>
        {filterContent}
      </div>
      {children}
    </div>
  )
}
