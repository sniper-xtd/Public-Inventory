'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search, Plus, Trash2, Loader2, ShoppingCart, CheckCircle, ChevronDown
} from 'lucide-react'
import { AppLayout } from '@/components/app-layout'
import { supabase } from '@/lib/supabase'

type Product = {
  id: string
  name: string
  selling_price: number
  cost_price: number
  current_stock: number
  unit: string | null
  category_name: string
}

type CartItem = {
  product: Product
  quantity: number
}

type RecentSale = {
  id: string
  customer_name: string | null
  total_revenue: number
  total_profit: number
  quantity_items: number
  payment_method: string
  sale_date: string
  created_at: string
}

export default function SalesPage() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [businessId, setBusinessId] = useState('')
  const [userId, setUserId] = useState('')
  const [workerName, setWorkerName] = useState('')

  const [products, setProducts] = useState<Product[]>([])
  const [productSearch, setProductSearch] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [customerName, setCustomerName] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [showSuccess, setShowSuccess] = useState(false)
  const [lastSaleTotal, setLastSaleTotal] = useState(0)
  const [recentSales, setRecentSales] = useState<RecentSale[]>([])
  const [recentLoading, setRecentLoading] = useState(false)

  useEffect(() => {
    const init = async () => {
      const userType = localStorage.getItem('userType')
      const storedBusinessId = localStorage.getItem('businessId')
      const storedUserId = localStorage.getItem('userId')
      const storedName = localStorage.getItem('fullName') || 'Worker'

      if (!userType || !storedBusinessId || !storedUserId) {
        router.push('/login')
        return
      }

      setBusinessId(storedBusinessId)
      setUserId(storedUserId)
      setWorkerName(storedName)
      setIsAuthenticated(true)

      await Promise.all([
        fetchProducts(storedBusinessId),
        fetchRecentSales(storedBusinessId, storedUserId, userType),
      ])

      setLoading(false)
    }

    init()
  }, [router])

  const fetchProducts = async (bId: string) => {
    const { data, error } = await supabase
      .from('products')
      .select(`
        id, name, selling_price, cost_price, current_stock, unit,
        categories ( name )
      `)
      .eq('business_id', bId)
      .eq('is_active', true)
      .gt('current_stock', 0)
      .order('name', { ascending: true })

    if (!error && data) {
      setProducts(data.map((p: any) => ({
        id: p.id,
        name: p.name,
        selling_price: p.selling_price,
        cost_price: p.cost_price,
        current_stock: p.current_stock,
        unit: p.unit,
        category_name: p.categories?.name || 'Uncategorized',
      })))
    }
  }

  const fetchRecentSales = async (bId: string, uId: string, userType: string) => {
    setRecentLoading(true)

    let query = supabase
      .from('sales')
      .select('id, customer_name, total_revenue, total_profit, quantity_items, payment_method, sale_date, created_at')
      .eq('business_id', bId)
      .order('created_at', { ascending: false })
      .limit(10)

    if (userType === 'worker') {
      query = query.eq('recorded_by', uId)
    }

    const { data } = await query
    if (data) setRecentSales(data)
    setRecentLoading(false)
  }

  const handleAddToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id)
      if (existing) {
        if (existing.quantity >= product.current_stock) return prev
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }
      return [...prev, { product, quantity: 1 }]
    })
    setProductSearch('')
  }

  const handleUpdateQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      handleRemoveFromCart(productId)
      return
    }
    const product = cart.find(i => i.product.id === productId)?.product
    if (product && qty > product.current_stock) return
    setCart(prev =>
      prev.map(item =>
        item.product.id === productId ? { ...item, quantity: qty } : item
      )
    )
  }

  const handleRemoveFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId))
  }

  const cartTotalRevenue = cart.reduce((sum, item) => sum + item.product.selling_price * item.quantity, 0)
  const cartTotalCost = cart.reduce((sum, item) => sum + item.product.cost_price * item.quantity, 0)
  const cartTotalProfit = cartTotalRevenue - cartTotalCost
  const cartTotalItems = cart.reduce((sum, item) => sum + item.quantity, 0)

  const handleSubmitSale = async () => {
    if (cart.length === 0) {
      setSubmitError('Add at least one product to the cart.')
      return
    }

    setSubmitError('')
    setSubmitting(true)

    try {
      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert({
          business_id: businessId,
          recorded_by: userId,
          customer_name: customerName.trim() || null,
          payment_method: paymentMethod,
          total_revenue: cartTotalRevenue,
          total_cost: cartTotalCost,
          quantity_items: cartTotalItems,
          sale_date: new Date().toISOString().split('T')[0],
        })
        .select('id')
        .single()

      if (saleError || !saleData) {
        setSubmitError('Failed to record sale. Please try again.')
        return
      }

      const saleId = saleData.id

      const { error: itemsError } = await supabase
        .from('sale_items')
        .insert(
          cart.map(item => ({
            sale_id: saleId,
            product_id: item.product.id,
            quantity: item.quantity,
            unit_price: item.product.selling_price,
            cost_price: item.product.cost_price,
          }))
        )

      if (itemsError) {
        setSubmitError('Sale created but items failed to save. Contact support.')
        return
      }

      for (const item of cart) {
        const newStock = item.product.current_stock - item.quantity

        await supabase
          .from('products')
          .update({ current_stock: newStock })
          .eq('id', item.product.id)

        await supabase.from('stock_movements').insert({
          business_id: businessId,
          product_id: item.product.id,
          performed_by: userId,
          movement_type: 'sale',
          quantity_change: -item.quantity,
          notes: `Sale #${saleId.slice(0, 8)}`,
        })
      }

      const productNames = cart.map(i => i.product.name).join(', ')
      await supabase.from('activity_log').insert({
        business_id: businessId,
        performed_by: userId,
        worker_name: workerName,
        action: 'Recorded a sale',
        entity_type: 'sale',
        entity_id: saleId,
        product_name: productNames.length > 80 ? productNames.slice(0, 77) + '...' : productNames,
        details: { total_revenue: cartTotalRevenue, items: cartTotalItems },
      })

      setLastSaleTotal(cartTotalRevenue)
      setCart([])
      setCustomerName('')
      setPaymentMethod('cash')
      setShowSuccess(true)

      const currentUserType = localStorage.getItem('userType') || 'worker'
      await Promise.all([
        fetchProducts(businessId),
        fetchRecentSales(businessId, userId, currentUserType),
      ])

    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(productSearch.toLowerCase()) &&
    !cart.find(c => c.product.id === p.id)
  )

  if (loading) {
    return (
      <AppLayout title="Sales">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppLayout>
    )
  }

  if (!isAuthenticated) return null

  return (
    <AppLayout title="Sales">
      <div className="mb-8">
        <h1 className="font-bold text-4xl text-white mb-2" style={{ fontFamily: 'Syne' }}>Record Sale</h1>
        <p className="text-white/55">Add products to cart and complete the transaction</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left — Product Search + Cart */}
        <div className="lg:col-span-2 space-y-6">

          {/* Product Search */}
          <div className="glass p-6 rounded-2xl" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <h3 className="text-lg font-bold text-white mb-4">Add Products</h3>

            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
              <input
                type="text"
                placeholder="Search products by name..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                className="glass-input w-full pl-10 pr-4 py-3 text-white"
              />
            </div>

            {productSearch && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredProducts.length === 0 ? (
                  <p className="text-white/40 text-sm text-center py-4">No products found</p>
                ) : (
                  filteredProducts.map(product => (
                    <button
                      key={product.id}
                      onClick={() => handleAddToCart(product)}
                      className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-white/10 transition-colors text-left"
                      style={{ background: 'rgba(255,255,255,0.05)' }}
                    >
                      <div>
                        <p className="text-sm font-medium text-white">{product.name}</p>
                        <p className="text-xs text-white/50">
                          {product.category_name} · {product.current_stock} {product.unit || 'units'} in stock
                        </p>
                      </div>
                      <div className="text-right ml-4">
                        <p className="text-sm font-bold text-emerald-400">₵{product.selling_price.toLocaleString()}</p>
                        <Plus className="w-4 h-4 text-white/40 ml-auto mt-1" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {!productSearch && products.length === 0 && (
              <p className="text-white/40 text-sm text-center py-4">
                No products in stock. Ask your boss to add products first.
              </p>
            )}
          </div>

          {/* Cart */}
          <div className="glass p-6 rounded-2xl" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <div className="flex items-center gap-2 mb-4">
              <ShoppingCart className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-bold text-white">Cart</h3>
              {cart.length > 0 && (
                <span className="ml-auto text-xs px-2 py-1 rounded-full text-emerald-400"
                  style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}>
                  {cartTotalItems} item{cartTotalItems !== 1 ? 's' : ''}
                </span>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="text-center py-10">
                <ShoppingCart className="w-12 h-12 text-white/20 mx-auto mb-3" />
                <p className="text-white/40 text-sm">Cart is empty. Search for products above.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map(item => (
                  <div key={item.product.id} className="flex items-center gap-3 p-3 rounded-lg"
                    style={{ background: 'rgba(255,255,255,0.05)' }}>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{item.product.name}</p>
                      <p className="text-xs text-white/50">₵{item.product.selling_price.toLocaleString()} each</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleUpdateQty(item.product.id, item.quantity - 1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:bg-white/10 transition-colors font-bold"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={item.product.current_stock}
                        value={item.quantity}
                        onChange={(e) => handleUpdateQty(item.product.id, parseInt(e.target.value) || 1)}
                        className="w-12 text-center text-sm text-white font-bold rounded-lg py-1"
                        style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)' }}
                      />
                      <button
                        onClick={() => handleUpdateQty(item.product.id, item.quantity + 1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:bg-white/10 transition-colors font-bold"
                      >
                        +
                      </button>
                    </div>

                    <p className="text-sm font-bold text-white w-20 text-right">
                      ₵{(item.product.selling_price * item.quantity).toLocaleString()}
                    </p>

                    <button
                      onClick={() => handleRemoveFromCart(item.product.id)}
                      className="p-1.5 hover:bg-red-500/10 rounded-lg transition-colors ml-1"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right — Order Summary */}
        <div className="space-y-6">
          <div className="glass p-6 rounded-2xl" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <h3 className="text-lg font-bold text-white mb-6">Order Summary</h3>

            <div className="mb-4">
              <label className="block text-sm font-medium text-white/70 mb-2">Customer Name (optional)</label>
              <input
                type="text"
                placeholder="Walk-in customer"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="glass-input w-full px-4 py-3 text-white"
              />
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-white/70 mb-2">Payment Method</label>
              <div className="relative">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="glass-input w-full px-4 py-3 text-white rounded-lg appearance-none pr-10"
                >
                  {['cash', 'mobile money', 'card', 'bank transfer', 'credit'].map(method => (
                    <option key={method} value={method} style={{ background: '#0a0f1e' }}>
                      {method.charAt(0).toUpperCase() + method.slice(1)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-sm">
                <span className="text-white/60">Subtotal</span>
                <span className="text-white">₵{cartTotalRevenue.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/60">Cost</span>
                <span className="text-white/60">₵{cartTotalCost.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-white/60">Profit</span>
                <span className="text-emerald-400 font-medium">₵{cartTotalProfit.toLocaleString()}</span>
              </div>
              <div className="border-t border-white/10 pt-3 flex justify-between">
                <span className="text-white font-bold">Total</span>
                <span className="text-white font-bold text-xl">₵{cartTotalRevenue.toLocaleString()}</span>
              </div>
            </div>

            {submitError && (
              <div className="mb-4 px-4 py-3 rounded-lg text-red-400 text-sm"
                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}>
                {submitError}
              </div>
            )}

            <button
              onClick={handleSubmitSale}
              disabled={submitting || cart.length === 0}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-lg font-semibold transition-colors disabled:opacity-50"
              style={{
                background: cart.length > 0 ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.05)',
                border: `1px solid ${cart.length > 0 ? 'rgba(16,185,129,0.4)' : 'rgba(255,255,255,0.1)'}`,
                color: cart.length > 0 ? '#10b981' : 'rgba(255,255,255,0.3)',
              }}
            >
              {submitting
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
                : <><CheckCircle className="w-4 h-4" /> Complete Sale</>
              }
            </button>
          </div>
        </div>
      </div>

      {/* Recent Sales */}
      <div className="mt-8">
        <h3 className="text-lg font-bold text-white mb-4">Recent Sales</h3>
        <div className="glass rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
          {recentLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
            </div>
          ) : recentSales.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-white/40 text-sm">No sales recorded yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.05)' }} className="border-b border-white/10">
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Date</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Customer</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Items</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Payment</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Revenue ₵</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase">Profit ₵</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSales.map((sale, idx) => (
                    <tr key={sale.id} className="border-b border-white/5 hover:bg-white/5 transition-colors"
                      style={{ background: idx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent' }}>
                      <td className="px-6 py-4 text-sm text-white/70">
                        {new Date(sale.created_at).toLocaleString('en-GH', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        })}
                      </td>
                      <td className="px-6 py-4 text-sm text-white">{sale.customer_name || '—'}</td>
                      <td className="px-6 py-4 text-sm text-white/70">{sale.quantity_items}</td>
                      <td className="px-6 py-4 text-sm text-white/70 capitalize">{sale.payment_method}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-white">{sale.total_revenue.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-emerald-400">{sale.total_profit.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Success Modal */}
      {showSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass rounded-2xl w-full max-w-sm p-8 text-center"
            style={{ border: '1px solid rgba(16,185,129,0.3)' }}>
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
              style={{ background: 'rgba(16,185,129,0.15)' }}>
              <CheckCircle className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: 'Syne' }}>Sale Complete!</h2>
            <p className="text-white/60 mb-2">Transaction recorded successfully.</p>
            <p className="text-3xl font-bold text-emerald-400 mb-6">₵{lastSaleTotal.toLocaleString()}</p>
            <button
              onClick={() => setShowSuccess(false)}
              className="w-full py-3 rounded-lg font-semibold transition-colors"
              style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981' }}
            >
              Record Another Sale
            </button>
          </div>
        </div>
      )}
    </AppLayout>
  )
}