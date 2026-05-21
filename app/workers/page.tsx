'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, Plus, Mail, Pencil, Trash2, Loader2, X, UserPlus } from 'lucide-react'
import { AppLayout } from '@/components/app-layout'
import { supabase } from '@/lib/supabase'

type Worker = {
  id: string
  full_name: string
  email: string
  created_at: string
  is_active: boolean
}

export default function WorkersPage() {
  const router = useRouter()
  const [workers, setWorkers] = useState<Worker[]>([])
  const [filteredWorkers, setFilteredWorkers] = useState<Worker[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(true)
  const [businessId, setBusinessId] = useState<string>('')

  // Add Worker modal state
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
  })

  useEffect(() => {
    const init = () => {
      const userType = localStorage.getItem('userType')
      const storedBusinessId = localStorage.getItem('businessId')

      if (!userType || userType !== 'boss' || !storedBusinessId) {
        router.push('/login')
        return
      }

      setBusinessId(storedBusinessId)
      fetchWorkers(storedBusinessId)
    }

    init()
  }, [router])

  // Fetch all workers assigned to this business (excluding the boss)
 const fetchWorkers = async (bId: string) => {
  setLoading(true)

  // Step 1: get all active worker assignments for this business
  const { data: assignments, error } = await supabase
    .from('worker_assignments')
    .select('worker_id, is_active, assigned_at')
    .eq('business_id', bId)
    .order('assigned_at', { ascending: false })

  if (error || !assignments || assignments.length === 0) {
    setWorkers([])
    setFilteredWorkers([])
    setLoading(false)
    return
  }

  // Step 2: get user profiles for those worker_ids, filtered to workers only
  const workerIds = assignments.map(a => a.worker_id)

  const { data: usersData } = await supabase
    .from('users')
    .select('id, full_name, email, created_at')
    .in('id', workerIds)
    .eq('user_type', 'worker')

  if (!usersData) {
    setWorkers([])
    setFilteredWorkers([])
    setLoading(false)
    return
  }

  // Step 3: merge assignment status with user data
  const workerList: Worker[] = usersData.map(user => {
    const assignment = assignments.find(a => a.worker_id === user.id)
    return {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      created_at: user.created_at,
      is_active: assignment?.is_active ?? true,
    }
  })

  setWorkers(workerList)
  setFilteredWorkers(workerList)
  setLoading(false)
}
  useEffect(() => {
    const filtered = workers.filter(worker =>
      worker.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      worker.email.toLowerCase().includes(searchTerm.toLowerCase())
    )
    setFilteredWorkers(filtered)
  }, [searchTerm, workers])

  const handleAddWorker = async () => {
    setModalError('')

    if (!form.full_name || !form.email || !form.password || !form.confirm_password) {
      setModalError('All fields are required.')
      return
    }
    if (form.password !== form.confirm_password) {
      setModalError('Passwords do not match.')
      return
    }
    if (form.password.length < 8) {
      setModalError('Password must be at least 8 characters.')
      return
    }

    setModalLoading(true)

    try {
      // Snapshot boss session before creating worker account
      const { data: { session: bossSession } } = await supabase.auth.getSession()
      if (!bossSession) {
        setModalError('Session expired. Please log in again.')
        return
      }

      // Step 1: Create worker auth account
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
      })

      if (authError || !authData.user) {
        setModalError(authError?.message || 'Failed to create worker account.')
        return
      }

      const workerId = authData.user.id

      // Step 2: Restore boss session immediately
      await supabase.auth.setSession({
        access_token: bossSession.access_token,
        refresh_token: bossSession.refresh_token,
      })

      // Step 3: Create worker user profile
      const { error: userError } = await supabase
        .from('users')
        .insert({
          id: workerId,
          email: form.email,
          full_name: form.full_name,
          user_type: 'worker',
          is_active: true,
        })

      if (userError) {
        setModalError('Failed to create worker profile.')
        return
      }

      // Step 4: Assign worker to this business
      const { error: assignmentError } = await supabase
        .from('worker_assignments')
        .insert({
          worker_id: workerId,
          business_id: businessId,
          is_active: true,
        })

      if (assignmentError) {
        setModalError('Failed to assign worker to business.')
        return
      }

      // Step 5: Log activity
      const bossName = localStorage.getItem('fullName') || 'Boss'
      await supabase.from('activity_log').insert({
        business_id: businessId,
        performed_by: localStorage.getItem('userId'),
        worker_name: bossName,
        action: 'Added new worker',
        entity_type: 'worker',
        entity_id: workerId,
        product_name: form.full_name,
      })

      await fetchWorkers(businessId)
      setForm({ full_name: '', email: '', password: '', confirm_password: '' })
      setShowModal(false)

    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setModalLoading(false)
    }
  }

  // Toggle active status on worker_assignments
  const handleToggleStatus = async (workerId: string, currentStatus: boolean) => {
    await supabase
      .from('worker_assignments')
      .update({ is_active: !currentStatus })
      .eq('worker_id', workerId)
      .eq('business_id', businessId)

    // Also update the users table so login check respects it
    await supabase
      .from('users')
      .update({ is_active: !currentStatus })
      .eq('id', workerId)

    await fetchWorkers(businessId)
  }

  // Remove worker from business (keeps auth account, removes assignment)
  const handleDeleteWorker = async (workerId: string) => {
    if (!confirm('Are you sure you want to remove this worker?')) return

    await supabase
      .from('worker_assignments')
      .delete()
      .eq('worker_id', workerId)
      .eq('business_id', businessId)

    await fetchWorkers(businessId)
  }

  const getStatusColor = (isActive: boolean) => {
    return isActive
      ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
      : 'bg-gray-100 text-gray-700 border-gray-300'
  }

  const activeWorkers = workers.filter(w => w.is_active).length

  if (loading) {
    return (
      <AppLayout title="Workers">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Workers">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="font-bold text-4xl text-gray-900 mb-2">Worker Management</h1>
        <p className="text-gray-600">Manage your team and their access</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <p className="text-sm text-gray-600 mb-1">Total Workers</p>
          <h3 className="font-bold text-3xl text-gray-900">{workers.length}</h3>
          <p className="text-xs text-emerald-600 mt-2">Active: {activeWorkers}</p>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <p className="text-sm text-gray-600 mb-1">Inactive Workers</p>
          <h3 className="font-bold text-3xl text-gray-900">{workers.length - activeWorkers}</h3>
          <p className="text-xs text-gray-600 mt-2">Deactivated accounts</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-white font-semibold hover:bg-emerald-600 transition-colors duration-200"
        >
          <Plus className="w-5 h-5" />
          <span>Add Worker</span>
        </button>
      </div>

      {/* Workers Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {workers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <UserPlus className="w-12 h-12 text-gray-300 mb-3" />
            <p className="text-gray-400 text-lg font-medium mb-1">No workers yet</p>
            <p className="text-gray-400 text-sm">Add your first worker so they can start logging stock.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left py-3 px-4 text-gray-700 font-semibold">Name</th>
                  <th className="text-left py-3 px-4 text-gray-700 font-semibold">Email</th>
                  <th className="text-left py-3 px-4 text-gray-700 font-semibold">Date Added</th>
                  <th className="text-left py-3 px-4 text-gray-700 font-semibold">Status</th>
                  <th className="text-left py-3 px-4 text-gray-700 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredWorkers.map((worker) => (
                  <tr
                    key={worker.id}
                    className="border-b border-gray-100 hover:bg-gray-50 transition-colors duration-200"
                  >
                    <td className="py-3 px-4 text-gray-900 font-medium">{worker.full_name}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 text-gray-600 text-xs">
                        <Mail className="w-4 h-4" />
                        {worker.email}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      {new Date(worker.created_at).toLocaleDateString('en-GB')}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(worker.is_active)}`}>
                        {worker.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleToggleStatus(worker.id, worker.is_active)}
                          className="p-1.5 hover:bg-gray-200 rounded-lg transition-colors"
                          title={worker.is_active ? 'Deactivate' : 'Activate'}
                        >
                          <Pencil className="w-4 h-4 text-gray-600" />
                        </button>
                        <button
                          onClick={() => handleDeleteWorker(worker.id)}
                          className="p-1.5 hover:bg-red-100 rounded-lg transition-colors"
                          title="Remove worker"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-gray-200 bg-gray-50 px-4 py-3 text-sm">
          <p className="text-gray-600">Showing {filteredWorkers.length} of {workers.length} workers</p>
        </div>
      </div>

      {/* Add Worker Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">

            {/* Modal Header */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Add New Worker</h2>
                <p className="text-sm text-gray-500 mt-0.5">Create login credentials for your worker</p>
              </div>
              <button
                onClick={() => { setShowModal(false); setModalError('') }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* Error message */}
            {modalError && (
              <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {modalError}
              </div>
            )}

            {/* Form */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ama Kwarteng"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-200 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  placeholder="worker@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-200 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Temporary Password</label>
                <input
                  type="password"
                  placeholder="Min. 6 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-200 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  placeholder="Repeat password"
                  value={form.confirm_password}
                  onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-200 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Info note */}
              <div className="flex gap-2 px-4 py-3 bg-blue-50 border border-blue-100 rounded-lg text-blue-600 text-xs">
                <span>ℹ️</span>
                <span>Share these credentials with your worker. Workers cannot sign up themselves.</span>
              </div>
            </div>

            {/* Footer */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => { setShowModal(false); setModalError('') }}
                className="flex-1 px-4 py-2.5 rounded-lg border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleAddWorker}
                disabled={modalLoading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 text-white font-semibold hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {modalLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                {modalLoading ? 'Creating...' : 'Create Worker'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}