'use client'

import { useState } from 'react'
import { Sidebar } from './sidebar'
import { Navbar } from './navbar'

export function AppLayout({ children, title }: { children: React.ReactNode; title?: string }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen relative z-10">
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <Navbar title={title} onMenuClick={() => setMobileOpen(true)} />
      <main className="ml-0 md:ml-60 mt-16 p-6 md:p-8">
        <div className="max-w-7xl">
          {children}
        </div>
      </main>
    </div>
  )
}