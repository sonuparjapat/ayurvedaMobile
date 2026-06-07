// src/app/index.tsx
// deps: expo-linear-gradient expo-blur react-native-reanimated
//       @expo-google-fonts/cormorant-garamond @expo-google-fonts/dm-sans
//       react-native-safe-area-context zustand

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  FlatList,
  TextInput,
} from 'react-native'
import Animated, {
  Extrapolation,
  FadeIn,
  FadeInDown,
  FadeInRight,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useStore } from '../store'
import api from '../api/axios'
import { Colors, Fonts, CATEGORY_THEMES } from '../constants/theme'

const { width: W, height: H } = Dimensions.get('window')
const AnimPressable = Animated.createAnimatedComponent(Pressable)

// ─── Types ────────────────────────────────────────────────────────────────────
interface Product {
  id: number
  name: string
  price: number
  compareprice?: number
  images: string[]
  inventory: number
  category_name?: string
  averagerating?: number
  reviewcount?: number
  shortdescription?: string
}

interface Review {
  id?: number
  user_name: string
  rating: number
  comment: string
  product_name: string
}

// ─── Cart util ────────────────────────────────────────────────────────────────
async function addToCartApi(productId: number, userId?: number) {
  const payload: any = { productId, quantity: 1 }
  await api.post('/cart', payload)
  // refresh cart
  const res = await api.get('/cart')
  const items = res.data?.items || []
  useStore.getState().setCartData({ items, subtotal: res.data?.subtotal || 0, totalItems: items.length })
}

async function toggleWishlistApi(productId: number) {
  await api.post('/shop/wishlist', { productId })
}

