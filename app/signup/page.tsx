'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Box, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function SignupPage() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    fullName: '',
    businessName: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!formData.fullName || !formData.businessName || !formData.email || !formData.password) {
      setError('Please fill in all fields')
      return
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setIsLoading(true)

    try {
      // Step 1: Create Supabase Auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
      })

      if (authError || !authData.user) {
        setError(authError?.message || 'Failed to create account')
        return
      }

      const userId = authData.user.id

      // Step 2: Explicitly set session so RLS recognises auth.uid() on next inserts
      if (authData.session) {
        await supabase.auth.setSession({
          access_token: authData.session.access_token,
          refresh_token: authData.session.refresh_token,
        })
      }

      // Step 3: Create user profile (RLS allows insert where id = auth.uid())
      const { error: userError } = await supabase
        .from('users')
        .insert({
          id: userId,
          email: formData.email,
          full_name: formData.fullName,
          user_type: 'boss',
          is_active: true,
        })

      if (userError) {
        setError('Failed to create user profile. Please try again.')
        return
      }

      // Step 4: Create business record
      const { data: businessData, error: businessError } = await supabase
        .from('businesses')
        .insert({
          business_name: formData.businessName,
          owner_id: userId,
          currency: 'GHS',
          email: formData.email,
        })
        .select('id')
        .single()

      if (businessError || !businessData) {
        setError('Failed to create business. Please try again.')
        return
      }

      const businessId = businessData.id

      // Step 5: Assign boss to their own business
      const { error: assignmentError } = await supabase
        .from('worker_assignments')
        .insert({
          worker_id: userId,
          business_id: businessId,
          is_active: true,
        })

      if (assignmentError) {
        setError('Failed to complete account setup. Please try again.')
        return
      }

      // Step 6: Persist session identifiers
      localStorage.setItem('userId', userId)
      localStorage.setItem('businessId', businessId)
      localStorage.setItem('userType', 'boss')
      localStorage.setItem('email', formData.email)

      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - 55% */}
      <div className="hidden md:flex w-full md:w-[55%] flex-col justify-center items-center p-8 relative">
        {/* Logo */}
        <div className="absolute top-8 left-8 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
            <Box className="w-6 h-6 text-white" />
          </div>
          <span className="font-display font-bold text-2xl text-white">StockPilot</span>
        </div>

        <div className="max-w-md text-center">
          <h1 className="font-display text-5xl font-bold text-white mb-8 leading-tight">
            Start Growing Your Business Today
          </h1>

          <div className="flex flex-wrap gap-3 justify-center">
            <div className="glass glass-light px-4 py-2 inline-block">
              <span className="text-white text-sm font-medium">📊 Real-time Analytics</span>
            </div>
            <div className="glass glass-light px-4 py-2 inline-block">
              <span className="text-white text-sm font-medium">👥 Manage Workers</span>
            </div>
            <div className="glass glass-light px-4 py-2 inline-block">
              <span className="text-white text-sm font-medium">💰 Track Sales</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - 45% */}
      <div className="w-full md:w-[45%] flex items-center justify-center p-8" style={{ background: 'rgba(13, 27, 42, 0.95)' }}>
        <div className="w-full max-w-sm">
          {/* Mobile Logo */}
          <div className="md:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
              <Box className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-bold text-xl text-white">StockPilot</span>
          </div>

          <h2 className="font-display text-3xl font-bold text-white mb-2">Create Account</h2>
          <p className="text-white text-opacity-55 mb-8">Boss only. Workers are invited by their boss.</p>

          <form onSubmit={handleSignup} className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                <p className="text-sm text-red-400">{error}</p>
              </div>
            )}

            <div>
              <label htmlFor="fullName" className="block text-sm font-medium text-white text-opacity-70 mb-2">
                Full Name
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleChange}
                placeholder="John Doe"
                className="glass-input w-full px-4 py-3"
              />
            </div>

            <div>
              <label htmlFor="businessName" className="block text-sm font-medium text-white text-opacity-70 mb-2">
                Business Name
              </label>
              <input
                id="businessName"
                name="businessName"
                type="text"
                value={formData.businessName}
                onChange={handleChange}
                placeholder="My Retail Store"
                className="glass-input w-full px-4 py-3"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-white text-opacity-70 mb-2">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="boss@example.com"
                className="glass-input w-full px-4 py-3"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-white text-opacity-70 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="glass-input w-full px-4 py-3"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white text-opacity-50 hover:text-opacity-75"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-white text-opacity-70 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="glass-input w-full px-4 py-3"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white text-opacity-50 hover:text-opacity-75"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="glass-button w-full py-3 text-white font-semibold disabled:opacity-50 mt-6"
            >
              {isLoading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-sm text-white text-opacity-55 mt-6">
            Already have an account?{' '}
            <Link href="/login" className="text-white hover:text-emerald-400 font-medium transition-colors">
              Sign in →
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}