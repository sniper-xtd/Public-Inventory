'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Package, Search, Plus, Pencil, Trash2, Loader2, X, Tag, ChevronDown, ImagePlus
} from 'lucide-react'
import { AppLayout } from '@/components/app-layout'
import { supabase } from '@/lib/supabase'

type Category = {
  id: string
  name: string
}

type Product = {
  id: string
  name: string
  sku: string | null
  unit: string | null
  cost_price: number
  selling_price: number
  current_stock: number
  restock_level: number
  category_id: string | null
  category_name: string
  is_active: boolean
  image_url: string | null
}

type ProductForm = {
  name: string
  sku: string
  unit: string
  cost_price: string
  selling_price: string
  current_stock: string
  restock_level: string
  category_id: string
}

const emptyForm: ProductForm = {
  name: '',
  sku: '',
  unit: '',
  cost_price: '',
  selling_price: '',
  current_stock: '0',
  restock_level: '5',
  category_id: '',
}

export default function ProductsPage() {
  const router = useRouter()
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [businessId, setBusinessId] = useState('')
  const [userType, setUserType] = useState('')
  const [userName, setUserName] = useState('')

  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')

  // Product modal
  const [showProductModal, setShowProductModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [productForm, setProductForm] = useState<ProductForm>(emptyForm)
  const [productModalLoading, setProductModalLoading] = useState(false)
  const [productModalError, setProductModalError] = useState('')

  // Image state
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Category modal
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [categoryModalLoading, setCategoryModalLoading] = useState(false)
  const [categoryModalError, setCategoryModalError] = useState('')

  // Delete confirm
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null)

  useEffect(() => {
    const init = async () => {
      const storedUserType = localStorage.getItem('userType')
      const storedBusinessId = localStorage.getItem('businessId')
      const storedUserName = localStorage.getItem('fullName') || 'User'

      if (!storedUserType || !storedBusinessId) {
        router.push('/login')
        return
      }

      setUserType(storedUserType)
      setBusinessId(storedBusinessId)
      setUserName(storedUserName)
      setIsAuthenticated(true)

      await fetchData(storedBusinessId)
      setLoading(false)
    }

    init()
  }, [router])

  const fetchData = async (bId: string) => {
    const [{ data: productsData }, { data: categoriesData }] = await Promise.all([
      supabase
        .from('products')
        .select(`
          id, name, sku, unit, cost_price, selling_price,
          current_stock, restock_level, category_id, is_active,
          image_url, categories ( name )
        `)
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
        productsData.map((p: any) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          cost_price: p.cost_price,
          selling_price: p.selling_price,
          current_stock: p.current_stock,
          restock_level: p.restock_level,
          category_id: p.category_id,
          category_name: p.categories?.name || 'Uncategorized',
          is_active: p.is_active,
          image_url: p.image_url,
        }))
      )
    }

    if (categoriesData) setCategories(categoriesData)
  }

  const handleOpenAddProduct = () => {
    setEditingProduct(null)
    setProductForm(emptyForm)
    setProductModalError('')
    setImageFile(null)
    setImagePreview(null)
    setExistingImageUrl(null)
    setShowProductModal(true)
  }

  const handleOpenEditProduct = (product: Product) => {
    setEditingProduct(product)
    setProductForm({
      name: product.name,
      sku: product.sku || '',
      unit: product.unit || '',
      cost_price: product.cost_price.toString(),
      selling_price: product.selling_price.toString(),
      current_stock: product.current_stock.toString(),
      restock_level: product.restock_level.toString(),
      category_id: product.category_id || '',
    })
    setProductModalError('')
    setImageFile(null)
    setImagePreview(null)
    setExistingImageUrl(product.image_url || null)
    setShowProductModal(true)
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      setProductModalError('Image must be under 5MB.')
      return
    }

    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const uploadImage = async (productId: string): Promise<string | null> => {
    if (!imageFile) return existingImageUrl

    const ext = imageFile.name.split('.').pop()
    const path = `${businessId}/${productId}.${ext}`

    const { error } = await supabase.storage
      .from('product-images')
      .upload(path, imageFile, { upsert: true })

    if (error) {
      console.error('Image upload failed:', error.message)
      return existingImageUrl
    }

    const { data } = supabase.storage
      .from('product-images')
      .getPublicUrl(path)

    return data.publicUrl
  }

  const handleSaveProduct = async () => {
    setProductModalError('')

    if (!productForm.name.trim()) {
      setProductModalError('Product name is required.')
      return
    }
    if (!productForm.cost_price || isNaN(Number(productForm.cost_price)) || Number(productForm.cost_price) < 0) {
      setProductModalError('Enter a valid cost price.')
      return
    }
    if (!productForm.selling_price || isNaN(Number(productForm.selling_price)) || Number(productForm.selling_price) < 0) {
      setProductModalError('Enter a valid selling price.')
      return
    }
    if (Number(productForm.selling_price) < Number(productForm.cost_price)) {
      setProductModalError('Selling price cannot be less than cost price.')
      return
    }

    setProductModalLoading(true)

    try {
      const userId = localStorage.getItem('userId')!
      const basePayload = {
        name: productForm.name.trim(),
        sku: productForm.sku.trim() || null,
        unit: productForm.unit.trim() || null,
        cost_price: Number(productForm.cost_price),
        selling_price: Number(productForm.selling_price),
        current_stock: Number(productForm.current_stock) || 0,
        restock_level: Number(productForm.restock_level) || 5,
        category_id: productForm.category_id || null,
      }

      if (editingProduct) {
        // Upload image first if changed
        const imageUrl = await uploadImage(editingProduct.id)

        const { error } = await supabase
          .from('products')
          .update({ ...basePayload, image_url: imageUrl })
          .eq('id', editingProduct.id)

        if (error) {
          setProductModalError('Failed to update product.')
          return
        }

        await supabase.from('activity_log').insert({
          business_id: businessId,
          performed_by: userId,
          worker_name: userName,
          action: 'Updated product',
          entity_type: 'product',
          entity_id: editingProduct.id,
          product_name: productForm.name.trim(),
        })
      } else {
        // Create product first to get the ID
        const { data: newProduct, error } = await supabase
          .from('products')
          .insert({ ...basePayload, business_id: businessId, is_active: true })
          .select('id')
          .single()

        if (error || !newProduct) {
          setProductModalError('Failed to create product.')
          return
        }

        // Upload image using the new product ID
        const imageUrl = await uploadImage(newProduct.id)

        // Update the product with the image URL
        if (imageUrl) {
          await supabase
            .from('products')
            .update({ image_url: imageUrl })
            .eq('id', newProduct.id)
        }

        await supabase.from('activity_log').insert({
          business_id: businessId,
          performed_by: userId,
          worker_name: userName,
          action: 'Added new product',
          entity_type: 'product',
          entity_id: newProduct.id,
          product_name: productForm.name.trim(),
        })
      }

      await fetchData(businessId)
      setShowProductModal(false)
    } catch (err) {
      setProductModalError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setProductModalLoading(false)
    }
  }

  const handleDeleteProduct = async (productId: string) => {
    setDeletingProductId(productId)

    const userId = localStorage.getItem('userId')!
    const product = products.find(p => p.id === productId)

    await supabase
      .from('products')
      .update({ is_active: false })
      .eq('id', productId)

    await supabase.from('activity_log').insert({
      business_id: businessId,
      performed_by: userId,
      worker_name: userName,
      action: 'Removed product',
      entity_type: 'product',
      entity_id: productId,
      product_name: product?.name || '',
    })

    await fetchData(businessId)
    setDeletingProductId(null)
  }

  const handleAddCategory = async () => {
    setCategoryModalError('')

    if (!newCategoryName.trim()) {
      setCategoryModalError('Category name is required.')
      return
    }

    setCategoryModalLoading(true)

    try {
      const { error } = await supabase
        .from('categories')
        .insert({ name: newCategoryName.trim(), business_id: businessId })

      if (error) {
        setCategoryModalError('Failed to create category. It may already exist.')
        return
      }

      await fetchData(businessId)
      setNewCategoryName('')
      setShowCategoryModal(false)
    } catch {
      setCategoryModalError('An unexpected error occurred.')
    } finally {
      setCategoryModalLoading(false)
    }
  }

  const getStatusClass = (stock: number, restock: number) => {
    if (stock === 0) return 'status-out-stock'
    if (stock < restock) return 'status-low-stock'
    return 'status-in-stock'
  }

  const getStatusLabel = (stock: number, restock: number) => {
    if (stock === 0) return 'Out of Stock'
    if (stock < restock) return 'Low Stock'
    return 'In Stock'
  }

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
    (selectedCategory === 'all' || p.category_id === selectedCategory)
  )

  const margin = (p: Product) => {
    if (p.cost_price === 0) return 0
    return Math.round(((p.selling_price - p.cost_price) / p.selling_price) * 100)
  }

  if (loading) {
    return (
      <AppLayout title="Products">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
        </div>
      </AppLayout>
    )
  }

  if (!isAuthenticated) return null

  return (
    <AppLayout title="Products">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-bold text-4xl text-white mb-2" style={{ fontFamily: 'Syne' }}>Products</h1>
          <p className="text-white/55">Manage your inventory catalogue</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowCategoryModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-white/70 transition-colors"
            style={{ border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.05)' }}
          >
            <Tag className="w-4 h-4" />
            <span className="text-sm font-medium">Categories</span>
          </button>
          <button
            onClick={handleOpenAddProduct}
            className="flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-colors"
            style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)' }}
          >
            <Plus className="w-5 h-5 text-emerald-400" />
            <span className="text-emerald-400">Add Product</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Products', value: products.length.toString() },
          { label: 'Low Stock', value: products.filter(p => p.current_stock < p.restock_level && p.current_stock > 0).length.toString() },
          { label: 'Out of Stock', value: products.filter(p => p.current_stock === 0).length.toString() },
          { label: 'Categories', value: categories.length.toString() },
        ].map((stat) => (
          <div key={stat.label} className="glass p-4 rounded-2xl" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <p className="text-white/55 text-xs mb-1">{stat.label}</p>
            <p className="text-2xl font-bold text-white" style={{ fontFamily: 'Syne' }}>{stat.value}</p>
          </div>
        ))}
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
        <div className="relative">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="glass-input px-4 py-2 text-white rounded-lg appearance-none pr-10"
          >
            <option value="all" style={{ background: '#0a0f1e' }}>All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id} style={{ background: '#0a0f1e' }}>{cat.name}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
        </div>
      </div>

      {/* Products Table */}
      <div className="glass-container rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Package className="w-12 h-12 text-white/20 mb-3" />
            <p className="text-white/40 text-lg font-medium mb-1">
              {products.length === 0 ? 'No products yet' : 'No products match your search'}
            </p>
            <p className="text-white/30 text-sm">
              {products.length === 0 ? 'Add your first product to get started.' : 'Try a different search or category.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)' }} className="border-b border-white/10">
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Product</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Cost ₵</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Price ₵</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Margin</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Stock</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-white/40 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product, index) => (
                  <tr
                    key={product.id}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    style={{ background: index % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'transparent' }}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {/* Product image thumbnail */}
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                            style={{ border: '1px solid rgba(255,255,255,0.1)' }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                            style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
                            <Package className="w-5 h-5 text-white/20" />
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-white">{product.name}</p>
                          {product.sku && <p className="text-xs text-white/40 mt-0.5">SKU: {product.sku}</p>}
                          {product.unit && <p className="text-xs text-white/40">Unit: {product.unit}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-white/70">{product.category_name}</td>
                    <td className="px-6 py-4 text-sm text-white/70">{product.cost_price.toLocaleString()}</td>
                    <td className="px-6 py-4 text-sm text-white font-semibold">{product.selling_price.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-emerald-400">{margin(product)}%</span>
                    </td>
                    <td className="px-6 py-4 text-sm text-white font-semibold">
                      {product.current_stock}
                      {product.unit && <span className="text-white/40 text-xs ml-1">{product.unit}</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={getStatusClass(product.current_stock, product.restock_level)}>
                        {getStatusLabel(product.current_stock, product.restock_level)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleOpenEditProduct(product)}
                          className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                          title="Edit product"
                        >
                          <Pencil className="w-4 h-4 text-white/60" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(product.id)}
                          disabled={deletingProductId === product.id}
                          className="p-1.5 hover:bg-red-500/10 rounded-lg transition-colors"
                          title="Remove product"
                        >
                          {deletingProductId === product.id
                            ? <Loader2 className="w-4 h-4 text-red-400 animate-spin" />
                            : <Trash2 className="w-4 h-4 text-red-400" />
                          }
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-white/10 px-6 py-3" style={{ background: 'rgba(255,255,255,0.03)' }}>
          <p className="text-white/40 text-sm">Showing {filteredProducts.length} of {products.length} products</p>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass rounded-2xl w-full max-w-lg p-6 overflow-y-auto max-h-[90vh]"
            style={{ border: '1px solid rgba(255,255,255,0.15)' }}>

            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-white">{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
                <p className="text-sm text-white/50 mt-0.5">{editingProduct ? 'Update product details' : 'Fill in the product information'}</p>
              </div>
              <button onClick={() => setShowProductModal(false)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            {productModalError && (
              <div className="mb-4 px-4 py-3 rounded-lg text-red-400 text-sm"
                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}>
                {productModalError}
              </div>
            )}

            <div className="space-y-4">

              {/* Image Upload */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Product Image (optional)</label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-full h-36 rounded-xl flex items-center justify-center cursor-pointer overflow-hidden transition-all hover:opacity-90"
                  style={{ border: '2px dashed rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.04)' }}
                >
                  {imagePreview || existingImageUrl ? (
                    <>
                      <img
                        src={imagePreview || existingImageUrl!}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                        style={{ background: 'rgba(0,0,0,0.5)' }}>
                        <p className="text-white text-xs font-medium">Click to change image</p>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-white/40">
                      <ImagePlus className="w-8 h-8" />
                      <p className="text-xs">Click to upload image</p>
                      <p className="text-xs text-white/25">JPG, PNG, WEBP · Max 5MB</p>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
                {(imagePreview || existingImageUrl) && (
                  <button
                    onClick={() => { setImageFile(null); setImagePreview(null); setExistingImageUrl(null) }}
                    className="mt-2 text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove image
                  </button>
                )}
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Product Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Indomie Noodles"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="glass-input w-full px-4 py-3 text-white"
                />
              </div>

              {/* SKU + Unit */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">SKU (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. NDL-001"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    className="glass-input w-full px-4 py-3 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Unit (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. bag, box, piece"
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    className="glass-input w-full px-4 py-3 text-white"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-white/70 mb-2">Category</label>
                <select
                  value={productForm.category_id}
                  onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}
                  className="glass-input w-full px-4 py-3 text-white rounded-lg"
                >
                  <option value="" style={{ background: '#0a0f1e' }}>No Category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id} style={{ background: '#0a0f1e' }}>{cat.name}</option>
                  ))}
                </select>
              </div>

              {/* Cost + Selling Price */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Cost Price (₵) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={productForm.cost_price}
                    onChange={(e) => setProductForm({ ...productForm, cost_price: e.target.value })}
                    className="glass-input w-full px-4 py-3 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Selling Price (₵) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={productForm.selling_price}
                    onChange={(e) => setProductForm({ ...productForm, selling_price: e.target.value })}
                    className="glass-input w-full px-4 py-3 text-white"
                  />
                </div>
              </div>

              {/* Margin preview */}
              {productForm.cost_price && productForm.selling_price &&
                Number(productForm.selling_price) >= Number(productForm.cost_price) && (
                <div className="px-4 py-3 rounded-lg" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                  <p className="text-xs text-emerald-400">
                    Profit margin: <span className="font-bold">
                      {Math.round(((Number(productForm.selling_price) - Number(productForm.cost_price)) / Number(productForm.selling_price)) * 100)}%
                    </span>
                    {' '}· Profit per unit: <span className="font-bold">
                      ₵{(Number(productForm.selling_price) - Number(productForm.cost_price)).toLocaleString()}
                    </span>
                  </p>
                </div>
              )}

              {/* Stock + Restock */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">
                    {editingProduct ? 'Current Stock' : 'Opening Stock'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={productForm.current_stock}
                    onChange={(e) => setProductForm({ ...productForm, current_stock: e.target.value })}
                    className="glass-input w-full px-4 py-3 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-2">Restock Level</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="5"
                    value={productForm.restock_level}
                    onChange={(e) => setProductForm({ ...productForm, restock_level: e.target.value })}
                    className="glass-input w-full px-4 py-3 text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowProductModal(false)}
                className="flex-1 px-4 py-2.5 rounded-lg text-white/70 font-medium transition-colors"
                style={{ border: '1px solid rgba(255,255,255,0.15)' }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProduct}
                disabled={productModalLoading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold transition-colors disabled:opacity-50"
                style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981' }}
              >
                {productModalLoading
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Plus className="w-4 h-4" />
                }
                {productModalLoading ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="glass rounded-2xl w-full max-w-md p-6"
            style={{ border: '1px solid rgba(255,255,255,0.15)' }}>

            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-white">Manage Categories</h2>
                <p className="text-sm text-white/50 mt-0.5">Add new product categories</p>
              </div>
              <button onClick={() => setShowCategoryModal(false)} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
                <X className="w-5 h-5 text-white/60" />
              </button>
            </div>

            <div className="mb-4 space-y-2 max-h-40 overflow-y-auto">
              {categories.length === 0 ? (
                <p className="text-white/40 text-sm">No categories yet.</p>
              ) : (
                categories.map(cat => (
                  <div key={cat.id} className="flex items-center justify-between px-4 py-2 rounded-lg"
                    style={{ background: 'rgba(255,255,255,0.05)' }}>
                    <span className="text-sm text-white">{cat.name}</span>
                  </div>
                ))
              )}
            </div>

            {categoryModalError && (
              <div className="mb-4 px-4 py-3 rounded-lg text-red-400 text-sm"
                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}>
                {categoryModalError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-white/70 mb-2">New Category Name</label>
              <input
                type="text"
                placeholder="e.g. Beverages"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
                className="glass-input w-full px-4 py-3 text-white mb-4"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowCategoryModal(false)}
                className="flex-1 px-4 py-2.5 rounded-lg text-white/70 font-medium transition-colors"
                style={{ border: '1px solid rgba(255,255,255,0.15)' }}
              >
                Close
              </button>
              <button
                onClick={handleAddCategory}
                disabled={categoryModalLoading}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold disabled:opacity-50"
                style={{ background: 'rgba(16,185,129,0.2)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981' }}
              >
                {categoryModalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {categoryModalLoading ? 'Adding...' : 'Add Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}