// ─── TICKER ───────────────────────────────────────────────────────────────────
const TICKER = [
  '100% Certified Organic', 'Lab-Tested Purity', 'Farm to Doorstep',
  'No Preservatives', 'Ayurvedic Heritage', '10,000+ Happy Customers',
  'Chemical-Free Promise', 'Direct from Indian Farms',
]
function Ticker() {
  const x = useSharedValue(0)
  const ITEM_W = 190
  const TOTAL = TICKER.length * ITEM_W
  useEffect(() => {
    x.value = withRepeat(withTiming(-TOTAL, { duration: 20000 }), -1, false)
  }, [])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  const items = [...TICKER, ...TICKER, ...TICKER]
  return (
    <View style={ss.ticker}>
      <LinearGradient colors={[Colors.forest, '#0a1a10', Colors.forest]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>
        {items.map((t, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', width: ITEM_W, paddingHorizontal: 10 }}>
            <Text style={ss.tickerDot}>✦ </Text>
            <Text style={ss.tickerText}>{t}</Text>
          </View>
        ))}
      </Animated.View>
    </View>
  )
}

// ─── TOP BAR ──────────────────────────────────────────────────────────────────
function TopBar({ cartCount, user }: { cartCount: number; user: any }) {
  const { setAuthOpen } = useStore()
  const initials = user?.name ? user.name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase() : null

  return (
    <LinearGradient colors={[Colors.forest, '#0f2018']} style={ss.topbar}>
      {/* Deliver to */}
      <View style={{ flex: 1 }}>
        <Text style={ss.deliverLabel}>Deliver to</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Text style={ss.deliverPin}>📍</Text>
          <Text style={ss.deliverVal}>India</Text>
          <Text style={ss.deliverChev}>›</Text>
        </View>
      </View>

      {/* Cart */}
      <TouchableOpacity onPress={() => router.push('/cart')} style={ss.topbarIcon} activeOpacity={0.8}>
        <Text style={{ fontSize: 20 }}>🛍️</Text>
        {cartCount > 0 && (
          <View style={ss.cartBadge}>
            <Text style={ss.cartBadgeText}>{cartCount > 9 ? '9+' : cartCount}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Avatar / Login */}
      <TouchableOpacity
        onPress={() => user ? router.push('/account') : setAuthOpen(true)}
        style={ss.avatarBtn}
        activeOpacity={0.8}
      >
        {initials ? (
          <LinearGradient colors={[Colors.sage, Colors.gold]} style={ss.avatar}>
            <Text style={ss.avatarText}>{initials}</Text>
          </LinearGradient>
        ) : (
          <View style={ss.avatar}>
            <Text style={{ fontSize: 16 }}>👤</Text>
          </View>
        )}
      </TouchableOpacity>
    </LinearGradient>
  )
}

// ─── SEARCH BAR ───────────────────────────────────────────────────────────────
function SearchBar() {
  return (
    <LinearGradient colors={['#0f2018', '#0a1a10']} style={ss.searchWrap}>
      <TouchableOpacity
        onPress={() => router.push('/products')}
        style={ss.searchBox}
        activeOpacity={0.9}
      >
        <Text style={ss.searchIcon}>🔍</Text>
        <Text style={ss.searchPlaceholder}>Search organic products...</Text>
        <View style={ss.searchFilter}>
          <Text style={{ fontSize: 14 }}>⚙️</Text>
        </View>
      </TouchableOpacity>
    </LinearGradient>
  )
}

// ─── HERO CARD ────────────────────────────────────────────────────────────────
function HeroCard() {
  const scale = useSharedValue(0.95)
  const opacity = useSharedValue(0)
  useEffect(() => {
    scale.value = withSpring(1, { damping: 14 })
    opacity.value = withTiming(1, { duration: 600 })
  }, [])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: opacity.value }))

  return (
    <Animated.View style={[ss.heroCard, style]}>
      <LinearGradient colors={['#0a1f14', '#1a3a2a']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />

      {/* Blob decoration */}
      <View style={[ss.heroBlob, { top: -30, right: -30, backgroundColor: 'rgba(16,185,129,0.12)' }]} />
      <View style={[ss.heroBlob, { bottom: -20, left: -20, width: 120, height: 120, backgroundColor: 'rgba(201,168,76,0.08)' }]} />

      {/* Tag */}
      <View style={ss.heroTag}>
        <View style={ss.heroTagDot} />
        <Text style={ss.heroTagText}>NEW ARRIVALS</Text>
      </View>

      {/* Title */}
      <Text style={ss.heroTitle}>Ancient{'\n'}<Text style={{ color: '#6ee7b7' }}>Wisdom,</Text></Text>
      <Text style={ss.heroTitle2}>Modern Life</Text>
      <Text style={ss.heroSub}>100% organic · lab tested · farm direct</Text>

      {/* CTA */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
        <TouchableOpacity onPress={() => router.push('/products')} activeOpacity={0.85}>
          <LinearGradient colors={[Colors.gold, '#a07830']} style={ss.heroCta} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Text style={ss.heroCtaText}>Shop Now →</Text>
          </LinearGradient>
        </TouchableOpacity>
        <TouchableOpacity style={ss.heroCtaOutline} activeOpacity={0.85}>
          <Text style={ss.heroCtaOutlineText}>▶  Our Story</Text>
        </TouchableOpacity>
      </View>

      {/* Floating badge */}
      <Animated.View entering={ZoomIn.delay(500)} style={ss.heroBadge}>
        <Text style={ss.heroBadgeVal}>4.8★</Text>
        <Text style={ss.heroBadgeLabel}>10K+ Reviews</Text>
      </Animated.View>
    </Animated.View>
  )
}

// ─── FILTER PILLS ─────────────────────────────────────────────────────────────
const FILTERS = ['All', 'Herbs', 'Dry Fruits', 'Seeds', 'Tofu', 'Spices']
function FilterPills({ active, setActive }: { active: string; setActive: (s: string) => void }) {
  return (
    <Animated.View entering={FadeInDown.delay(200).duration(500)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 12 }}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setActive(f)}
            style={[ss.pill, active === f ? ss.pillActive : ss.pillInactive]}
            activeOpacity={0.8}
          >
            <Text style={[ss.pillText, active === f ? ss.pillTextActive : ss.pillTextInactive]}>{f}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </Animated.View>
  )
}

