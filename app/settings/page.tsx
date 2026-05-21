'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppLayout } from '@/components/app-layout'
import { Save, Bell, Lock, User } from 'lucide-react'
import { supabase } from '@/lib/supabase'

export default function SettingsPage() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  // Profile state
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const init = async () => {
      const userType = localStorage.getItem('userType')
      const userId = localStorage.getItem('userId')
      const businessId = localStorage.getItem('businessId')

      if (!userType || !userId) {
        router.push('/login')
        return
      }

      setIsAuthenticated(true)

      // Load user profile
      const { data: userData } = await supabase
        .from('users')
        .select('full_name, email')
        .eq('id', userId)
        .single()

      if (userData) {
        setFullName(userData.full_name || '')
        setEmail(userData.email || '')
      }

      // Load business info (boss only)
      if (userType === 'boss' && businessId) {
        const { data: bizData } = await supabase
          .from('businesses')
          .select('business_name, phone')
          .eq('id', businessId)
          .single()

        if (bizData) {
          setBusinessName(bizData.business_name || '')
          setPhone(bizData.phone || '')
        }
      }
    }

    init()
  }, [router])

  const handleSaveProfile = async () => {
    setProfileMsg(null)
    setProfileSaving(true)

    const userId = localStorage.getItem('userId')
    const businessId = localStorage.getItem('businessId')
    const userType = localStorage.getItem('userType')

    if (!userId) return

    try {
      // Update users table
      const { error: userError } = await supabase
        .from('users')
        .update({ full_name: fullName })
        .eq('id', userId)

      if (userError) {
        setProfileMsg({ type: 'error', text: 'Failed to update profile.' })
        return
      }

      // Update business if boss
      if (userType === 'boss' && businessId) {
        const { error: bizError } = await supabase
          .from('businesses')
          .update({ business_name: businessName, phone })
          .eq('id', businessId)

        if (bizError) {
          setProfileMsg({ type: 'error', text: 'Failed to update business details.' })
          return
        }
      }

      // Keep localStorage in sync
      localStorage.setItem('fullName', fullName)

      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' })
    } catch {
      setProfileMsg({ type: 'error', text: 'An unexpected error occurred.' })
    } finally {
      setProfileSaving(false)
    }
  }

  const handleChangePassword = async () => {
    setPasswordMsg(null)

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'All password fields are required.' })
      return
    }

    if (newPassword.length < 8) {
      setPasswordMsg({ type: 'error', text: 'New password must be at least 8 characters.' })
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'New passwords do not match.' })
      return
    }

    setPasswordSaving(true)

    try {
      // Re-authenticate with current password first to verify it
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      })

      if (signInError) {
        setPasswordMsg({ type: 'error', text: 'Current password is incorrect.' })
        return
      }

      // Update to new password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) {
        setPasswordMsg({ type: 'error', text: 'Failed to update password.' })
        return
      }

      setPasswordMsg({ type: 'success', text: 'Password updated successfully.' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch {
      setPasswordMsg({ type: 'error', text: 'An unexpected error occurred.' })
    } finally {
      setPasswordSaving(false)
    }
  }

  if (!isAuthenticated) return null

  const userType = localStorage.getItem('userType')

  return (
    <AppLayout>
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="font-bold text-4xl text-gray-900 mb-2">Settings</h1>
        <p className="text-gray-600">Manage your account and preferences</p>
      </div>

      <div className="space-y-6 max-w-2xl">
        {/* Profile Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-6 pb-6 border-b border-gray-200">
            <User className="w-6 h-6 text-emerald-600" />
            <h2 className="font-bold text-xl text-gray-900">Profile Settings</h2>
          </div>

          {profileMsg && (
            <div
              className="mb-4 px-4 py-3 rounded-lg text-sm"
              style={{
                background: profileMsg.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${profileMsg.type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                color: profileMsg.type === 'success' ? '#10b981' : '#ef4444',
              }}
            >
              {profileMsg.text}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="w-full px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                disabled
                className="w-full px-4 py-2 rounded-lg border border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed"
              />
              <p className="text-xs text-gray-400 mt-1">Email cannot be changed here.</p>
            </div>

            {userType === 'boss' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Business Name</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="My Store"
                    className="w-full px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+233 24 123 4567"
                    className="w-full px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </>
            )}
          </div>

          <button
            onClick={handleSaveProfile}
            disabled={profileSaving}
            className="mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 text-white font-semibold hover:bg-emerald-600 transition-colors duration-200 disabled:opacity-50"
          >
            <Save className="w-5 h-5" />
            {profileSaving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        {/* Notification Settings — UI only, no backend yet */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-6 pb-6 border-b border-gray-200">
            <Bell className="w-6 h-6 text-emerald-600" />
            <h2 className="font-bold text-xl text-gray-900">Notification Preferences</h2>
          </div>

          <div className="space-y-4">
            {[
              { label: 'Email Notifications', desc: 'Receive updates via email', defaultChecked: true },
              { label: 'Low Stock Alerts', desc: 'Alert when inventory runs low', defaultChecked: true },
              { label: 'Daily Summary', desc: 'Get daily business summary', defaultChecked: false },
              { label: 'Weekly Reports', desc: 'Receive weekly performance reports', defaultChecked: true },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">{item.label}</p>
                  <p className="text-sm text-gray-600">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  defaultChecked={item.defaultChecked}
                  className="w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Security Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-3 mb-6 pb-6 border-b border-gray-200">
            <Lock className="w-6 h-6 text-emerald-600" />
            <h2 className="font-bold text-xl text-gray-900">Security</h2>
          </div>

          {passwordMsg && (
            <div
              className="mb-4 px-4 py-3 rounded-lg text-sm"
              style={{
                background: passwordMsg.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${passwordMsg.type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                color: passwordMsg.type === 'success' ? '#10b981' : '#ef4444',
              }}
            >
              {passwordMsg.text}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <button
            onClick={handleChangePassword}
            disabled={passwordSaving}
            className="mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 text-white font-semibold hover:bg-emerald-600 transition-colors duration-200 disabled:opacity-50"
          >
            <Lock className="w-5 h-5" />
            {passwordSaving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </div>
    </AppLayout>
  )
}