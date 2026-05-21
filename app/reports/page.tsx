'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Download, ChevronLeft, ChevronRight, Loader2, FileText } from 'lucide-react'
import { AppLayout } from '@/components/app-layout'
import { supabase } from '@/lib/supabase'

type DailyRow = {
  product_name: string
  quantity_sold: number
  unit_price: number
  cost_price: number
  line_total: number
  profit: number
}

type WeeklyRow = {
  day: string
  transactions: number
  revenue: number
  profit: number
  items_sold: number
}

export default function ReportsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('daily')
  const [businessId, setBusinessId] = useState('')
  const [businessName, setBusinessName] = useState('Nkumbebe Ventures')

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0])
  const [dailyData, setDailyData] = useState<DailyRow[]>([])
  const [dailyKpis, setDailyKpis] = useState({ transactions: 0, revenue: 0, profit: 0, itemsSold: 0 })

  const [weekOffset, setWeekOffset] = useState(0)
  const [weeklyData, setWeeklyData] = useState<WeeklyRow[]>([])
  const [weeklyKpis, setWeeklyKpis] = useState({ transactions: 0, revenue: 0, profit: 0, bestProduct: '-' })
  const [weekLabel, setWeekLabel] = useState('')

  useEffect(() => {
    const init = async () => {
      const userType = localStorage.getItem('userType')
      const storedBusinessId = localStorage.getItem('businessId')

      if (!userType || userType !== 'boss' || !storedBusinessId) {
        router.push('/login')
        return
      }

      setBusinessId(storedBusinessId)

      const { data } = await supabase
        .from('businesses')
        .select('business_name')
        .eq('id', storedBusinessId)
        .single()

      if (data?.business_name) setBusinessName(data.business_name)

      setLoading(false)
    }
    init()
  }, [router])

  useEffect(() => {
    if (!businessId || activeTab !== 'daily') return

    const fetchDaily = async () => {
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('id, total_revenue, total_profit, quantity_items')
        .eq('business_id', businessId)
        .eq('sale_date', selectedDate)

      if (salesError || !salesData || salesData.length === 0) {
        setDailyData([])
        setDailyKpis({ transactions: 0, revenue: 0, profit: 0, itemsSold: 0 })
        return
      }

      const saleIds = salesData.map(s => s.id)

      const { data: itemsData, error: itemsError } = await supabase
        .from('sale_items')
        .select(`quantity, unit_price, cost_price, line_total, products ( name )`)
        .in('sale_id', saleIds)

      if (itemsError || !itemsData) return

      const rows: DailyRow[] = itemsData.map((item: any) => ({
        product_name: item.products?.name || 'Unknown',
        quantity_sold: item.quantity,
        unit_price: item.unit_price,
        cost_price: item.cost_price,
        line_total: item.line_total,
        profit: item.line_total - (item.cost_price * item.quantity),
      }))

      const revenue = salesData.reduce((sum, s) => sum + (s.total_revenue || 0), 0)
      const profit = salesData.reduce((sum, s) => sum + (s.total_profit || 0), 0)
      const itemsSold = salesData.reduce((sum, s) => sum + (s.quantity_items || 0), 0)

      setDailyData(rows)
      setDailyKpis({ transactions: salesData.length, revenue, profit, itemsSold })
    }

    fetchDaily()
  }, [businessId, selectedDate, activeTab])

  useEffect(() => {
    if (!businessId || activeTab !== 'weekly') return

    const fetchWeekly = async () => {
      const now = new Date()
      const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1
      const monday = new Date(now)
      monday.setDate(now.getDate() - dayOfWeek + weekOffset * 7)
      monday.setHours(0, 0, 0, 0)
      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      sunday.setHours(23, 59, 59, 999)

      const mondayDate = monday.toISOString().split('T')[0]
      const sundayDate = sunday.toISOString().split('T')[0]

      const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
      setWeekLabel(`${fmt(monday)} – ${fmt(sunday)}`)

      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('id, total_revenue, total_profit, quantity_items, sale_date')
        .eq('business_id', businessId)
        .gte('sale_date', mondayDate)
        .lte('sale_date', sundayDate)

      if (salesError || !salesData) return

      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
      const grouped: Record<string, { transactions: number; revenue: number; profit: number; items: number }> = {}
      days.forEach(d => { grouped[d] = { transactions: 0, revenue: 0, profit: 0, items: 0 } })

      salesData.forEach(s => {
        const date = new Date(s.sale_date)
        const dayIdx = date.getDay() === 0 ? 6 : date.getDay() - 1
        const dayName = days[dayIdx]
        grouped[dayName].transactions += 1
        grouped[dayName].revenue += s.total_revenue || 0
        grouped[dayName].profit += s.total_profit || 0
        grouped[dayName].items += s.quantity_items || 0
      })

      const rows: WeeklyRow[] = days.map(d => ({
        day: d,
        transactions: grouped[d].transactions,
        revenue: grouped[d].revenue,
        profit: grouped[d].profit,
        items_sold: grouped[d].items,
      }))

      let bestProduct = '-'
      if (salesData.length > 0) {
        const saleIds = salesData.map(s => s.id)
        const { data: itemsData } = await supabase
          .from('sale_items')
          .select('quantity, products(name)')
          .in('sale_id', saleIds)

        if (itemsData) {
          const productTotals: Record<string, number> = {}
          itemsData.forEach((item: any) => {
            const name = item.products?.name || 'Unknown'
            productTotals[name] = (productTotals[name] || 0) + item.quantity
          })
          bestProduct = Object.entries(productTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || '-'
        }
      }

      const totalRevenue = salesData.reduce((sum, s) => sum + (s.total_revenue || 0), 0)
      const totalProfit = salesData.reduce((sum, s) => sum + (s.total_profit || 0), 0)

      setWeeklyData(rows)
      setWeeklyKpis({ transactions: salesData.length, revenue: totalRevenue, profit: totalProfit, bestProduct })
    }

    fetchWeekly()
  }, [businessId, weekOffset, activeTab])

  // ── CSV Export ───────────────────────────────────────────────────────────────
  const exportCSV = () => {
    let csvContent = ''
    let filename = ''

    if (activeTab === 'daily') {
      if (dailyData.length === 0) return
      filename = `${businessName}_daily_${selectedDate}.csv`
      const headers = ['Product', 'Quantity Sold', 'Unit Price (GHS)', 'Line Total (GHS)', 'Profit (GHS)']
      const rows = dailyData.map(r => [
        `"${r.product_name}"`,
        r.quantity_sold,
        r.unit_price.toFixed(2),
        r.line_total.toFixed(2),
        r.profit.toFixed(2),
      ])
      rows.push([])
      rows.push(['"SUMMARY"', '', '', '', ''])
      rows.push(['"Total Transactions"', dailyKpis.transactions, '', '', ''])
      rows.push(['"Total Revenue (GHS)"', '', '', dailyKpis.revenue.toFixed(2), ''])
      rows.push(['"Total Profit (GHS)"', '', '', '', dailyKpis.profit.toFixed(2)])
      rows.push(['"Items Sold"', dailyKpis.itemsSold, '', '', ''])
      csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    } else {
      if (weeklyData.every(r => r.transactions === 0)) return
      filename = `${businessName}_weekly_${weekLabel.replace(/[^a-zA-Z0-9]/g, '_')}.csv`
      const headers = ['Day', 'Transactions', 'Revenue (GHS)', 'Profit (GHS)', 'Items Sold']
      const rows = weeklyData.map(r => [
        `"${r.day}"`,
        r.transactions,
        r.revenue.toFixed(2),
        r.profit.toFixed(2),
        r.items_sold,
      ])
      rows.push([])
      rows.push(['"TOTALS"', weeklyKpis.transactions, weeklyKpis.revenue.toFixed(2), weeklyKpis.profit.toFixed(2), ''])
      rows.push(['"Best Selling Product"', `"${weeklyKpis.bestProduct}"`, '', '', ''])
      csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  // ── PDF Export via browser print ─────────────────────────────────────────────
  const exportPDF = () => {
    window.print()
  }

  const noDaily = dailyData.length === 0
  const noWeekly = weeklyData.every(d => d.transactions === 0)

  if (loading) {
    return (
      <AppLayout title="Reports">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Reports">

      {/* ── Print-only header (hidden on screen) ── */}
      <div className="print-header" style={{ display: 'none' }}>
        <div className="print-header-top">
          <div>
            <div className="print-business-name">{businessName.toUpperCase()}</div>
            <div className="print-report-title">
              {activeTab === 'daily'
                ? `Daily Sales Report — ${selectedDate}`
                : `Weekly Sales Report — ${weekLabel}`}
            </div>
          </div>
          <div className="print-meta">
            <div>Generated: {new Date().toLocaleDateString('en-GH', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
            <div>StockPilot · Powered by Nkansah Tech</div>
          </div>
        </div>
        <div className="print-gold-bar" />
      </div>

      {/* ── Print-only KPI grid ── */}
      <div className="print-kpi-grid" style={{ display: 'none' }}>
        {activeTab === 'daily' ? (
          <>
            {[
              { label: 'Transactions', value: dailyKpis.transactions.toString() },
              { label: 'Total Revenue', value: `GHS ${dailyKpis.revenue.toLocaleString()}` },
              { label: 'Total Profit', value: `GHS ${dailyKpis.profit.toLocaleString()}` },
              { label: 'Items Sold', value: dailyKpis.itemsSold.toString() },
            ].map(k => (
              <div key={k.label} className="print-kpi-card">
                <div className="print-kpi-label">{k.label}</div>
                <div className="print-kpi-value">{k.value}</div>
              </div>
            ))}
          </>
        ) : (
          <>
            {[
              { label: 'Transactions', value: weeklyKpis.transactions.toString() },
              { label: 'Weekly Revenue', value: `GHS ${weeklyKpis.revenue.toLocaleString()}` },
              { label: 'Weekly Profit', value: `GHS ${weeklyKpis.profit.toLocaleString()}` },
              { label: 'Best Product', value: weeklyKpis.bestProduct },
            ].map(k => (
              <div key={k.label} className="print-kpi-card">
                <div className="print-kpi-label">{k.label}</div>
                <div className="print-kpi-value">{k.value}</div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* ── Screen UI ── */}
      <div className="screen-only">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2" style={{ fontFamily: 'Syne' }}>Business Reports</h1>
          <p className="text-white/55 mb-6">Daily and weekly sales analytics</p>
        </div>

        <div className="glass-light px-1 py-1 rounded-full inline-flex gap-1 mb-6">
          {['daily', 'weekly'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-2 rounded-full text-sm font-semibold transition-all ${
                activeTab === tab
                  ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white'
                  : 'text-white/60 hover:text-white/80'
              }`}
            >
              {tab === 'daily' ? 'Daily Report' : 'Weekly Report'}
            </button>
          ))}
        </div>
      </div>

      {/* Daily Report */}
      {activeTab === 'daily' && (
        <div className="space-y-6">
          <div className="screen-only flex flex-wrap gap-3 items-center">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="glass-input px-4 py-2 text-white"
            />
            <button
              onClick={exportPDF}
              disabled={noDaily}
              className="glass-button-ghost px-4 py-2 flex items-center gap-2 disabled:opacity-40"
            >
              <FileText className="w-4 h-4" />Export PDF
            </button>
            <button
              onClick={exportCSV}
              disabled={noDaily}
              className="glass-button-ghost px-4 py-2 flex items-center gap-2 disabled:opacity-40"
            >
              <Download className="w-4 h-4" />Export CSV
            </button>
          </div>

          <div className="screen-only grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Transactions', value: dailyKpis.transactions.toString() },
              { label: 'Total Revenue', value: `₵${dailyKpis.revenue.toLocaleString()}` },
              { label: 'Total Profit', value: `₵${dailyKpis.profit.toLocaleString()}` },
              { label: 'Items Sold', value: dailyKpis.itemsSold.toString() },
            ].map((kpi) => (
              <div key={kpi.label} className="glass p-6 rounded-2xl">
                <p className="text-white/55 text-sm mb-1">{kpi.label}</p>
                <h3 className="text-3xl font-bold text-white mb-2" style={{ fontFamily: 'Syne' }}>{kpi.value}</h3>
              </div>
            ))}
          </div>

          <div className="glass-container rounded-2xl overflow-hidden">
            {noDaily ? (
              <div className="screen-only flex flex-col items-center justify-center py-16">
                <p className="text-white/40 text-lg font-medium">No sales recorded for this date</p>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ background: 'rgba(255, 255, 255, 0.05)' }} className="border-b border-white/10">
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Product</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Qty</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Unit Price ₵</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Line Total ₵</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Profit ₵</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyData.map((row, idx) => (
                    <tr key={idx} className="border-b border-white/5"
                      style={{ background: idx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent' }}>
                      <td className="px-6 py-4 text-sm font-medium text-white">{row.product_name}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{row.quantity_sold}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{row.unit_price.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{row.line_total.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-emerald-400 print-profit">{row.profit.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Weekly Report */}
      {activeTab === 'weekly' && (
        <div className="space-y-6">
          <div className="screen-only flex flex-wrap gap-3 items-center">
            <div className="flex items-center gap-2">
              <button onClick={() => setWeekOffset(w => w - 1)} className="glass-button-ghost p-2 rounded-lg">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-white/70 text-sm min-w-36 text-center">{weekLabel}</span>
              <button onClick={() => setWeekOffset(w => w + 1)} className="glass-button-ghost p-2 rounded-lg">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={exportPDF}
              disabled={noWeekly}
              className="glass-button-ghost px-4 py-2 flex items-center gap-2 disabled:opacity-40 ml-auto"
            >
              <FileText className="w-4 h-4" />Export PDF
            </button>
            <button
              onClick={exportCSV}
              disabled={noWeekly}
              className="glass-button-ghost px-4 py-2 flex items-center gap-2 disabled:opacity-40"
            >
              <Download className="w-4 h-4" />Export CSV
            </button>
          </div>

          <div className="screen-only grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Transactions', value: weeklyKpis.transactions.toString() },
              { label: 'Weekly Revenue', value: `₵${weeklyKpis.revenue.toLocaleString()}` },
              { label: 'Weekly Profit', value: `₵${weeklyKpis.profit.toLocaleString()}` },
              { label: 'Best Selling Product', value: weeklyKpis.bestProduct },
            ].map((kpi) => (
              <div key={kpi.label} className="glass p-6 rounded-2xl">
                <p className="text-white/55 text-sm mb-1">{kpi.label}</p>
                <h3 className="text-3xl font-bold text-white mb-2" style={{ fontFamily: 'Syne' }}>{kpi.value}</h3>
              </div>
            ))}
          </div>

          <div className="glass-container rounded-2xl overflow-hidden">
            {noWeekly ? (
              <div className="screen-only flex flex-col items-center justify-center py-16">
                <p className="text-white/40 text-lg font-medium">No sales recorded for this week</p>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ background: 'rgba(255, 255, 255, 0.05)' }} className="border-b border-white/10">
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Day</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Transactions</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Revenue ₵</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Profit ₵</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Items Sold</th>
                  </tr>
                </thead>
                <tbody>
                  {weeklyData.map((row, idx) => (
                    <tr key={idx} className="border-b border-white/5"
                      style={{ background: idx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent' }}>
                      <td className="px-6 py-4 text-sm font-medium text-white">{row.day}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{row.transactions}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{row.revenue.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-emerald-400 print-profit">{row.profit.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{row.items_sold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </AppLayout>
  )
}
