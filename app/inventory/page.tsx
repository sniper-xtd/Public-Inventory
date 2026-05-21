'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Package, Search, Plus, PlusCircle, Loader2, X } from 'lucide-react'
import { AppLayout } from '@/components/app-layout'
import { supabase } from '@/lib/supabase'

type Category = {
  id: string
  name: string
}

type Product = {
  id: string
  name: string
  category_id: string | null
  category_name: string
  unit: string
  current_stock: number
  restock_level: number
}

export default function WorkerInventoryPage() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [workerName, setWorkerName] = useState('')
  const [businessId, setBusinessId] = useState('')

  const [showAddStockModal, setShowAddStockModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [addStockQty, setAddStockQty] = useState('')
  const [addStockNotes, setAddStockNotes] = useState('')
  const [addStockLoading, setAddStockLoading] = useState(false)
  const [addStockError, setAddStockError] = useState('')

  useEffect(() => {
    const init = async () => {
      const userType = localStorage.getItem('userType')
      const storedBusinessId = localStorage.getItem('businessId')
      const userId = localStorage.getItem('userId')
      const fullName = localStorage.getItem('fullName')

      if (!userType || !storedBusinessId || !userId) {
        router.push('/login')
        return
      }

      if (userType === 'boss') {
        router.push('/dashboard')
        return
      }

      setWorkerName(fullName || 'Worker')
      setBusinessId(storedBusinessId)
      await fetchInventory(storedBusinessId)
      setIsAuthenticated(true)
      setLoading(false)
    }

    init()
  }, [router])

  const fetchInventory = async (bId: string) => {
    const [{ data: productsData }, { data: categoriesData }] = await Promise.all([
      supabase
        .from('products')
        .select(`id, name, category_id, unit, current_stock, restock_level, categories ( name )`)
        .eq('business_id', bId)
        .eq('is_active', true)
        .order('name', { ascending: true }),

      supabase
        .from('categories')
        .select('id, name')
        .eq('business_id', bId)
        .order('name', { ascending: true }),
    ])

    if (productsData) {
      setProducts(
        productsData.map(p => ({
          id: p.id,
          name: p.name,
          category_id: p.category_id,
          category_name: (p.categories as any)?.name || 'Uncategorized',
          unit: p.unit || '—',
          current_stock: p.current_stock,
          restock_level: p.restock_level,
        }))
      )
    }
    if (categoriesData) setCategories(categoriesData)
  }

  const handleOpenAddStock = (product: Product) => {
    setSelectedProduct(product)
    setAddStockQty('')
    setAddStockNotes('')
    setAddStockError('')
    setShowAddStockModal(true)
  }

  const handleAddStock = async () => {
    if (!selectedProduct) return
    setAddStockError('')

    const qty = parseInt(addStockQty)
    if (!addStockQty || isNaN(qty) || qty <= 0) {
      setAddStockError('Please enter a valid quantity greater than 0.')
      return
    }

    setAddStockLoading(true)

    try {
      const userId = localStorage.getItem('userId')!
      const newStock = selectedProduct.current_stock + qty

      const { error: updateError } = await supabase
        .from('products')
        .update({ current_stock: newStock })
        .eq('id', selectedProduct.id)

      if (updateError) {
        setAddStockError('Failed to update stock. Please try again.')
        return
      }

      await supabase.from('stock_movements').insert({
        business_id: businessId,
        product_id: selectedProduct.id,
        performed_by: userId,
        movement_type: 'add',
        quantity_change: qty,
        notes: addStockNotes || null,
      })

      await supabase.from('activity_log').insert({
        business_id: businessId,
        performed_by: userId,
        worker_name: workerName,
        action: 'Added stock',
        entity_type: 'product',
        entity_id: selectedProduct.id,
        product_name: selectedProduct.name,
        details: { quantity_added: qty, new_stock: newStock },
      })

      await fetchInventory(businessId)
      setShowAddStockModal(false)
    } catch (err) {
      setAddStockError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setAddStockLoading(false)
    }
  }

  const getStatus = (stock: number, threshold: number) => {
    if (stock === 0) return 'Out of Stock'
    if (stock < threshold) return 'Low Stock'
    return 'In Stock'
  }

  const getStatusClass = (stock: number, threshold: number) => {
    if (stock === 0) return 'status-out-stock'
    if (stock < threshold) return 'status-low-stock'
    return 'status-in-stock'
  }

  const filteredProducts = products.filter(
    (product) =>
      product.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
      (selectedCategory === 'all' || product.category_id === selectedCategory)
  )

  if (loading) {
    return (
      <AppLayout title="Inventory">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppLayout>
    )
  }

  if (!isAuthenticated) return null

  return (
    <AppLayout title="Inventory">
      <div>
        <h1 className="text-4xl font-bold text-white mb-2" style={{ fontFamily: 'Syne' }}>Stock Management</h1>
        <p className="text-white/55 mb-6">View products and manage your stock levels</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="glass-input w-full pl-10 pr-4 py-2 text-white"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="glass-input px-4 py-2 text-white rounded-lg"
        >
          <option value="all" style={{ background: '#0a0f1e', color: 'white' }}>All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id} style={{ background: '#0a0f1e', color: 'white' }}>
              {cat.name}
            </option>
          ))}
        </select>

        <button
          onClick={() => router.push('/sales')}
          className="glass-button px-6 py-2 flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          <span>Record Sale</span>
        </button>
      </div>

      {/* Products Table */}
      <div className="glass-container rounded-2xl overflow-hidden">
        {products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Package className="w-12 h-12 text-white/20 mb-3" />
            <p className="text-white/40 text-lg font-medium mb-1">No products yet</p>
            <p className="text-white/30 text-sm">Your boss hasn't added any products yet.</p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr style={{ background: 'rgba(255, 255, 255, 0.05)' }} className="border-b border-white/10">
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Product</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Category</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Unit</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Stock Level</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Restock At</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product, index) => (
                <tr
                  key={product.id}
                  className="border-b border-white/5 hover:bg-white/5 transition-colors"
                  style={{ background: index % 2 === 0 ? 'rgba(255, 255, 255, 0.03)' : 'transparent' }}
                >
                  <td className="px-6 py-4 text-sm font-medium text-white">{product.name}</td>
                  <td className="px-6 py-4 text-sm text-white/70">{product.category_name}</td>
                  <td className="px-6 py-4 text-sm text-white/70">{product.unit}</td>
                  <td className="px-6 py-4 text-sm text-white font-semibold">{product.current_stock}</td>
                  <td className="px-6 py-4 text-sm text-white/70">{product.restock_level}</td>
                  <td className="px-6 py-4">
                    <span className={getStatusClass(product.current_stock, product.restock_level)}>
                      {getStatus(product.current_stock, product.restock_level)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleOpenAddStock(product)}
                      className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span className="text-xs">Add Stock</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Stock Modal */}
      {showAddStockModal && selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="glass rounded-2xl w-full max-w-md mx-4 p-6" style={{ border: '1px solid rgba(255,255,255,0.15)' }}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-white">Add Stock</h2>
                <p className="text-sm text-white/50 mt-0.5">{selectedProduct.name}</p>
              </div>
              <button onClick={() => setShowAddStockModal(false)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            {addStockError && (
              <div className="mb-4 px-4 py-3 rounded-lg text-red-400 text-sm" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}>
                {addStockError}
              </div>
            )}

            <div className="space-y-4">
              <div className="p-3 rounded-lg" style={{ background: 'rgba(255,255,255,0.05)' }}>
                <p className="text-xs text-white/50 mb-1">Current Stock</p>
                <p className="text-2xl font-bold text-white">
                  {selectedProduct.current_stock} <span className="text-sm font-normal text-white/50">{selectedProduct.unit}</span>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Quantity to Add</label>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 50"
                  value={addStockQty}
                  onChange={(e) => setAddStockQty(e.target.value)}
                  className="glass-input w-full px-4 py-3 text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Notes (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Supplier delivery"
                  value={addStockNotes}
                  onChange={(e) => setAddStockNotes(e.target.value)}
                  className="glass-input w-full px-4 py-3 text-white"
                />
              </div>

              {addStockQty && parseInt(addStockQty) > 0 && (
                <div className="p-3 rounded-lg" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                  <p className="text-xs text-emerald-400">
                    New stock will be: <span className="font-bold">{selectedProduct.current_stock + parseInt(addStockQty)} {selectedProduct.unit}</span>
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddStockModal(false)}
                className="flex-1 px-4 py-2.5 rounded-lg text-white/70 font-medium transition-colors"
                style={{ border: '1px solid rgba(255,255,255,0.15)' }}
              >
                Cancel
              </button>
              <button
                onClick={handleAddStock}
                disabled={addStockLoading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold transition-colors disabled:opacity-50"
                style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981' }}
              >
                {addStockLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
                {addStockLoading ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}