// ─── SECTION HEADER ───────────────────────────────────────────────────────────
function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View style={ss.sectionHeader}>
      <Text style={ss.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <TouchableOpacity onPress={onSeeAll} activeOpacity={0.7}>
          <Text style={ss.sectionSeeAll}>See all →</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

// ─── CATEGORY CARD ────────────────────────────────────────────────────────────
function CategoryCard({ item, index }: { item: any; index: number }) {
  const scale = useSharedValue(1)
  const theme = CATEGORY_THEMES[index % CATEGORY_THEMES.length]
  const pressIn = () => { scale.value = withSpring(0.95, { damping: 15 }) }
  const pressOut = () => { scale.value = withSpring(1, { damping: 12 }) }
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  return (
    <Animated.View entering={FadeInRight.delay(index * 80).duration(500)} style={style}>
      <AnimPressable onPressIn={pressIn} onPressOut={pressOut} onPress={() => router.push(`/category/${item.id}`)} style={[ss.catCard, { borderColor: theme.ring + '60' }]}>
        {/* Top bar */}
        <LinearGradient colors={theme.grad} style={ss.catBar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
        {/* Icon area */}
        <View style={[ss.catImgWrap, { backgroundColor: theme.light }]}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={ss.catImg} />
          ) : (
            <Text style={{ fontSize: 32 }}>🌿</Text>
          )}
        </View>
        {/* Body */}
        <View style={ss.catBody}>
          <View style={[ss.catTag, { backgroundColor: theme.light, borderColor: theme.ring }]}>
            <Text style={[ss.catTagText, { color: theme.accent }]}>{item.tag || 'Natural'}</Text>
          </View>
          <Text style={[ss.catName, { color: theme.accent }]} numberOfLines={1}>{item.name}</Text>
          <Text style={ss.catCount}>{item.product_count || 0} Products</Text>
          <LinearGradient colors={theme.grad} style={ss.catExploreBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
            <Text style={ss.catExploreText}>Explore →</Text>
          </LinearGradient>
        </View>
      </AnimPressable>
    </Animated.View>
  )
}

// ─── PRODUCT CARD ─────────────────────────────────────────────────────────────
function ProductCard({ item, index }: { item: Product; index: number }) {
  const scale = useSharedValue(1)
  const wishScale = useSharedValue(1)
  const [wished, setWished] = useState(false)
  const [adding, setAdding] = useState(false)
  const { user, setAuthOpen } = useStore()

  const pressIn = () => { scale.value = withSpring(0.96, { damping: 15 }) }
  const pressOut = () => { scale.value = withSpring(1, { damping: 12 }) }
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const wishStyle = useAnimatedStyle(() => ({ transform: [{ scale: wishScale.value }] }))

  const disc = item.compareprice ? Math.round(((item.compareprice - item.price) / item.compareprice) * 100) : null
  const img = item.images?.[0] || ''

  const handleWish = async () => {
    if (!user) { setAuthOpen(true); return }
    setWished((w) => !w)
    wishScale.value = withSequence(withSpring(1.4, { damping: 10 }), withSpring(1, { damping: 12 }))
    try { await toggleWishlistApi(item.id) } catch { setWished((w) => !w) }
  }

  const handleCart = async () => {
    if (!user) { setAuthOpen(true); return }
    setAdding(true)
    try { await addToCartApi(item.id, user?.id) } catch (e) { console.log(e) } finally { setAdding(false) }
  }

  return (
    <Animated.View entering={FadeInDown.delay(index * 70).duration(500)} style={cardStyle}>
      <AnimPressable onPressIn={pressIn} onPressOut={pressOut} onPress={() => router.push(`/product/${item.id}`)} style={ss.prodCard}>
        {/* Image */}
        <View style={ss.prodImgWrap}>
          {img ? (
            <Image source={{ uri: img }} style={ss.prodImg} resizeMode="cover" />
          ) : (
            <View style={[ss.prodImg, { backgroundColor: Colors.mint, alignItems: 'center', justifyContent: 'center' }]}>
              <Text style={{ fontSize: 36 }}>🌿</Text>
            </View>
          )}
          <LinearGradient colors={['transparent', 'rgba(10,24,16,0.3)']} style={StyleSheet.absoluteFill} />

          {/* Discount badge */}
          {disc && (
            <View style={ss.discBadge}>
              <Text style={ss.discText}>{disc}% OFF</Text>
            </View>
          )}

          {/* Out of stock */}
          {item.inventory === 0 && (
            <View style={ss.oosOverlay}>
              <Text style={ss.oosText}>Out of Stock</Text>
            </View>
          )}

          {/* Wishlist */}
          <Animated.View style={[ss.wishBtn, wishStyle]}>
            <TouchableOpacity onPress={handleWish} hitSlop={8} activeOpacity={0.8}>
              <Text style={{ fontSize: 18 }}>{wished ? '❤️' : '🤍'}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Info */}
        <View style={ss.prodInfo}>
          <Text style={ss.prodCat} numberOfLines={1}>{item.category_name || 'Organic'}</Text>
          <Text style={ss.prodName} numberOfLines={2}>{item.name}</Text>

          {/* Stars */}
          {item.averagerating != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 4 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Text key={s} style={{ fontSize: 9, color: s <= Math.round(item.averagerating!) ? '#f59e0b' : '#d1d5db' }}>★</Text>
              ))}
              <Text style={{ fontSize: 9, color: Colors.textDim }}>({item.reviewcount || 0})</Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
            <Text style={ss.prodPrice}>₹{item.price}</Text>
            {item.compareprice && <Text style={ss.prodMrp}>₹{item.compareprice}</Text>}
          </View>
        </View>

        {/* Add to cart */}
        <TouchableOpacity onPress={handleCart} disabled={item.inventory === 0 || adding} activeOpacity={0.85}>
          <LinearGradient
            colors={item.inventory === 0 ? ['#9ca3af', '#6b7280'] : [Colors.forest, Colors.moss]}
            style={ss.addBtn}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Text style={ss.addBtnText}>{adding ? 'Adding...' : item.inventory === 0 ? 'Out of Stock' : '+ Add to Cart'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </AnimPressable>
    </Animated.View>
  )
}

