
import React, { useCallback, useEffect, useRef, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  ActivityIndicator, Dimensions, FlatList, Image, Modal,
  ScrollView, StatusBar, StyleSheet, Text, TextInput,
  TouchableOpacity, View, Pressable,
} from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeInRight } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import api from '../../api/axios'
import { useStore } from '../../store'
import { Colors, Fonts } from '../../constants/theme'

const { width: W } = Dimensions.get('window')
const CARD_W = (W - 48) / 2

interface Product {
  id: number; name: string; shortdescription: string
  price: number; compareprice?: number; images: string[]
  inventory: number; category_name: string
  averagerating: number; reviewcount: number
}

const SORTS = [
  { label: 'Newest', value: 'created_at' },
  { label: 'Price ↑', value: 'price_asc' },
  { label: 'Price ↓', value: 'price_desc' },
  { label: 'Top Rated', value: 'averagerating' },
  { label: 'Name A-Z', value: 'name' },
]

export default function ProductsScreen() {
  const insets = useSafeAreaInsets()
  const params = useLocalSearchParams()
  const categoryId = params.id as string | undefined  // used from category/[id].tsx
  const initialSearch = params.q as string || ''

  const { cartData, setCartData, user, setAuthOpen } = useStore()

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const LIMIT = 12

  const [search, setSearch] = useState(initialSearch)
  const [searchInput, setSearchInput] = useState(initialSearch)
  const [selectedSort, setSelectedSort] = useState('created_at')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [showFilter, setShowFilter] = useState(false)
  const [addingId, setAddingId] = useState<number | null>(null)
  const [wishlist, setWishlist] = useState<number[]>([])

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => { setSearch(searchInput); setPage(1) }, 400)
  }, [searchInput])

  useEffect(() => { fetchProducts(1) }, [search, selectedSort, minPrice, maxPrice, inStockOnly, categoryId])

  const fetchProducts = async (pg: number) => {
    if (pg === 1) setLoading(true); else setLoadingMore(true)
    try {
      const sortOrder = selectedSort === 'price_asc' ? 'asc' : 'desc'
      const sortBy = selectedSort === 'price_asc' || selectedSort === 'price_desc' ? 'price' : selectedSort
      const res = await api.get('/shop/public', {
        params: {
          search, page: pg, limit: LIMIT,
          sortBy, sortOrder,
          ...(minPrice && { minPrice }),
          ...(maxPrice && { maxPrice }),
          ...(inStockOnly && { inStock: true }),
          ...(categoryId && { category_id: categoryId }),
        }
      })
      const newProducts = res.data?.products || []
      if (pg === 1) setProducts(newProducts)
      else setProducts(p => [...p, ...newProducts])
      setTotal(res.data?.total || 0)
      setPage(pg)
    } catch {}
    finally { setLoading(false); setLoadingMore(false) }
  }

