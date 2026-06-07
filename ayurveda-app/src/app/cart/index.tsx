// src/app/cart/index.tsx
// GET /cart → { items:[], subtotal, totalItems }
// PUT /cart { productId, quantity } → update qty
// DELETE /cart/:productId → remove item

import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator, Alert, Dimensions, FlatList, Image,
  StatusBar, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native'
import Animated, { FadeInDown, FadeOutLeft, Layout } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import api from '../../api/axios'
import { useStore } from '../../store'
import { Colors, Fonts } from '../../constants/theme'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getGuestSession } from '@/utils/guestSession'

const { width: W } = Dimensions.get('window')

export default function CartScreen() {
  const insets = useSafeAreaInsets()
  const { cartData, setCartData, user, setAuthOpen } = useStore()
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  useEffect(() => { fetchCart() }, [])

 const fetchCart = async () => {
  try {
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

  }catch (e: any) {
  const code = e?.response?.data?.code

  if (
    code === 'SESSION_EXPIRED' ||
    code === 'INVALID_SESSION'
  ) {
    await AsyncStorage.removeItem(
      'guest_session_id'
    )

    await getGuestSession(true)

    return fetchCart()
  }

  console.log(e)
} finally {
    setLoading(false)
  }
}

  const updateQty = async (productId: number, newQty: number, stock: number) => {
    if (newQty < 1) { removeItem(productId); return }
    const finalQty = Math.min(newQty, stock)
    setUpdatingId(productId)
    try {
      const payload: any = {
  productId,
  quantity: finalQty
}

if (!user?.id) {
  payload.sessionId =
    await AsyncStorage.getItem(
      'guest_session_id'
    )
}

await api.put('/cart', payload)
      
      fetchCart()
    } catch (e: any) { Alert.alert('Error', e?.response?.data?.message || 'Failed') }
    finally { setUpdatingId(null) }
  }

  const removeItem = async (productId: number) => {
    setUpdatingId(productId)
    try {
   let url = `/cart/${productId}`

if (!user?.id) {
  const sessionId =
    await AsyncStorage.getItem(
      'guest_session_id'
    )

  if (sessionId) {
    url += `?sessionId=${sessionId}`
  }
}

await api.delete(url)
      fetchCart()
    } catch {} finally { setUpdatingId(null) }
  }

  const items = cartData.items
  const subtotal = cartData.subtotal
  const delivery = subtotal >= 499 ? 0 : 49
  const total = subtotal + delivery

  if (loading) return (
    <View style={{ flex: 1, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={Colors.forest} size="large" />
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient colors={[Colors.forest, '#0f2018']} style={[ss.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={ss.backBtn}>
          <Text style={{ color: '#fff', fontSize: 18 }}>←</Text>
        </TouchableOpacity>
        <Text style={ss.headerTitle}>My Cart</Text>
        <Text style={ss.headerCount}>{items.length} item{items.length !== 1 ? 's' : ''}</Text>
      </LinearGradient>

      {items.length === 0 ? (
        <View style={ss.emptyWrap}>
          <Text style={ss.emptyEmoji}>🛒</Text>
          <Text style={ss.emptyTitle}>Your cart is empty</Text>
          <Text style={ss.emptySub}>Add something healthy ✨</Text>
          <TouchableOpacity onPress={() => router.push('/products')} style={{ marginTop: 20 }}>
            <LinearGradient colors={[Colors.forest, Colors.moss]} style={ss.shopBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={ss.shopBtnText}>Shop Now →</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={item => String(item.id)}
            contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 220 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item, index }) => (
              <Animated.View entering={FadeInDown.delay(index * 60)} exiting={FadeOutLeft} layout={Layout.springify()} style={ss.cartCard}>
                <Image source={{ uri: item.images?.[0] || '' }} style={ss.cartImg} resizeMode="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={ss.cartName} numberOfLines={2}>{item.name}</Text>
                  <Text style={ss.cartPrice}>₹{item.price}</Text>
                  <View style={ss.qtyRow}>
                    <TouchableOpacity onPress={() => updateQty(item.product_id, item.quantity - 1, item.inventory)} style={ss.qtyBtn}>
                      <Text style={ss.qtyBtnText}>−</Text>
                    </TouchableOpacity>
                    <Text style={ss.qtyVal}>
                      {updatingId === item.product_id ? '...' : item.quantity}
                    </Text>
                    <TouchableOpacity onPress={() => updateQty(item.product_id, item.quantity + 1, item.inventory)} style={[ss.qtyBtn, { backgroundColor: Colors.forest }]}>
                      <Text style={[ss.qtyBtnText, { color: '#fff' }]}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <TouchableOpacity onPress={() => removeItem(item.product_id)} style={ss.delBtn}>
                  <Text style={{ fontSize: 18 }}>🗑️</Text>
                </TouchableOpacity>
              </Animated.View>
            )}
          />

          {/* Summary + checkout */}
          <View style={[ss.summaryWrap, { paddingBottom: insets.bottom + 12 }]}>
            <LinearGradient colors={['#0d120d', '#111711']} style={ss.summaryBox}>
              <View style={ss.summaryRow}>
                <Text style={ss.summaryLabel}>Subtotal</Text>
                <Text style={ss.summaryVal}>₹{subtotal.toFixed(2)}</Text>
              </View>
              <View style={ss.summaryRow}>
                <Text style={ss.summaryLabel}>Delivery</Text>
                {delivery === 0
                  ? <View style={ss.freePill}><Text style={ss.freePillText}>FREE</Text></View>
                  : <Text style={ss.summaryVal}>₹{delivery}</Text>
                }
              </View>
              {delivery > 0 && (
                <Text style={ss.freeHint}>Add ₹{499 - subtotal} more for free delivery</Text>
              )}
              <View style={[ss.summaryRow, ss.totalRow]}>
                <Text style={ss.totalLabel}>Total</Text>
                <Text style={ss.totalVal}>₹{total.toFixed(2)}</Text>
              </View>
            </LinearGradient>

            <TouchableOpacity
              onPress={() => {
                if (!user) { setAuthOpen(true); return }
                router.push('/checkout')
              }}
              activeOpacity={0.87}
            >
              <LinearGradient colors={[Colors.forest, Colors.moss]} style={ss.checkoutBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={{ fontSize: 18 }}>🔒</Text>
                <Text style={ss.checkoutText}>Proceed to Checkout</Text>
                <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 16 }}>→</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/products')} style={ss.continueBtn}>
              <Text style={ss.continueText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  )
}

const ss = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 14 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, color: '#fff', fontFamily: Fonts.bold, fontSize: 17 },
  headerCount: { color: 'rgba(255,255,255,0.5)', fontFamily: Fonts.medium, fontSize: 12 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  emptyEmoji: { fontSize: 64, marginBottom: 16 },
  emptyTitle: { fontFamily: Fonts.bold, fontSize: 20, color: Colors.forest, marginBottom: 6 },
  emptySub: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textDim, textAlign: 'center' },
  shopBtn: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 },
  shopBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
  cartCard: { backgroundColor: '#fff', borderRadius: 16, padding: 12, flexDirection: 'row', gap: 12, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  cartImg: { width: 80, height: 80, borderRadius: 12, backgroundColor: Colors.mint },
  cartName: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.forest, lineHeight: 18, marginBottom: 4 },
  cartPrice: { fontFamily: Fonts.displayBold, fontSize: 18, color: Colors.forest, marginBottom: 8 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  qtyBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#f0f4f0', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 16, color: Colors.forest, fontFamily: Fonts.bold },
  qtyVal: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.forest, minWidth: 20, textAlign: 'center' },
  delBtn: { alignSelf: 'flex-start', padding: 4 },
  summaryWrap: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 12, backgroundColor: Colors.cream, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.08)' },
  summaryBox: { borderRadius: 18, padding: 16, marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  summaryLabel: { fontFamily: Fonts.regular, fontSize: 13, color: 'rgba(255,255,255,0.5)' },
  summaryVal: { fontFamily: Fonts.medium, fontSize: 13, color: '#fff' },
  freePill: { backgroundColor: 'rgba(16,185,129,0.2)', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 2 },
  freePillText: { color: '#6ee7b7', fontFamily: Fonts.bold, fontSize: 11 },
  freeHint: { fontFamily: Fonts.regular, fontSize: 10, color: 'rgba(255,255,255,0.3)', marginBottom: 8 },
  totalRow: { borderTopWidth: 0.5, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12, marginBottom: 0 },
  totalLabel: { fontFamily: Fonts.bold, fontSize: 16, color: '#fff' },
  totalVal: { fontFamily: Fonts.displayBold, fontSize: 24, color: Colors.gold },
  checkoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 15, borderRadius: 14, marginBottom: 10 },
  checkoutText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 15 },
  continueBtn: { alignItems: 'center', paddingVertical: 10 },
  continueText: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.textDim },
})