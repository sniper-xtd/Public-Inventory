'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, Package, ShoppingCart, BarChart2, Users, Settings, LogOut, Box, X } from 'lucide-react'
import { useState, useEffect } from 'react'

interface SidebarProps {
  mobileOpen: boolean
  onMobileClose: () => void
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [userType, setUserType] = useState<'boss' | 'worker' | null>(null)
  const [userName, setUserName] = useState('')

  useEffect(() => {
    const type = localStorage.getItem('userType') as 'boss' | 'worker' | null
    const name = localStorage.getItem('email') || 'User'
    setUserType(type)
    setUserName(name)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('userType')
    localStorage.removeItem('email')
    localStorage.removeItem('userId')
    localStorage.removeItem('businessId')
    localStorage.removeItem('fullName')
    router.push('/login')
  }

  const bossNavItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/products', label: 'Products', icon: Package },
    { href: '/reports', label: 'Reports', icon: BarChart2 },
       { href: '/sales', label: 'Record Sale', icon: ShoppingCart },
 { href: '/workers', label: 'Workers', icon: Users },
    { href: '/settings', label: 'Settings', icon: Settings },
  ]

  const workerNavItems = [
    { href: '/inventory', label: 'Inventory', icon: Package },
    { href: '/products', label: 'Products', icon: Package },
    { href: '/sales', label: 'Record Sale', icon: ShoppingCart },
    { href: '/settings', label: 'Settings', icon: Settings },
  ]

  const navItems = userType === 'boss' ? bossNavItems : workerNavItems

  const sidebarContent = (
    <aside
      className="flex flex-col h-full w-60"
      style={{ background: 'rgba(255, 255, 255, 0.05)', borderRight: '1px solid rgba(255, 255, 255, 0.1)' }}
    >
      {/* Header */}
      <div className="p-6 border-b flex items-center justify-between" style={{ borderColor: 'rgba(255, 255, 255, 0.1)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <Box className="w-10 h-10 text-white p-2" />
          </div>
          <div>
            <h1 className="font-bold text-white text-lg">StockPilot</h1>
            <p className="text-xs text-white/55">Inventory Management</p>
          </div>
        </div>
        {/* Close button — mobile only */}
        <button
          onClick={onMobileClose}
          className="md:hidden p-1.5 hover:bg-white/10 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-white/60" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-6 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onMobileClose}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                isActive ? 'text-white border-l-3' : 'text-white/70 hover:text-white/90'
              }`}
              style={isActive ? { background: 'rgba(16, 185, 129, 0.15)', borderLeftColor: '#10b981' } : {}}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm font-medium">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 space-y-3 border-t" style={{ borderColor: 'rgba(255, 255, 255, 0.1)' }}>
        <div className="px-3 py-2 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white text-xs font-bold mb-1">
            {userName.charAt(0).toUpperCase()}
          </div>
          <p className="text-sm font-medium text-white truncate">{userName}</p>
          <span className={`text-xs px-2 py-1 rounded-full inline-block mt-1 ${
            userType === 'boss' ? 'text-emerald-300' : 'text-white/60'
          }`}>
            {userType === 'boss' ? 'Boss' : 'Worker'}
          </span>
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-white/70 hover:text-white/90 hover:bg-white/10 transition-all text-sm"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  )

  return (
    <>
      {/* Desktop sidebar — always visible */}
      <div className="hidden md:block fixed left-0 top-0 h-screen w-60 z-40">
        {sidebarContent}
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
            onClick={onMobileClose}
          />
          {/* Drawer */}
          <div className="fixed left-0 top-0 h-screen w-60 z-50 md:hidden">
            {sidebarContent}
          </div>
        </>
      )}
    </>
  )
}