const addToCart = async (productId: number) => {
  setAddingId(productId)

  try {

    const payload: any = {
      productId,
      quantity: 1,
    }

    if (!user?.id) {
      payload.sessionId =
        await AsyncStorage.getItem(
          'guest_session_id'
        )
    }

    await api.post('/cart', payload)

    let url = '/cart'

    if (!user?.id) {
      const sessionId =
        await AsyncStorage.getItem(
          'guest_session_id'
        )

      if (sessionId) {
        url =
          `/cart?sessionId=${sessionId}`
      }
    }

    const res = await api.get(url)

    const items = res.data?.items || []

    setCartData({
      items,
      subtotal: res.data?.subtotal || 0,
      totalItems: items.length,
    })

  } catch (e) {
    console.log(e)
  } finally {
    setAddingId(null)
  }
}
  const toggleWish = async (id: number) => {
    if (!user) { setAuthOpen(true); return }
    setWishlist(w => w.includes(id) ? w.filter(i => i !== id) : [...w, id])
    try { await api.post('/shop/wishlist', { productId: id }) } catch { setWishlist(w => w.includes(id) ? w.filter(i => i !== id) : [...w, id]) }
  }

  const inCart = (id: number) => cartData.items.some(i => i.product_id === id)
  const disc = (p: Product) => p.compareprice ? Math.round(((p.compareprice - p.price) / p.compareprice) * 100) : null

  const renderProduct = ({ item: p, index }: { item: Product; index: number }) => {
    const d = disc(p)
    return (
      <Animated.View entering={FadeInDown.delay((index % 10) * 60).duration(400)} style={ss.card}>
        <TouchableOpacity onPress={() => router.push(`/product/${p.id}`)} activeOpacity={0.9}>
          <View style={ss.cardImgWrap}>
            <Image source={{ uri: p.images?.[0] || '' }} style={ss.cardImg} resizeMode="cover" />
            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.25)']} style={StyleSheet.absoluteFill} />
            {d && <View style={ss.discBadge}><Text style={ss.discText}>{d}% OFF</Text></View>}
            {p.inventory === 0 && <View style={ss.oosBadge}><Text style={ss.oosText}>Out of Stock</Text></View>}
            <TouchableOpacity onPress={() => toggleWish(p.id)} style={ss.wishBtn} hitSlop={6}>
              <Text style={{ fontSize: 16 }}>{wishlist.includes(p.id) ? '❤️' : '🤍'}</Text>
            </TouchableOpacity>
          </View>

          <View style={ss.cardBody}>
            <Text style={ss.cardCat} numberOfLines={1}>{p.category_name}</Text>
            <Text style={ss.cardName} numberOfLines={2}>{p.name}</Text>
            <View style={{ flexDirection: 'row', gap: 2, marginBottom: 6 }}>
              {[1,2,3,4,5].map(s => <Text key={s} style={{ fontSize: 9, color: s <= Math.round(p.averagerating) ? '#f59e0b' : '#d1d5db' }}>★</Text>)}
              <Text style={{ fontSize: 9, color: Colors.textDim, marginLeft: 2 }}>({p.reviewcount})</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, marginBottom: 8 }}>
              <Text style={ss.price}>₹{p.price}</Text>
              {p.compareprice && <Text style={ss.mrp}>₹{p.compareprice}</Text>}
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => addToCart(p.id)} disabled={p.inventory === 0 || addingId === p.id} style={{ marginHorizontal: 10, marginBottom: 10, borderRadius: 9, overflow: 'hidden' }}>
          <LinearGradient
            colors={p.inventory === 0 ? ['#9ca3af','#6b7280'] : inCart(p.id) ? ['#059669','#0d9488'] : [Colors.forest, Colors.moss]}
            style={ss.addBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Text style={ss.addBtnText}>{addingId === p.id ? '...' : p.inventory === 0 ? 'Out of Stock' : inCart(p.id) ? '✓ In Cart' : '+ Add'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient colors={[Colors.forest, '#0f2018']} style={[ss.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={ss.backBtn}>
          <Text style={{ color: '#fff', fontSize: 18 }}>←</Text>
        </TouchableOpacity>
        <Text style={ss.headerTitle}>{categoryId ? 'Category' : 'All Products'}</Text>
        <TouchableOpacity onPress={() => router.push('/cart')} style={[ss.backBtn, { position: 'relative' }]}>
          <Text style={{ fontSize: 18 }}>🛍️</Text>
          {cartData.cartCount > 0 && (
            <View style={ss.cartDot}><Text style={{ fontSize: 7, color: Colors.forest, fontFamily: Fonts.bold }}>{cartData.cartCount}</Text></View>
          )}
        </TouchableOpacity>
      </LinearGradient>

      {/* Search + filter bar */}
      <View style={ss.searchBar}>
        <View style={ss.searchInput}>
          <Text style={{ fontSize: 14 }}>🔍</Text>
          <TextInput
            style={ss.searchText}
            placeholder="Search products..."
            placeholderTextColor={Colors.textDim}
            value={searchInput}
            onChangeText={setSearchInput}
          />
          {searchInput.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchInput(''); setSearch('') }}>
              <Text style={{ fontSize: 14, color: Colors.textDim }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={() => setShowFilter(true)} style={ss.filterBtn}>
          <Text style={{ fontSize: 14 }}>⚙️</Text>
          {(minPrice || maxPrice || inStockOnly || selectedSort !== 'created_at') && (
            <View style={ss.filterDot} />
          )}
        </TouchableOpacity>
      </View>

      {/* Sort pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
        {SORTS.map(s => (
          <TouchableOpacity key={s.value} onPress={() => { setSelectedSort(s.value); setPage(1) }}
            style={[ss.sortPill, selectedSort === s.value && ss.sortPillActive]}>
            <Text style={[ss.sortPillText, selectedSort === s.value && ss.sortPillTextActive]}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Count */}
      {!loading && (
        <Text style={ss.countText}>{total} product{total !== 1 ? 's' : ''} found</Text>
      )}

      {/* Grid */}
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.forest} size="large" />
        </View>
      ) : products.length === 0 ? (
        <View style={ss.emptyWrap}>
          <Text style={{ fontSize: 48, marginBottom: 12 }}>🌿</Text>
          <Text style={ss.emptyTitle}>No products found</Text>
          <Text style={ss.emptySub}>Try a different search or clear filters</Text>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={p => String(p.id)}
          renderItem={renderProduct}
          numColumns={2}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          onEndReached={() => { if (!loadingMore && products.length < total) fetchProducts(page + 1) }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={Colors.forest} style={{ marginTop: 16 }} /> : null}
        />
      )}

      {/* Filter Modal */}
      <Modal visible={showFilter} animationType="slide" transparent>
        <Pressable style={ss.modalBackdrop} onPress={() => setShowFilter(false)} />
        <View style={[ss.filterSheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={ss.filterHandle} />
          <Text style={ss.filterTitle}>Filters & Sort</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={ss.filterLabel}>Price Range</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              <TextInput style={ss.priceInput} placeholder="Min ₹" placeholderTextColor={Colors.textDim} value={minPrice} onChangeText={setMinPrice} keyboardType="numeric" />
              <TextInput style={ss.priceInput} placeholder="Max ₹" placeholderTextColor={Colors.textDim} value={maxPrice} onChangeText={setMaxPrice} keyboardType="numeric" />
            </View>

            <Text style={ss.filterLabel}>Sort</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {SORTS.map(s => (
                <TouchableOpacity key={s.value} onPress={() => setSelectedSort(s.value)}
                  style={[ss.filterChip, selectedSort === s.value && ss.filterChipActive]}>
                  <Text style={[ss.filterChipText, selectedSort === s.value && ss.filterChipTextActive]}>{s.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity onPress={() => setInStockOnly(s => !s)} style={ss.toggleRow}>
              <Text style={ss.toggleLabel}>In Stock Only</Text>
              <View style={[ss.toggle, inStockOnly && ss.toggleActive]}>
                <View style={[ss.toggleThumb, inStockOnly && ss.toggleThumbActive]} />
              </View>
            </TouchableOpacity>
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
            <TouchableOpacity onPress={() => { setMinPrice(''); setMaxPrice(''); setInStockOnly(false); setSelectedSort('created_at') }}
              style={[ss.applyBtn, { backgroundColor: '#f0f4f0', flex: 1 }]}>
              <Text style={[ss.applyBtnText, { color: Colors.forest }]}>Clear All</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setShowFilter(false); setPage(1); fetchProducts(1) }} style={[ss.applyBtn, { flex: 2, overflow: 'hidden' }]}>
              <LinearGradient colors={[Colors.forest, Colors.moss]} style={{ paddingVertical: 14, alignItems: 'center', borderRadius: 13 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={ss.applyBtnText}>Apply Filters</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const ss = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 14 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#fff', fontFamily: Fonts.bold, fontSize: 17 },
  cartDot: { position: 'absolute', top: -3, right: -3, backgroundColor: Colors.gold, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: Colors.cream },
  searchInput: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)' },
  searchText: { flex: 1, fontFamily: Fonts.regular, fontSize: 13, color: Colors.forest },
  filterBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)', position: 'relative' },
  filterDot: { position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.red },
  sortPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: '#fff', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
  sortPillActive: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  sortPillText: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  sortPillTextActive: { color: '#fff' },
  countText: { paddingHorizontal: 16, paddingBottom: 6, fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.forest, marginBottom: 6 },
  emptySub: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDim },
  card: { width: CARD_W, backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)', shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  cardImgWrap: { height: CARD_W * 0.9, backgroundColor: Colors.mint, position: 'relative' },
  cardImg: { width: '100%', height: '100%' },
  discBadge: { position: 'absolute', top: 8, left: 8, backgroundColor: Colors.red, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  discText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 9 },
  oosBadge: { position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  oosText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 10 },
  wishBtn: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 99, width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: 10 },
  cardCat: { fontFamily: Fonts.bold, fontSize: 8, color: Colors.sage, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 3 },
  cardName: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.forest, lineHeight: 17, marginBottom: 4 },
  price: { fontFamily: Fonts.displayBold, fontSize: 17, color: Colors.forest },
  mrp: { fontFamily: Fonts.regular, fontSize: 10, color: Colors.textDim, textDecorationLine: 'line-through' },
  addBtn: { paddingVertical: 8, alignItems: 'center' },
  addBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 11 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  filterSheet: { backgroundColor: Colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '75%' },
  filterHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.15)', alignSelf: 'center', marginBottom: 16 },
  filterTitle: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.forest, marginBottom: 20 },
  filterLabel: { fontFamily: Fonts.bold, fontSize: 11, color: Colors.textDim, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8 },
  priceInput: { flex: 1, backgroundColor: '#fff', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 10, fontFamily: Fonts.regular, fontSize: 14, color: Colors.forest, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, backgroundColor: '#fff', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
  filterChipActive: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  filterChipText: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  filterChipTextActive: { color: '#fff' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.06)' },
  toggleLabel: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.forest },
  toggle: { width: 44, height: 26, borderRadius: 13, backgroundColor: '#e0e0e0', justifyContent: 'center', paddingHorizontal: 3 },
  toggleActive: { backgroundColor: Colors.forest },
  toggleThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.2, shadowRadius: 2, elevation: 2 },
  toggleThumbActive: { alignSelf: 'flex-end' },
  applyBtn: { borderRadius: 13, overflow: 'hidden' },
  applyBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
})