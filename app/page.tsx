'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Package, BarChart3, Users, TrendingUp, ArrowRight, MapPin, Shield, Zap } from 'lucide-react'

export default function Home() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    const userType = localStorage.getItem('userType')
    if (userType) {
      setIsAuthenticated(true)
      router.push(userType === 'boss' ? '/dashboard' : '/inventory')
    }
  }, [router])

  if (isAuthenticated) return null

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 50%, #0a1628 100%)' }}>

      {/* Navbar */}
      <nav className="sticky top-0 z-50 px-6 py-4 flex items-center justify-between"
        style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid rgba(255,255,255,0.08)', backdropFilter: 'blur(20px)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <Package className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="font-bold text-white text-base leading-tight" style={{ fontFamily: 'Syne' }}>StockPilot</p>
            <p className="text-xs text-white/40">Nkumbebe Ventures</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login"
            className="px-4 py-2 text-sm font-medium text-white/70 hover:text-white transition-colors">
            Sign In
          </Link>
          <Link href="/login"
            className="px-4 py-2 text-sm font-semibold rounded-lg transition-colors"
            style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981' }}>
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">

        {/* Location badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-8"
          style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <MapPin className="w-4 h-4 text-emerald-400" />
          <span className="text-sm text-emerald-400 font-medium">Winneba Junction, Ghana</span>
        </div>

        <h1 className="text-5xl sm:text-6xl font-bold text-white mb-6 leading-tight" style={{ fontFamily: 'Syne' }}>
          Nkumbebe Ventures
          <span className="block text-emerald-400 mt-2">Stock Management</span>
        </h1>

        <p className="text-lg text-white/60 max-w-2xl mx-auto mb-10">
          A dedicated inventory and sales management system built for Nkumbebe Ventures.
          Track stock, record sales, manage workers and monitor your business — all in one place.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/login"
            className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold text-white transition-all"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            Access Your Dashboard
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Stats bar */}
      <section className="max-w-4xl mx-auto px-6 mb-16">
        <div className="grid grid-cols-3 gap-4">
          {[
            { value: 'Real-time', label: 'Stock Tracking' },
            { value: 'GHS ₵', label: 'Ghana Cedis' },
            { value: '24/7', label: 'Access Anywhere' },
          ].map((stat) => (
            <div key={stat.label} className="text-center p-6 rounded-2xl"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-2xl font-bold text-emerald-400 mb-1" style={{ fontFamily: 'Syne' }}>{stat.value}</p>
              <p className="text-sm text-white/50">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-6 mb-20">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-white mb-3" style={{ fontFamily: 'Syne' }}>
            Everything You Need
          </h2>
          <p className="text-white/50">Built specifically for your business operations</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Package,
              title: 'Inventory Control',
              description: 'Track every product in real-time. Get alerts when stock runs low before it runs out.',
            },
            {
              icon: TrendingUp,
              title: 'Sales Recording',
              description: 'Record sales instantly. Track revenue, profit and payment methods per transaction.',
            },
            {
              icon: BarChart3,
              title: 'Business Reports',
              description: 'Daily and weekly reports showing revenue, profit and your best selling products.',
            },
            {
              icon: Users,
              title: 'Worker Management',
              description: 'Add workers, control their access and monitor all their activity in one place.',
            },
          ].map((feature, idx) => {
            const Icon = feature.icon
            return (
              <div key={idx} className="p-6 rounded-2xl transition-all hover:scale-105"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: 'rgba(16,185,129,0.15)' }}>
                  <Icon className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-base font-bold text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-white/50 leading-relaxed">{feature.description}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Trust section */}
      <section className="max-w-4xl mx-auto px-6 mb-20">
        <div className="p-8 rounded-2xl text-center"
          style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <div className="flex justify-center gap-6 mb-6">
            {[Shield, Zap, BarChart3].map((Icon, idx) => (
              <div key={idx} className="w-12 h-12 rounded-xl flex items-center justify-center"
                style={{ background: 'rgba(16,185,129,0.15)' }}>
                <Icon className="w-6 h-6 text-emerald-400" />
              </div>
            ))}
          </div>
          <h3 className="text-2xl font-bold text-white mb-3" style={{ fontFamily: 'Syne' }}>
            Built for Nkumbebe Ventures
          </h3>
          <p className="text-white/60 max-w-xl mx-auto mb-6">
            Your stock data is secure, your sales are tracked, and your business insights are always just one click away.
          </p>
          <Link href="/login"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-semibold text-white transition-all"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            Sign In to Your System
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
      {/* Footer */}
      <footer className="px-6 py-8 text-center"
        style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="w-6 h-6 rounded-lg flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            <Package className="w-4 h-4 text-white" />
          </div>
          <span className="text-white/60 text-sm font-medium">StockPilot</span>
        </div>
        <p className="text-white/30 text-xs">
          Nkumbebe Ventures · Winneba Junction · {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  )
}
