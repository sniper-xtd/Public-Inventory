'use client'

import { Menu, Bell, Settings, X, AlertTriangle, Package } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

interface NavbarProps {
  title?: string
  onMenuClick: () => void
}

type LowStockItem = {
  id: string
  name: string
  current_stock: number
  restock_level: number
  unit: string | null
}

export function Navbar({ title, onMenuClick }: NavbarProps) {
  const router = useRouter()
  const [showNotifications, setShowNotifications] = useState(false)
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([])
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotifications(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Fetch low stock on mount
  useEffect(() => {
    const businessId = localStorage.getItem('businessId')
    if (!businessId) return
    fetchLowStock(businessId)
  }, [])

  const fetchLowStock = async (businessId: string) => {
    setLoading(true)
    const { data } = await supabase
      .from('products')
      .select('id, name, current_stock, restock_level, unit')
      .eq('business_id', businessId)
      .eq('is_active', true)

    if (data) {
      setLowStockItems(data.filter(p => p.current_stock < p.restock_level))
    }
    setLoading(false)
  }

  const handleBellClick = () => {
    const businessId = localStorage.getItem('businessId')
    if (businessId) fetchLowStock(businessId)
    setShowNotifications(prev => !prev)
  }

  const badgeCount = lowStockItems.length

  return (
    <header
      className="fixed top-0 right-0 left-0 md:left-60 h-16 z-30 flex items-center justify-between px-6"
      style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)' }}
    >
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="md:hidden p-2 hover:bg-white/10 rounded-lg transition-colors"
        >
          <Menu className="w-5 h-5 text-white/70" />
        </button>
        <h2 className="font-bold text-white text-lg" style={{ fontFamily: 'Syne' }}>{title}</h2>
      </div>

      <div className="flex items-center gap-2">
        {/* Bell with dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={handleBellClick}
            className="relative p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <Bell className="w-5 h-5 text-white/70" />
            {badgeCount > 0 && (
              <span
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-white font-bold"
                style={{ background: '#ef4444', fontSize: '10px' }}
              >
                {badgeCount > 9 ? '9+' : badgeCount}
              </span>
            )}
          </button>

          {/* Dropdown */}
          {showNotifications && (
            <div
              className="absolute right-0 top-12 w-80 rounded-2xl shadow-2xl z-50 overflow-hidden"
              style={{ background: 'rgba(13,27,42,0.98)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(20px)' }}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span className="text-sm font-semibold text-white">Stock Alerts</span>
                  {badgeCount > 0 && (
                    <span className="text-xs px-2 py-0.5 rounded-full text-amber-400 font-medium"
                      style={{ background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.2)' }}>
                      {badgeCount} item{badgeCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4 text-white/50" />
                </button>
              </div>

              {/* Content */}
              <div className="max-h-80 overflow-y-auto">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : lowStockItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center px-4">
                    <Package className="w-8 h-8 text-white/20 mb-2" />
                    <p className="text-white/50 text-sm font-medium">All items well stocked</p>
                    <p className="text-white/30 text-xs mt-1">No alerts at this time</p>
                  </div>
                ) : (
                  <div className="p-2 space-y-1">
                    {lowStockItems.map(item => {
                      const isOut = item.current_stock === 0
                      const pct = Math.min((item.current_stock / item.restock_level) * 100, 100)
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl"
                          style={{ background: 'rgba(255,255,255,0.05)' }}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <p className="text-sm font-medium text-white leading-tight">{item.name}</p>
                            <span
                              className="text-xs px-2 py-0.5 rounded-full ml-2 flex-shrink-0"
                              style={{
                                background: isOut ? 'rgba(239,68,68,0.15)' : 'rgba(251,191,36,0.15)',
                                color: isOut ? '#ef4444' : '#f59e0b',
                                border: `1px solid ${isOut ? 'rgba(239,68,68,0.3)' : 'rgba(251,191,36,0.3)'}`,
                              }}
                            >
                              {isOut ? 'Out of Stock' : 'Low Stock'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.1)' }}>
                              <div
                                className="h-1.5 rounded-full transition-all"
                                style={{
                                  width: `${pct}%`,
                                  background: isOut ? '#ef4444' : '#f59e0b',
                                }}
                              />
                            </div>
                            <span className="text-xs text-white/50 flex-shrink-0">
                              {item.current_stock}/{item.restock_level} {item.unit || 'units'}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              {lowStockItems.length > 0 && (
                <div className="px-4 py-3 border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
                  <button
                    onClick={() => { router.push('/products'); setShowNotifications(false) }}
                    className="w-full text-center text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors py-1"
                  >
                    View all products →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          onClick={() => router.push('/settings')}
          className="p-2 hover:bg-white/10 rounded-lg transition-colors"
        >
          <Settings className="w-5 h-5 text-white/70" />
        </button>
      </div>
    </header>
  )
}