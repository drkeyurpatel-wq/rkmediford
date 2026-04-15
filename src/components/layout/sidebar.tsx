'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Building2,
  Package,
  Hospital,
  ShoppingCart,
  FileText,
  ClipboardList,
  Truck,
  Receipt,
  CreditCard,
  Boxes,
  Settings,
  ChevronDown,
  LogOut,
} from 'lucide-react'
import { useState } from 'react'

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Principals', href: '/principals', icon: Building2 },
  { name: 'Products', href: '/products', icon: Package },
  { name: 'Customers', href: '/customers', icon: Hospital },
  {
    name: 'Purchase',
    icon: ShoppingCart,
    children: [
      { name: 'Indents', href: '/purchase/indents', icon: ClipboardList },
      { name: 'Orders', href: '/purchase/orders', icon: FileText },
      { name: 'GRN', href: '/purchase/grn', icon: Truck },
      { name: 'Invoices', href: '/purchase/invoices', icon: Receipt },
      { name: 'Payments', href: '/purchase/payments', icon: CreditCard },
    ],
  },
  {
    name: 'Inventory',
    icon: Boxes,
    children: [
      { name: 'Serialized', href: '/inventory/serials', icon: Package },
      { name: 'Bulk Stock', href: '/inventory/bulk', icon: Boxes },
    ],
  },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const [expandedGroups, setExpandedGroups] = useState<string[]>(['Purchase', 'Inventory'])

  const toggleGroup = (name: string) => {
    setExpandedGroups((prev) =>
      prev.includes(name) ? prev.filter((g) => g !== name) : [...prev, name]
    )
  }

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <aside className="flex h-screen w-64 flex-col border-r bg-white">
      <div className="flex h-16 items-center gap-2 border-b px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-bold text-sm">
          RK
        </div>
        <div>
          <h1 className="text-sm font-semibold text-gray-900">RK Mediford</h1>
          <p className="text-xs text-gray-500">ERP System</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {navigation.map((item) => {
            if ('children' in item && item.children) {
              const isExpanded = expandedGroups.includes(item.name)
              const isGroupActive = item.children.some((child) => isActive(child.href))

              return (
                <li key={item.name}>
                  <button
                    onClick={() => toggleGroup(item.name)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isGroupActive
                        ? 'text-blue-700 bg-blue-50'
                        : 'text-gray-700 hover:bg-gray-100'
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    <span className="flex-1 text-left">{item.name}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 transition-transform',
                        isExpanded && 'rotate-180'
                      )}
                    />
                  </button>
                  {isExpanded && (
                    <ul className="mt-1 ml-4 space-y-1">
                      {item.children.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className={cn(
                              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                              isActive(child.href)
                                ? 'text-blue-700 bg-blue-50 font-medium'
                                : 'text-gray-600 hover:bg-gray-100'
                            )}
                          >
                            <child.icon className="h-4 w-4" />
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            }

            return (
              <li key={item.name}>
                <Link
                  href={item.href!}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive(item.href!)
                      ? 'text-blue-700 bg-blue-50'
                      : 'text-gray-700 hover:bg-gray-100'
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="border-t p-3">
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <LogOut className="h-5 w-5" />
            Sign Out
          </button>
        </form>
      </div>
    </aside>
  )
}
