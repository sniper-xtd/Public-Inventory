'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Package, BarChart3, Users, TrendingUp, ArrowRight, Shield, Zap, CheckCircle } from 'lucide-react'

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
            <p className="text-xs text-white/40">by Nkansah Tech</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login"
            className="px-4 py-2 text-sm font-medium text-white/70 hover:text-white transition-colors">
            Sign In
          </Link>
          <Link href="/signup"
            className="px-4 py-2 text-sm font-semibold rounded-lg transition-colors"
            style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981' }}>
            Get Started Free
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">

        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-8"
          style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-sm text-emerald-400 font-medium">Built in Ghana, Built for Ghana</span>
        </div>

        <h1 className="text-5xl sm:text-6xl font-bold text-white mb-6 leading-tight" style={{ fontFamily: 'Syne' }}>
          Manage Your Stock.
          <span className="block text-emerald-400 mt-2">Grow Your Business.</span>
        </h1>

        <p className="text-lg text-white/60 max-w-2xl mx-auto mb-10">
          StockPilot is an inventory and sales management system built for Ghanaian businesses.
          Track stock, record sales, manage workers and monitor your business — all in one place.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/signup"
            className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold text-white transition-all"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            Start for Free
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link href="/login"
            className="flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold transition-all"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.8)' }}>
            Sign In
          </Link>
        </div>

        {/* Social proof */}
        <p className="text-white/30 text-sm mt-6">
          No credit card required · Set up in minutes · Ghana Cedis (₵) supported
        </p>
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
          <p className="text-white/50">One system to run your entire business operation</p>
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

      {/* Pricing / CTA section */}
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
            Ready to Take Control of Your Stock?
          </h3>
          <p className="text-white/60 max-w-xl mx-auto mb-6">
            Join businesses across Ghana using StockPilot to track inventory, record sales and grow with confidence.
          </p>

          {/* Checklist */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
            {[
              'Free to get started',
              'No monthly fees',
              'Ghana Cedis supported',
            ].map(item => (
              <div key={item} className="flex items-center gap-2 justify-center">
                <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span className="text-sm text-white/70">{item}</span>
              </div>
            ))}
          </div>

          <Link href="/signup"
            className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-semibold text-white transition-all"
            style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
            Create Your Free Account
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
        <p className="text-white/30 text-xs mb-1">
          Built in Ghana, Built for Ghana
        </p>
        <p className="text-white/20 text-xs">
          © {new Date().getFullYear()} Nkansah Tech · All rights reserved
        </p>
      </footer>
    </div>
  )
}
