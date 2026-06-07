

import React, { useEffect, useRef, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  ActivityIndicator, Dimensions, FlatList, Image,
  Platform, ScrollView, StatusBar, StyleSheet, Text,
  TouchableOpacity, View, TextInput, Alert, KeyboardAvoidingView,
} from 'react-native'
import Animated, {
  FadeIn, FadeInDown, useAnimatedScrollHandler,
  useAnimatedStyle, useSharedValue, withSpring, withTiming, interpolate, Extrapolation,
} from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router, useLocalSearchParams } from 'expo-router'
import api from '../../api/axios'
import { useStore } from '../../store'
import { Colors, Fonts } from '../../constants/theme'

const { width: W } = Dimensions.get('window')

interface Product {
  id: number; name: string; shortdescription: string; longdescription: string
  price: string; compareprice?: string; inventory: number; images: string[]
  averagerating: string; reviewcount: number; category_name?: string; brand?: string
  meta_title?: string; meta_description?: string
}
interface Review { id?: number; name: string; rating: number; comment: string; images?: string[] }

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams()
  const insets = useSafeAreaInsets()
  const scrollY = useSharedValue(0)
  const { user, cartData, setCartData, setAuthOpen } = useStore()

  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeImg, setActiveImg] = useState(0)
  const [qty, setQty] = useState(1)
  const [cartLoading, setCartLoading] = useState(false)
  const [wished, setWished] = useState(false)
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewPage, setReviewPage] = useState(1)
  const [totalReviewPages, setTotalReviewPages] = useState(1)
  const [myRating, setMyRating] = useState(0)
  const [myComment, setMyComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [tab, setTab] = useState<'desc' | 'reviews'>('desc')

  const scrollHandler = useAnimatedScrollHandler(e => { scrollY.value = e.contentOffset.y })

  const headerBg = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [180, 280], [0, 1], Extrapolation.CLAMP),
  }))
  const heroScale = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(scrollY.value, [-80, 0], [1.12, 1], Extrapolation.CLAMP) }],
  }))

  useEffect(() => { if (id) { fetchProduct(); fetchReviews(1) } }, [id])

  const fetchProduct = async () => {
    try {
      const res = await api.get(`/shop/public/${id}`)
      setProduct(res.data?.data || null)
    } catch { Alert.alert('Error', 'Product not found') }
    finally { setLoading(false) }
  }

  const fetchReviews = async (page: number) => {
    try {
      const res = await api.get(`/shop/reviews/product/${id}`, { params: { page, limit: 5 } })
      if (page === 1) setReviews(res.data?.data || [])
      else setReviews(p => [...p, ...(res.data?.data || [])])
      setTotalReviewPages(res.data?.pagination?.totalPages || 1)
      setReviewPage(page)
    } catch {}
  }

 const handleAddCart = async () => {
  if (!product || product.inventory === 0) return

  setCartLoading(true)

  try {
    const payload: any = {
      productId: product.id,
      quantity: qty,
    }

    // Guest user support
    if (!user?.id) {
      const sessionId = await AsyncStorage.getItem(
        'guest_session_id'
      )

      if (sessionId) {
        payload.sessionId = sessionId
      }
    }

    const alreadyIn = cartData.items.some(
      (i) => i.product_id === product.id
    )

    if (alreadyIn) {
      await api.put('/cart', payload)
    } else {
      await api.post('/cart', payload)
    }

    // Refresh cart
    let cartUrl = '/cart'

    if (!user?.id) {
      const sessionId = await AsyncStorage.getItem(
        'guest_session_id'
      )

      if (sessionId) {
        cartUrl = `/cart?sessionId=${sessionId}`
      }
    }

    const res = await api.get(cartUrl)

    const items = res.data?.items || []

    setCartData({
      items,
      subtotal: res.data?.subtotal || 0,
      totalItems: items.length,
    })

    Alert.alert(
      'Added!',
      `${product.name} added to cart.`
    )
  } catch (e: any) {
    Alert.alert(
      'Error',
      e?.response?.data?.message || 'Failed to add'
    )
  } finally {
    setCartLoading(false)
  }
}
  const handleWishlist = async () => {
    if (!user) { setAuthOpen(true); return }
    setWished(w => !w)
    try { await api.post('/shop/wishlist', { productId: id }) }
    catch { setWished(w => !w) }
  }

  const submitReview = async () => {
    if (!user) { setAuthOpen(true); return }
    if (!myRating) { Alert.alert('Rate', 'Please select a rating'); return }
    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('productId', String(id))
      form.append('rating', String(myRating))
      form.append('comment', myComment)
      form.append('oldImages', JSON.stringify([]))
      await api.post('/shop/addreview', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      setMyRating(0); setMyComment('')
      fetchReviews(1); fetchProduct()
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Login required')
    } finally { setSubmitting(false) }
  }

  const inCart = cartData.items.some(i => i.product_id === Number(id))
  const disc = product?.compareprice ? Math.round(((+product.compareprice - +product.price) / +product.compareprice) * 100) : null

  if (loading) return (
    <View style={{ flex: 1, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" color={Colors.forest} />
    </View>
  )
  if (!product) return (
    <View style={{ flex: 1, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: Fonts.bold, color: Colors.forest, fontSize: 16 }}>Product not found</Text>
      <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16 }}>
        <Text style={{ color: Colors.sage }}>Go back</Text>
      </TouchableOpacity>
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />

      {/* Sticky header */}
      <Animated.View style={[ss.stickyHeader, { paddingTop: insets.top }, headerBg]} pointerEvents="none">
        <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />
        <Text style={ss.stickyTitle} numberOfLines={1}>{product.name}</Text>
      </Animated.View>

      {/* Back + wishlist always visible */}
      <View style={[ss.topActions, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={ss.topBtn}>
          <Text style={{ fontSize: 18, color: '#fff' }}>←</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleWishlist} style={ss.topBtn}>
          <Text style={{ fontSize: 18 }}>{wished ? '❤️' : '🤍'}</Text>
        </TouchableOpacity>
      </View>

      <Animated.ScrollView onScroll={scrollHandler} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>

        {/* Hero image */}
        <Animated.View style={[ss.imgHero, heroScale]}>
          <Image source={{ uri: product.images[activeImg] || '' }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <LinearGradient colors={['transparent', 'rgba(26,46,30,0.4)']} style={StyleSheet.absoluteFill} />
          {disc && <View style={ss.discBadge}><Text style={ss.discText}>{disc}% OFF</Text></View>}
          {product.inventory === 0 && (
            <View style={ss.oosOverlay}><Text style={ss.oosText}>Out of Stock</Text></View>
          )}
        </Animated.View>

        {/* Thumbnails */}
        {product.images.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 12 }}>
            {product.images.map((img, i) => (
              <TouchableOpacity key={i} onPress={() => setActiveImg(i)} style={[ss.thumb, activeImg === i && ss.thumbActive]}>
                <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Info card */}
        <View style={ss.infoCard}>
          {/* Tags */}
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
            <View style={ss.catTag}><Text style={ss.catTagText}>{product.category_name || 'Organic'}</Text></View>
            {product.inventory > 0
              ? <View style={[ss.catTag, { backgroundColor: '#e8f5ee', borderColor: '#bbf7d0' }]}><Text style={[ss.catTagText, { color: '#059669' }]}>✓ In Stock ({product.inventory})</Text></View>
              : <View style={[ss.catTag, { backgroundColor: '#fee2e2', borderColor: '#fca5a5' }]}><Text style={[ss.catTagText, { color: '#ef4444' }]}>Out of Stock</Text></View>
            }
          </View>

          <Text style={ss.productName}>{product.name}</Text>
          <Text style={ss.productDesc}>{product.shortdescription}</Text>

          {/* Stars */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', gap: 2 }}>
              {[1,2,3,4,5].map(s => <Text key={s} style={{ fontSize: 14, color: s <= Math.round(+product.averagerating) ? '#f59e0b' : '#d1d5db' }}>★</Text>)}
            </View>
            <Text style={{ fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim }}>{product.averagerating} ({product.reviewcount} reviews)</Text>
          </View>

          {/* Price */}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 20 }}>
            <Text style={ss.price}>₹{product.price}</Text>
            {product.compareprice && <Text style={ss.mrp}>₹{product.compareprice}</Text>}
            {disc && <View style={ss.savePill}><Text style={ss.saveText}>Save {disc}%</Text></View>}
          </View>

          {/* Quantity */}
          <View style={ss.qtyRow}>
            <Text style={ss.qtyLabel}>Quantity</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <TouchableOpacity onPress={() => setQty(q => Math.max(1, q - 1))} style={ss.qtyBtn}>
                <Text style={ss.qtyBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={ss.qtyVal}>{qty}</Text>
              <TouchableOpacity onPress={() => setQty(q => Math.min(product.inventory, q + 1))} style={[ss.qtyBtn, { backgroundColor: Colors.forest }]}>
                <Text style={[ss.qtyBtnText, { color: '#fff' }]}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Trust pills */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 20 }}>
            {[['🚚','Fast Delivery','24-48 hrs'],['🧪','Lab Tested','Certified'],['↩️','7-Day Return','Easy'],['🌿','100% Organic','Certified']].map(([e,t,s]) => (
              <View key={t} style={ss.trustPill}>
                <Text style={{ fontSize: 18 }}>{e}</Text>
                <View>
                  <Text style={ss.trustTitle}>{t}</Text>
                  <Text style={ss.trustSub}>{s}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          {/* Tabs */}
          <View style={ss.tabRow}>
            {(['desc','reviews'] as const).map(t => (
              <TouchableOpacity key={t} onPress={() => setTab(t)} style={[ss.tabBtn, tab === t && ss.tabBtnActive]}>
                <Text style={[ss.tabText, tab === t && ss.tabTextActive]}>{t === 'desc' ? 'Description' : `Reviews (${product.reviewcount})`}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === 'desc' ? (
            <Text style={ss.longDesc}>{product.longdescription || product.shortdescription}</Text>
          ) : (
            <View>
              {/* Write review */}
              <View style={ss.reviewWriteBox}>
                <Text style={{ fontFamily: Fonts.bold, color: Colors.forest, fontSize: 14, marginBottom: 10 }}>Write a Review</Text>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                  {[1,2,3,4,5].map(s => (
                    <TouchableOpacity key={s} onPress={() => setMyRating(s)}>
                      <Text style={{ fontSize: 26, color: s <= myRating ? '#f59e0b' : '#d1d5db' }}>★</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  style={ss.reviewInput}
                  placeholder="Share your experience..."
                  placeholderTextColor={Colors.textDim}
                  value={myComment}
                  onChangeText={setMyComment}
                  multiline
                  numberOfLines={3}
                />
                <TouchableOpacity onPress={submitReview} disabled={submitting} style={ss.reviewSubmitBtn}>
                  <LinearGradient colors={[Colors.forest, Colors.moss]} style={{ padding: 12, borderRadius: 10, alignItems: 'center' }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={{ color: '#fff', fontFamily: Fonts.bold, fontSize: 13 }}>{submitting ? 'Submitting...' : 'Submit Review'}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {/* Review list */}
              {reviews.map((r, i) => (
                <Animated.View key={i} entering={FadeInDown.delay(i * 60)} style={ss.reviewCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontFamily: Fonts.bold, color: Colors.forest, fontSize: 13 }}>{r.name}</Text>
                    <View style={{ flexDirection: 'row', gap: 2 }}>
                      {[1,2,3,4,5].map(s => <Text key={s} style={{ fontSize: 11, color: s <= r.rating ? '#f59e0b' : '#d1d5db' }}>★</Text>)}
                    </View>
                  </View>
                  <Text style={{ fontFamily: Fonts.regular, color: Colors.textDim, fontSize: 13, lineHeight: 19 }}>{r.comment}</Text>
                  {r.images && r.images.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 8 }}>
                      {r.images.map((img, j) => (
                        <Image key={j} source={{ uri: img }} style={{ width: 60, height: 60, borderRadius: 8 }} />
                      ))}
                    </ScrollView>
                  )}
                </Animated.View>
              ))}
              {reviewPage < totalReviewPages && (
                <TouchableOpacity onPress={() => fetchReviews(reviewPage + 1)} style={ss.loadMoreBtn}>
                  <Text style={{ color: Colors.sage, fontFamily: Fonts.bold, fontSize: 13 }}>Load More Reviews</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </Animated.ScrollView>

      {/* Bottom CTA */}
      <View style={[ss.bottomCta, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: Fonts.bold, color: Colors.forest, fontSize: 20 }}>₹{product.price}</Text>
          {product.compareprice && <Text style={{ fontFamily: Fonts.regular, color: Colors.textDim, fontSize: 11, textDecorationLine: 'line-through' }}>₹{product.compareprice}</Text>}
        </View>
        <TouchableOpacity onPress={handleAddCart} disabled={product.inventory === 0 || cartLoading} style={{ flex: 2 }}>
          <LinearGradient
            colors={product.inventory === 0 ? ['#9ca3af', '#6b7280'] : inCart ? ['#059669', '#0d9488'] : [Colors.forest, Colors.moss]}
            style={ss.ctaBtn}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Text style={ss.ctaBtnText}>
              {cartLoading ? 'Adding...' : product.inventory === 0 ? 'Out of Stock' : inCart ? '✓ Go to Cart' : '🛍️ Add to Cart'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const ss = StyleSheet.create({
  stickyHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 99, overflow: 'hidden', paddingHorizontal: 20, paddingBottom: 10 },
  stickyTitle: { color: '#fff', fontFamily: Fonts.bold, fontSize: 15 },
  topActions: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  topBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  imgHero: { width: W, height: W * 0.85, backgroundColor: Colors.mint },
  discBadge: { position: 'absolute', top: 60, left: 14, backgroundColor: Colors.red, borderRadius: 7, paddingHorizontal: 10, paddingVertical: 4 },
  discText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 11 },
  oosOverlay: { position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  oosText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14, letterSpacing: 1 },
  thumb: { width: 56, height: 56, borderRadius: 10, overflow: 'hidden', borderWidth: 1.5, borderColor: 'transparent', backgroundColor: Colors.mint },
  thumbActive: { borderColor: Colors.forest },
  infoCard: { backgroundColor: Colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -20, padding: 20 },
  catTag: { backgroundColor: Colors.mint, borderWidth: 0.5, borderColor: '#bbf7d0', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 },
  catTagText: { fontFamily: Fonts.bold, fontSize: 9, color: Colors.sage, letterSpacing: 0.5, textTransform: 'uppercase' },
  productName: { fontFamily: Fonts.displayBold, fontSize: 26, color: Colors.forest, lineHeight: 32, marginBottom: 6, letterSpacing: -0.3 },
  productDesc: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDim, lineHeight: 20, marginBottom: 10 },
  price: { fontFamily: Fonts.displayBold, fontSize: 32, color: Colors.forest },
  mrp: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textDim, textDecorationLine: 'line-through' },
  savePill: { backgroundColor: Colors.mint, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2 },
  saveText: { fontFamily: Fonts.bold, fontSize: 10, color: Colors.sage },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  qtyLabel: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.textDim, letterSpacing: 0.5, textTransform: 'uppercase' },
  qtyBtn: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#f0f4f0', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 18, color: Colors.forest, fontFamily: Fonts.bold },
  qtyVal: { fontFamily: Fonts.bold, fontSize: 18, color: Colors.forest, minWidth: 24, textAlign: 'center' },
  trustPill: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  trustTitle: { fontFamily: Fonts.bold, fontSize: 10, color: Colors.forest },
  trustSub: { fontFamily: Fonts.regular, fontSize: 9, color: Colors.textDim },
  tabRow: { flexDirection: 'row', backgroundColor: '#f0f4f0', borderRadius: 12, padding: 3, marginBottom: 16 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  tabText: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  tabTextActive: { fontFamily: Fonts.bold, color: Colors.forest },
  longDesc: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDim, lineHeight: 22 },
  reviewWriteBox: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  reviewInput: { backgroundColor: Colors.cream, borderRadius: 10, padding: 12, fontFamily: Fonts.regular, fontSize: 13, color: Colors.forest, marginBottom: 12, minHeight: 80, textAlignVertical: 'top' },
  reviewSubmitBtn: { borderRadius: 10, overflow: 'hidden' },
  reviewCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  loadMoreBtn: { alignItems: 'center', paddingVertical: 14 },
  bottomCta: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.08)' },
  ctaBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
})