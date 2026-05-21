'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppLayout } from '@/components/app-layout'
import { Package, ShoppingCart, TrendingUp, AlertTriangle, Loader } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Stats {
  totalProducts: number
  salesToday: number
  weeklyRevenue: number
  lowStockCount: number
}

interface Activity {
  id: string
  worker: string
  action: string
  product: string
  time: string
}

interface LowStockItem {
  product: string
  current: number
  needed: number
}

export default function DashboardPage() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [stats, setStats] = useState<Stats>({
    totalProducts: 0,
    salesToday: 0,
    weeklyRevenue: 0,
    lowStockCount: 0,
  })
  const [activityFeed, setActivityFeed] = useState<Activity[]>([])
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    const checkAuth = () => {
      const userType = localStorage.getItem('userType')
      const businessId = localStorage.getItem('businessId')

      if (!userType || userType !== 'boss' || !businessId) {
        router.push('/login')
        return
      }

      setIsAuthenticated(true)
      fetchDashboardData(businessId)
    }

    checkAuth()
  }, [router])

const fetchDashboardData = async (businessId: string) => {
  try {
    setIsLoading(true)
    setError('')

    const today = new Date().toISOString().split('T')[0]
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

    const [
      { count: productCount },
      { data: todaySales },
      { data: weeklySales },
      { data: allProducts },
      { data: activity },
    ] = await Promise.all([
      supabase
        .from('products')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', businessId)
        .eq('is_active', true),

      supabase
        .from('sales')
        .select('total_revenue')
        .eq('business_id', businessId)
        .gte('sale_date', today),

      supabase
        .from('sales')
        .select('total_revenue')
        .eq('business_id', businessId)
        .gte('sale_date', sevenDaysAgo),

      // Fetch all active products then filter in JS — column vs column not supported in Supabase client
      supabase
        .from('products')
        .select('name, current_stock, restock_level')
        .eq('business_id', businessId)
        .eq('is_active', true),

      supabase
        .from('activity_log')
        .select('id, worker_name, action, product_name, created_at')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false })
        .limit(5),
    ])

    const salesToday = todaySales?.reduce((sum, s) => sum + (s.total_revenue || 0), 0) ?? 0
    const weeklyRevenue = weeklySales?.reduce((sum, s) => sum + (s.total_revenue || 0), 0) ?? 0
    const lowStock = (allProducts || []).filter(p => p.current_stock < p.restock_level)

    setStats({
      totalProducts: productCount || 0,
      salesToday,
      weeklyRevenue,
      lowStockCount: lowStock.length,
    })

    setLowStockItems(
      lowStock.map(item => ({
        product: item.name,
        current: item.current_stock,
        needed: item.restock_level,
      }))
    )

    setActivityFeed(
      (activity || []).map(a => ({
        id: a.id,
        worker: a.worker_name,
        action: a.action,
        product: a.product_name || '',
        time: new Date(a.created_at).toLocaleString('en-GH', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      }))
    )
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
  } finally {
    setIsLoading(false)
  }
}

  if (!isAuthenticated) return null

  const statCards = [
    { icon: Package, label: 'Total Products', value: stats.totalProducts.toString(), change: '+12', type: 'success' },
    { icon: ShoppingCart, label: 'Sales Today', value: `₵${stats.salesToday.toLocaleString()}`, change: '+8%', type: 'success' },
    { icon: TrendingUp, label: 'Weekly Revenue', value: `₵${stats.weeklyRevenue.toLocaleString()}`, change: '+24%', type: 'success' },
    { icon: AlertTriangle, label: 'Low Stock Alerts', value: stats.lowStockCount.toString(), change: 'Critical', type: 'danger' },
  ]

  return (
    <AppLayout title="Dashboard">
      {error && (
        <div className="mb-6 p-4 rounded-lg" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center h-96">
          <Loader className="w-8 h-8 text-emerald-400 animate-spin" />
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {statCards.map((stat, idx) => {
              const Icon = stat.icon
              return (
                <div key={idx} className="glass p-6 rounded-2xl" style={{ background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <p className="text-white/60 text-sm mb-1">{stat.label}</p>
                      <p className="text-3xl font-bold text-white">{stat.value}</p>
                    </div>
                    <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ background: 'rgba(16, 185, 129, 0.1)' }}>
                      <Icon className="w-6 h-6 text-emerald-400" />
                    </div>
                  </div>
                  <p className={`text-xs ${stat.type === 'success' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {stat.change}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Low Stock & Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Low Stock Items */}
            <div className="lg:col-span-1 glass p-6 rounded-2xl" style={{ background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
              <h3 className="text-lg font-bold text-white mb-4">Low Stock Alerts</h3>
              <div className="space-y-3">
                {lowStockItems.length === 0 ? (
                  <p className="text-white/50 text-sm">All items are well-stocked</p>
                ) : (
                  lowStockItems.map((item, idx) => (
                    <div key={idx} className="p-3 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
                      <p className="text-white text-sm font-medium">{item.product}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex-1 h-2 rounded-full" style={{ background: 'rgba(255, 255, 255, 0.1)' }}>
                          <div
                            className="h-2 rounded-full"
                            style={{
                              width: `${Math.min((item.current / item.needed) * 100, 100)}%`,
                              background: item.current < item.needed / 2 ? '#ef4444' : '#f59e0b',
                            }}
                          />
                        </div>
                        <span className="text-xs text-white/60">{item.current}/{item.needed}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Activity Feed */}
            <div className="lg:col-span-2 glass p-6 rounded-2xl" style={{ background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.15)' }}>
              <h3 className="text-lg font-bold text-white mb-4">Recent Activity</h3>
              <div className="space-y-3">
                {activityFeed.length === 0 ? (
                  <p className="text-white/50 text-sm">No recent activity</p>
                ) : (
                  activityFeed.map((activity) => (
                    <div key={activity.id} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: '#10b981' }} />
                      <div className="flex-1">
                        <p className="text-white text-sm">
                          <span className="font-medium">{activity.worker}</span>
                          {' '}{activity.action}
                          {activity.product && (
                            <span className="text-white/70"> · {activity.product}</span>
                          )}
                        </p>
                        <p className="text-xs text-white/50">{activity.time}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </AppLayout>
  )
}