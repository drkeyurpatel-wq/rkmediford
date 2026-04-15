import { createClient } from '@/lib/supabase/server'
import { DashboardClient } from './dashboard-client'

export default async function DashboardPage() {
  const supabase = await createClient()

  // Fetch all dashboard data in parallel
  const [
    principalsResult,
    productsResult,
    customersResult,
    pendingPOsResult,
    unpaidInvoicesResult,
    inventoryResult,
    warrantyResult,
    recentPOsResult,
    apAgingResult,
  ] = await Promise.all([
    // Active principals count
    supabase
      .from('principals')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),

    // Active products count
    supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),

    // Active customers count
    supabase
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),

    // Pending POs (sent, acknowledged, partially_received)
    supabase
      .from('purchase_orders')
      .select('id, total_amount, status')
      .in('status', ['sent', 'acknowledged', 'partially_received']),

    // Unpaid invoices
    supabase
      .from('purchase_invoices')
      .select('id, balance_amount, status, due_date')
      .in('status', ['pending', 'partially_paid']),

    // Inventory serials in warehouse
    supabase
      .from('inventory_serials')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'in_warehouse'),

    // Warranty expiring in 90 days
    supabase
      .from('inventory_serials')
      .select('id, serial_number, warranty_end, product:products(name, principal:principals(name)), sold_to_customer:customers(name)')
      .not('warranty_end', 'is', null)
      .gte('warranty_end', new Date().toISOString().split('T')[0])
      .lte(
        'warranty_end',
        new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split('T')[0]
      )
      .order('warranty_end', { ascending: true }),

    // Recent POs (last 5)
    supabase
      .from('purchase_orders')
      .select('id, po_number, po_date, total_amount, expected_delivery_date, status, principal:principals(name)')
      .order('po_date', { ascending: false })
      .limit(5),

    // AP aging - unpaid invoices with due dates
    supabase
      .from('purchase_invoices')
      .select('id, balance_amount, due_date, status')
      .in('status', ['pending', 'partially_paid']),
  ])

  // Calculate pending PO stats
  const pendingPOs = pendingPOsResult.data || []
  const pendingPOCount = pendingPOs.length
  const pendingPOValue = pendingPOs.reduce(
    (sum, po) => sum + (po.total_amount || 0),
    0
  )

  // Calculate unpaid invoice stats
  const unpaidInvoices = unpaidInvoicesResult.data || []
  const unpaidInvoiceCount = unpaidInvoices.length
  const unpaidInvoiceBalance = unpaidInvoices.reduce(
    (sum, inv) => sum + (inv.balance_amount || 0),
    0
  )

  // Calculate AP aging buckets
  const today = new Date()
  const agingBuckets = { current: { count: 0, amount: 0 }, '1-30': { count: 0, amount: 0 }, '31-60': { count: 0, amount: 0 }, '61-90': { count: 0, amount: 0 }, '90+': { count: 0, amount: 0 } }
  const apInvoices = apAgingResult.data || []

  for (const inv of apInvoices) {
    if (!inv.due_date) {
      agingBuckets.current.count++
      agingBuckets.current.amount += inv.balance_amount || 0
      continue
    }
    const dueDate = new Date(inv.due_date)
    const daysPastDue = Math.floor(
      (today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)
    )

    if (daysPastDue <= 0) {
      agingBuckets.current.count++
      agingBuckets.current.amount += inv.balance_amount || 0
    } else if (daysPastDue <= 30) {
      agingBuckets['1-30'].count++
      agingBuckets['1-30'].amount += inv.balance_amount || 0
    } else if (daysPastDue <= 60) {
      agingBuckets['31-60'].count++
      agingBuckets['31-60'].amount += inv.balance_amount || 0
    } else if (daysPastDue <= 90) {
      agingBuckets['61-90'].count++
      agingBuckets['61-90'].amount += inv.balance_amount || 0
    } else {
      agingBuckets['90+'].count++
      agingBuckets['90+'].amount += inv.balance_amount || 0
    }
  }

  const agingSummary = [
    { bucket: 'Current (Not Due)', count: agingBuckets.current.count, amount: agingBuckets.current.amount },
    { bucket: '1-30 Days', count: agingBuckets['1-30'].count, amount: agingBuckets['1-30'].amount },
    { bucket: '31-60 Days', count: agingBuckets['31-60'].count, amount: agingBuckets['31-60'].amount },
    { bucket: '61-90 Days', count: agingBuckets['61-90'].count, amount: agingBuckets['61-90'].amount },
    { bucket: '90+ Days', count: agingBuckets['90+'].count, amount: agingBuckets['90+'].amount },
  ]

  // Process warranty expiring serials
  const warrantySerials = (warrantyResult.data || []).map((s) => {
    const warrantyEnd = new Date(s.warranty_end!)
    const daysRemaining = Math.ceil(
      (warrantyEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    )
    // Handle joined relations - Supabase returns single objects for belongsTo
    const product = s.product as unknown as { name: string; principal: { name: string } } | null
    const customer = s.sold_to_customer as unknown as { name: string } | null
    return {
      id: s.id,
      serialNumber: s.serial_number,
      productName: product?.name || '-',
      principalName: product?.principal?.name || '-',
      customerName: customer?.name || '-',
      warrantyEnd: s.warranty_end!,
      daysRemaining,
    }
  })

  // Process recent POs
  const recentPOs = (recentPOsResult.data || []).map((po) => {
    const orderDate = new Date(po.po_date)
    const daysSinceOrder = Math.floor(
      (today.getTime() - orderDate.getTime()) / (1000 * 60 * 60 * 24)
    )
    const principal = po.principal as unknown as { name: string } | null
    return {
      id: po.id,
      poNumber: po.po_number,
      principalName: principal?.name || '-',
      amount: po.total_amount,
      expectedDelivery: po.expected_delivery_date,
      status: po.status,
      daysSinceOrder,
    }
  })

  return (
    <DashboardClient
      stats={{
        activePrincipals: principalsResult.count || 0,
        activeProducts: productsResult.count || 0,
        activeCustomers: customersResult.count || 0,
        pendingPOCount,
        pendingPOValue,
        unpaidInvoiceCount,
        unpaidInvoiceBalance,
        inventoryInWarehouse: inventoryResult.count || 0,
        warrantyExpiringSoon: warrantySerials.length,
      }}
      recentPOs={recentPOs}
      agingSummary={agingSummary}
      warrantySerials={warrantySerials}
    />
  )
}