// ─── TRUST STRIP ──────────────────────────────────────────────────────────────
const STATS = [
  { val: '10K+', lbl: 'Customers' },
  { val: '4.8★', lbl: 'Rating' },
  { val: '200+', lbl: 'Farmers' },
  { val: '50+', lbl: 'Products' },
]
function TrustStrip() {
  return (
    <Animated.View entering={FadeIn.delay(300)} style={{ marginHorizontal: 16, marginBottom: 8 }}>
      <LinearGradient colors={['#0d1a10', '#111711']} style={ss.trustStrip}>
        {STATS.map((s, i) => (
          <React.Fragment key={i}>
            <View style={ss.trustItem}>
              <Text style={ss.trustVal}>{s.val}</Text>
              <Text style={ss.trustLbl}>{s.lbl}</Text>
            </View>
            {i < STATS.length - 1 && <View style={ss.trustDivider} />}
          </React.Fragment>
        ))}
      </LinearGradient>
    </Animated.View>
  )
}

// ─── REVIEW CARD ──────────────────────────────────────────────────────────────
const GRAD_PAIRS: [string, string][] = [
  ['#059669', '#0d9488'], ['#f59e0b', '#f97316'], ['#7c3aed', '#9333ea'],
  ['#e11d48', '#f43f5e'], ['#0284c7', '#0ea5e9'],
]
function ReviewCard({ item, index }: { item: Review; index: number }) {
  const initials = (item.user_name || '??').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const colors = GRAD_PAIRS[Math.abs((item.user_name || '').charCodeAt(0) || 0) % GRAD_PAIRS.length]
  return (
    <Animated.View entering={FadeInRight.delay(index * 100).duration(500)} style={ss.reviewCard}>
      <LinearGradient colors={['#10b981', '#0d9488', 'transparent']} style={ss.reviewAccent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
      <Text style={ss.reviewQuote}>"</Text>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <LinearGradient colors={colors} style={ss.reviewAvatar}>
          <Text style={ss.reviewInitials}>{initials}</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={ss.reviewName}>{item.user_name}</Text>
          <View style={ss.verifiedPill}>
            <Text style={ss.verifiedText}>✓ Verified Buyer</Text>
          </View>
        </View>
      </View>
      {/* Stars */}
      <View style={{ flexDirection: 'row', gap: 2, marginBottom: 6 }}>
        {[1, 2, 3, 4, 5].map((s) => (
          <Text key={s} style={{ fontSize: 12, color: s <= item.rating ? '#f59e0b' : '#374151' }}>★</Text>
        ))}
      </View>
      <Text style={ss.reviewComment} numberOfLines={3}>"{item.comment}"</Text>
      <View style={ss.reviewProdRow}>
        <Text style={{ fontSize: 11 }}>🛍️</Text>
        <Text style={ss.reviewProd} numberOfLines={1}>{item.product_name}</Text>
      </View>
    </Animated.View>
  )
}

// ─── WHY US CARD ──────────────────────────────────────────────────────────────
const WHY = [
  { emoji: '🌿', title: '100% Organic', body: 'Certified organic, no synthetics.', color: '#4ADE80' },
  { emoji: '🧪', title: 'Lab Tested', body: 'Third-party purity testing.', color: '#FBBF24' },
  { emoji: '🚚', title: 'Farm to Door', body: '200+ farming partners. No middlemen.', color: '#60A5FA' },
  { emoji: '🏆', title: 'Award Winning', body: 'India Organic Awards 2023 & 2024.', color: '#F472B6' },
  { emoji: '🛡️', title: 'FSSAI Certified', body: 'Audited Indian food safety.', color: '#A78BFA' },
  { emoji: '💚', title: 'Community', body: '2% of orders go to rural farming.', color: '#34D399' },
]
function WhyUsSection() {
  return (
    <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {WHY.map((w, i) => (
          <Animated.View key={w.title} entering={FadeInDown.delay(i * 70).duration(400)} style={ss.whyCard}>
            <View style={[ss.whyIcon, { backgroundColor: w.color + '22' }]}>
              <Text style={{ fontSize: 20 }}>{w.emoji}</Text>
            </View>
            <Text style={ss.whyTitle}>{w.title}</Text>
            <Text style={ss.whyBody}>{w.body}</Text>
          </Animated.View>
        ))}
      </View>
    </View>
  )
}

// ─── BOTTOM NAV ───────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { label: 'Home', icon: '🏠', route: '/' },
  { label: 'Browse', icon: '🔍', route: '/products' },
  { label: 'Wishlist', icon: '❤️', route: '/wishlist' },
  { label: 'Account', icon: '👤', route: '/account' },
]
function BottomNav({ active }: { active: string }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[ss.bottomNav, { paddingBottom: insets.bottom + 4 }]}>
      {NAV_ITEMS.map((n) => {
        const isActive = active === n.route
        return (
          <TouchableOpacity key={n.label} onPress={() => router.push(n.route as any)} style={ss.navItem} activeOpacity={0.7}>
            <Text style={{ fontSize: 22, opacity: isActive ? 1 : 0.4 }}>{n.icon}</Text>
            <Text style={[ss.navLabel, isActive ? ss.navLabelActive : ss.navLabelInactive]}>{n.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

// ─── SKELETON ─────────────────────────────────────────────────────────────────
function Skeleton({ w, h, radius = 8 }: { w: number | string; h: number; radius?: number }) {
  const op = useSharedValue(0.4)
  useEffect(() => { op.value = withRepeat(withSequence(withTiming(1, { duration: 800 }), withTiming(0.4, { duration: 800 })), -1, false) }, [])
  const style = useAnimatedStyle(() => ({ opacity: op.value }))
  return <Animated.View style={[{ width: w as any, height: h, borderRadius: radius, backgroundColor: '#e2e8f0' }, style]} />
}

// ─── HOME SCREEN ──────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const insets = useSafeAreaInsets()
  const scrollY = useSharedValue(0)
const user = useStore((s) => s.user)
const categories = useStore((s) => s.categories)
const cartCount = useStore((s) => s.cartCount)

  const [products, setProducts] = useState<Product[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [prodLoading, setProdLoading] = useState(true)
  const [revLoading, setRevLoading] = useState(true)
  const [activeFilter, setActiveFilter] = useState('All')

  const scrollHandler = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y })

  // Floating header
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [60, 140], [0, 1], Extrapolation.CLAMP),
  }))

  useEffect(() => {
    fetchProducts()
    fetchReviews()
  }, [])

  const fetchProducts = async () => {
    try {
      // GET /shop/public?limit=6  → { products: Product[], total }
      const res = await api.get('/shop/public', { params: { limit: 6 } })
      setProducts(res.data?.products || [])
    } catch (e) { console.log('[Products]', e) }
    finally { setProdLoading(false) }
  }

  const fetchReviews = async () => {
    try {
      // GET /shop/reviews?rating=5&limit=6&page=1  → { data: Review[] }
      const res = await api.get('/shop/reviews', { params: { rating: 5, limit: 6, page: 1 } })
      setReviews(res.data?.data || [])
    } catch (e) { console.log('[Reviews]', e) }
    finally { setRevLoading(false) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.forest} />

      {/* Floating header on scroll */}
      <Animated.View style={[ss.floatHeader, { paddingTop: insets.top }, headerStyle]} pointerEvents="none">
        <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <Text style={ss.floatLogo}>🌿 Oroganix</Text>
        </View>
      </Animated.View>

      <Animated.ScrollView
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* ── Status bar padding + Top Bar ── */}
        <View style={{ paddingTop: insets.top }}>
          <Ticker />
          <TopBar cartCount={cartCount} user={user} />
          <SearchBar />
        </View>

        {/* ── Hero ── */}
        <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
          <HeroCard />
        </View>

        {/* ── Filter pills ── */}
        <FilterPills active={activeFilter} setActive={setActiveFilter} />

        {/* ── Categories ── */}
        {categories.length > 0 && (
          <View style={{ marginBottom: 8 }}>
            <SectionHeader title="Categories" onSeeAll={() => router.push('/products')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {categories.map((cat, i) => (
                <CategoryCard key={cat.id} item={cat} index={i} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Featured Products ── */}
        <View style={{ backgroundColor: Colors.mint, paddingVertical: 20, marginBottom: 8 }}>
          <SectionHeader title="Featured Products" onSeeAll={() => router.push('/products')} />
          {prodLoading ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {[1, 2, 3].map((k) => (
                <View key={k} style={[ss.prodCard, { overflow: 'hidden' }]}>
                  <Skeleton w={W * 0.48} h={140} radius={0} />
                  <View style={{ padding: 10, gap: 6 }}>
                    <Skeleton w={80} h={10} />
                    <Skeleton w={120} h={13} />
                    <Skeleton w={60} h={16} />
                  </View>
                </View>
              ))}
            </ScrollView>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {products.map((p, i) => <ProductCard key={p.id} item={p} index={i} />)}
            </ScrollView>
          )}
        </View>

        {/* ── Trust strip ── */}
        <View style={{ paddingTop: 8, paddingBottom: 4 }}>
          <TrustStrip />
        </View>

        {/* ── Why Us ── */}
        <View style={{ backgroundColor: Colors.dark, paddingVertical: 24 }}>
          <SectionHeader title="Why Oroganix" />
          <WhyUsSection />
        </View>

        {/* ── Reviews ── */}
        <View style={{ backgroundColor: Colors.dark, paddingBottom: 24 }}>
          <SectionHeader title="Customer Reviews" />
          {revLoading ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {[1, 2].map((k) => (
                <View key={k} style={[ss.reviewCard, { gap: 8 }]}>
                  <Skeleton w={W * 0.72} h={14} />
                  <Skeleton w={100} h={10} />
                  <Skeleton w={W * 0.68} h={40} radius={6} />
                </View>
              ))}
            </ScrollView>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {reviews.map((r, i) => <ReviewCard key={i} item={r} index={i} />)}
            </ScrollView>
          )}

          {/* Final CTA */}
          <View style={ss.finalCta}>
            <Text style={ss.finalCtaText}>
              Join <Text style={{ color: Colors.emerald, fontFamily: Fonts.bold }}>10,000+</Text> customers living healthier.
            </Text>
            <TouchableOpacity onPress={() => router.push('/products')} activeOpacity={0.85}>
              <LinearGradient colors={['#059669', '#0d9488']} style={ss.finalCtaBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={ss.finalCtaBtnText}>🛍️  Shop the Collection</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.ScrollView>

      {/* ── Bottom Nav ── */}
      <BottomNav active="/" />
    </View>
  )
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const ss = StyleSheet.create({
  // Ticker
  ticker: { height: 32, overflow: 'hidden', justifyContent: 'center' },
  tickerDot: { color: Colors.gold, fontSize: 8 },
  tickerText: { color: 'rgba(167,243,208,0.85)', fontSize: 9.5, fontFamily: Fonts.bold, letterSpacing: 1.2, textTransform: 'uppercase' },

  // Top bar
  topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  deliverLabel: { color: 'rgba(255,255,255,0.45)', fontSize: 9, fontFamily: Fonts.medium, letterSpacing: 0.8, textTransform: 'uppercase' },
  deliverPin: { fontSize: 12 },
  deliverVal: { color: '#fff', fontSize: 13, fontFamily: Fonts.bold },
  deliverChev: { color: 'rgba(255,255,255,0.4)', fontSize: 14, marginLeft: 2 },
  topbarIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  cartBadge: { position: 'absolute', top: -4, right: -4, backgroundColor: Colors.gold, borderRadius: 9, width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  cartBadgeText: { color: Colors.forest, fontSize: 9, fontFamily: Fonts.bold },
  avatarBtn: {},
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  avatarText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 12 },

  // Search
  searchWrap: { paddingHorizontal: 16, paddingBottom: 14, paddingTop: 4 },
  searchBox: { backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchIcon: { fontSize: 14 },
  searchPlaceholder: { flex: 1, color: 'rgba(255,255,255,0.38)', fontFamily: Fonts.regular, fontSize: 13 },
  searchFilter: { width: 28, height: 28, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },

  // Hero
  heroCard: { borderRadius: 20, overflow: 'hidden', padding: 20, minHeight: 200, marginBottom: 4 },
  heroBlob: { position: 'absolute', width: 160, height: 160, borderRadius: 80 },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 0.5, borderColor: 'rgba(201,168,76,0.35)', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: 'rgba(201,168,76,0.15)', marginBottom: 12 },
  heroTagDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.gold },
  heroTagText: { color: Colors.gold, fontSize: 9, fontFamily: Fonts.bold, letterSpacing: 1.2, textTransform: 'uppercase' },
  heroTitle: { color: '#fff', fontSize: 34, fontFamily: Fonts.displayBold, lineHeight: 38, letterSpacing: -0.5 },
  heroTitle2: { color: '#fff', fontSize: 34, fontFamily: Fonts.displayBold, lineHeight: 38, letterSpacing: -0.5, marginBottom: 8 },
  heroSub: { color: 'rgba(255,255,255,0.5)', fontSize: 12, fontFamily: Fonts.regular, letterSpacing: 0.5 },
  heroCta: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  heroCtaText: { color: Colors.forest, fontFamily: Fonts.bold, fontSize: 14 },
  heroCtaOutline: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center' },
  heroCtaOutlineText: { color: '#f0fdf4', fontFamily: Fonts.medium, fontSize: 13 },
  heroBadge: { position: 'absolute', top: 16, right: 16, backgroundColor: 'rgba(16,185,129,0.15)', borderWidth: 0.5, borderColor: 'rgba(16,185,129,0.3)', borderRadius: 10, padding: 8, alignItems: 'center' },
  heroBadgeVal: { color: '#6ee7b7', fontSize: 16, fontFamily: Fonts.bold },
  heroBadgeLabel: { color: 'rgba(110,231,183,0.65)', fontSize: 8, fontFamily: Fonts.medium, letterSpacing: 0.5 },

  // Pills
  pill: { borderRadius: 99, paddingHorizontal: 14, paddingVertical: 7, borderWidth: 1 },
  pillActive: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  pillInactive: { backgroundColor: 'transparent', borderColor: 'rgba(26,46,30,0.2)' },
  pillText: { fontSize: 12, fontFamily: Fonts.medium },
  pillTextActive: { color: '#fff' },
  pillTextInactive: { color: Colors.forest },

  // Section header
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  sectionTitle: { color: Colors.forest, fontFamily: Fonts.bold, fontSize: 17 },
  sectionSeeAll: { color: Colors.sage, fontFamily: Fonts.medium, fontSize: 12 },

  // Category
  catCard: { width: W * 0.52, borderRadius: 18, backgroundColor: '#fff', overflow: 'hidden', borderWidth: 0.5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  catBar: { height: 3 },
  catImgWrap: { height: 110, alignItems: 'center', justifyContent: 'center' },
  catImg: { width: 64, height: 64, borderRadius: 32 },
  catBody: { padding: 12, gap: 4 },
  catTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, borderWidth: 0.5 },
  catTagText: { fontSize: 9, fontFamily: Fonts.bold, letterSpacing: 0.8, textTransform: 'uppercase' },
  catName: { fontFamily: Fonts.bold, fontSize: 15, letterSpacing: -0.2 },
  catCount: { color: Colors.textDim, fontFamily: Fonts.regular, fontSize: 11 },
  catExploreBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, alignSelf: 'flex-start', marginTop: 4 },
  catExploreText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 11 },

  // Product
  prodCard: { width: W * 0.48, borderRadius: 16, backgroundColor: '#fff', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 10, elevation: 3 },
  prodImgWrap: { height: 150, backgroundColor: Colors.mint, position: 'relative' },
  prodImg: { width: '100%', height: '100%' },
  discBadge: { position: 'absolute', top: 8, left: 8, backgroundColor: Colors.red, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  discText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 9 },
  oosOverlay: { position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  oosText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 11, letterSpacing: 0.5 },
  wishBtn: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 99, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  prodInfo: { padding: 10, gap: 2 },
  prodCat: { color: Colors.sage, fontFamily: Fonts.bold, fontSize: 9, letterSpacing: 0.8, textTransform: 'uppercase' },
  prodName: { color: Colors.forest, fontFamily: Fonts.bold, fontSize: 13, lineHeight: 17 },
  prodPrice: { color: Colors.forest, fontFamily: Fonts.displayBold, fontSize: 18 },
  prodMrp: { color: 'rgba(26,46,30,0.35)', fontFamily: Fonts.regular, fontSize: 11, textDecorationLine: 'line-through' },
  addBtn: { marginHorizontal: 10, marginBottom: 10, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  addBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 12 },

  // Trust
  trustStrip: { borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingVertical: 18, borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.06)' },
  trustItem: { alignItems: 'center', gap: 2 },
  trustVal: { color: '#6ee7b7', fontFamily: Fonts.displayBold, fontSize: 26 },
  trustLbl: { color: 'rgba(148,163,184,0.8)', fontFamily: Fonts.bold, fontSize: 9, letterSpacing: 0.8, textTransform: 'uppercase' },
  trustDivider: { width: 0.5, height: 30, backgroundColor: 'rgba(255,255,255,0.07)' },

  // Why
  whyCard: { width: (W - 32 - 10) / 2, backgroundColor: '#111711', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 18, padding: 14, gap: 6 },
  whyIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  whyTitle: { color: '#f1f5f9', fontFamily: Fonts.bold, fontSize: 13 },
  whyBody: { color: '#94a3b8', fontFamily: Fonts.regular, fontSize: 11, lineHeight: 16 },

  // Review
  reviewCard: { width: W * 0.76, backgroundColor: '#141a14', borderRadius: 20, borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden', padding: 16, gap: 0 },
  reviewAccent: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
  reviewQuote: { position: 'absolute', top: 8, right: 12, color: 'rgba(16,185,129,0.25)', fontSize: 48, fontFamily: Fonts.displayBold, lineHeight: 48 },
  reviewAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  reviewInitials: { color: '#fff', fontFamily: Fonts.bold, fontSize: 13 },
  reviewName: { color: '#f1f5f9', fontFamily: Fonts.bold, fontSize: 14 },
  verifiedPill: { alignSelf: 'flex-start', backgroundColor: 'rgba(16,185,129,0.15)', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, marginTop: 2 },
  verifiedText: { color: '#34d399', fontFamily: Fonts.medium, fontSize: 10 },
  reviewComment: { color: '#cbd5e1', fontFamily: Fonts.regular, fontSize: 12.5, lineHeight: 19, fontStyle: 'italic', marginTop: 4 },
  reviewProdRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, paddingTop: 10, borderTopWidth: 0.5, borderTopColor: 'rgba(255,255,255,0.06)' },
  reviewProd: { color: '#34d399', fontFamily: Fonts.medium, fontSize: 11, flex: 1 },

  // Final CTA
  finalCta: { marginHorizontal: 16, paddingTop: 20, alignItems: 'center', gap: 14 },
  finalCtaText: { color: '#94a3b8', fontFamily: Fonts.regular, fontSize: 14, textAlign: 'center' },
  finalCtaBtn: { paddingHorizontal: 32, paddingVertical: 15, borderRadius: 99 },
  finalCtaBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },

  // Floating header
  floatHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 99, overflow: 'hidden' },
  floatLogo: { color: '#fff', fontFamily: Fonts.displayBold, fontSize: 18 },

  // Bottom nav
  bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', flexDirection: 'row', justifyContent: 'space-around', paddingTop: 8, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.08)', shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 8 },
  navItem: { alignItems: 'center', gap: 3 },
  navLabel: { fontSize: 9, fontFamily: Fonts.medium },
  navLabelActive: { color: Colors.forest },
  navLabelInactive: { color: '#9ca3af' },
})