'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Package, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      // Step 1 — Sign in with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError || !authData.user) {
        setError('Invalid email or password')
        return
      }

      const userId = authData.user.id

      // Step 2 — Fetch user profile from users table
      const { data: userProfile, error: profileError } = await supabase
        .from('users')
        .select('user_type, full_name, is_active')
        .eq('id', userId)
        .single()

      if (profileError || !userProfile) {
        setError('Failed to load user profile. Please contact support.')
        return
      }

      if (!userProfile.is_active) {
        setError('Your account has been deactivated. Please contact your boss.')
        return
      }

      // Step 3 — Fetch business_id from worker_assignments
      const { data: assignment, error: assignmentError } = await supabase
        .from('worker_assignments')
        .select('business_id')
        .eq('worker_id', userId)
        .eq('is_active', true)
        .single()

      if (assignmentError || !assignment) {
        setError('No active business assignment found. Please contact your boss.')
        return
      }

      // Step 4 — Persist session identifiers
      localStorage.setItem('userId', userId)
      localStorage.setItem('businessId', assignment.business_id)
      localStorage.setItem('userType', userProfile.user_type)
      localStorage.setItem('fullName', userProfile.full_name)
      localStorage.setItem('email', email)

      // Step 5 — Route based on role
      if (userProfile.user_type === 'boss') {
        router.push('/dashboard')
      } else {
        router.push('/inventory')
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-stretch px-0 relative z-10">
      {/* Left Panel */}
      <div className="hidden md:flex w-7/12 flex-col justify-between p-12 relative">
        <div>
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 rounded-lg" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
              <Package className="w-10 h-10 text-white p-2" />
            </div>
            <h1 className="text-2xl font-bold text-white" style={{ fontFamily: 'Syne' }}>StockPilot</h1>
          </div>

          <h2 className="text-5xl font-bold text-white mb-8 max-w-lg leading-tight" style={{ fontFamily: 'Syne' }}>
            Your stock. Your profit. Always in focus.
          </h2>

          <div className="flex flex-wrap gap-3 mb-12">
            <div className="glass-light px-4 py-2 rounded-full text-sm text-white">
              ₵ Real-time Profits
            </div>
            <div className="glass-light px-4 py-2 rounded-full text-sm text-white">
              📦 Live Stock Alerts
            </div>
            <div className="glass-light px-4 py-2 rounded-full text-sm text-white">
              👷 Worker Monitoring
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-full md:w-5/12 flex items-center justify-center p-8" style={{ background: 'rgba(13, 27, 42, 0.95)' }}>
        <div className="w-full max-w-sm fade-in-up">
          {/* Title */}
          <div className="mb-8">
            <h1 className="font-bold text-3xl text-white mb-2" style={{ fontFamily: 'Syne' }}>Welcome back</h1>
            <p className="text-white/55">Sign in to your StockPilot account</p>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="glass p-6 space-y-4 mb-6">
            {error && (
              <div className="p-4 rounded-lg" style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-white/70 mb-2 uppercase">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="glass-input w-full px-4 py-2 text-white"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-xs font-semibold text-white/70 mb-2 uppercase">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input w-full px-4 py-2 pr-10 text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white/80"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="glass-button w-full py-2 mt-6 disabled:opacity-50"
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Footer */}
          <div className="text-center text-sm text-white/55">
            Are you a boss?{' '}
            <Link href="/signup" className="text-white/80 hover:text-white transition-colors font-semibold">
              Create account →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}