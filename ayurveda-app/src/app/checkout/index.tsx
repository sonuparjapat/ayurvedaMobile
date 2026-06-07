// src/app/checkout/index.tsx
// GET /users/address → { data: Address[] }
// GET /admin/settings → { data: Setting[] }  (delivery_charge, platform_fee, free_delivery_limit)
// POST /orders/create { shipping, addressId, paymentMethod, pricing } → { success, orderId, razorpay? }
// POST /orders/verify { razorpay_payment_id, razorpay_order_id, razorpay_signature, orderId }
// POST /cart/merge { sessionId } (if guest)
// install: npx expo install expo-web-browser

import React, { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator, Alert, Dimensions, KeyboardAvoidingView,
  Platform, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, TouchableOpacity, View, Modal, Pressable,
} from 'react-native'
import Animated, { FadeIn, FadeInDown, SlideInRight } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import api from '../../api/axios'
import { useStore } from '../../store'
import { Colors, Fonts } from '../../constants/theme'

const { width: W } = Dimensions.get('window')

interface Address {
  id: number; street: string; city: string; state: string; pincode: string; isDefault?: boolean
}
interface Setting { key: string; value: string; type: string }

type PayMethod = 'cod' | 'online'
type Step = 1 | 2 | 3  // 1=address, 2=payment, 3=success

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets()
  const { user, cartData, setCartData, setAuthOpen } = useStore()

  const [step, setStep] = useState<Step>(1)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddr, setSelectedAddr] = useState<Address | null>(null)
  const [settings, setSettings] = useState<Setting[]>([])
  const [payMethod, setPayMethod] = useState<PayMethod>('cod')
  const [processing, setProcessing] = useState(false)
  const [loadingInit, setLoadingInit] = useState(true)
  const [orderNo, setOrderNo] = useState('')
  const [paidAmount, setPaidAmount] = useState(0)

  useEffect(() => {
    if (!user) { setAuthOpen(true); router.back(); return }
    init()
  }, [user])

  const init = async () => {
    setLoadingInit(true)
    try {
      const [addrRes, settingRes] = await Promise.allSettled([
        api.get('/users/address'),
        api.get('/admin/settings'),
      ])
      if (addrRes.status === 'fulfilled') {
        const list: Address[] = addrRes.value.data?.data || []
        setAddresses(list)
        const def = list.find(a => a.isDefault) || list[0]
        if (def) setSelectedAddr(def)
        if (list.length === 0) {
          Alert.alert('No Address', 'Please add a delivery address first.', [
            { text: 'OK', onPress: () => { router.push('/account'); } }
          ])
        }
      }
      if (settingRes.status === 'fulfilled') {
        setSettings(settingRes.value.data?.data || [])
      }
    } catch {} finally { setLoadingInit(false) }
  }

  // Parse settings
  const chargesMap = useMemo(() => {
    return (settings || []).reduce((acc: any, item: Setting) => {
      let value: any = item.value
      if (item.type === 'number') value = Number(value)
      if (item.type === 'boolean') value = value === 'true'
      acc[item.key] = value
      return acc
    }, {})
  }, [settings])

  // Cart calculations — match exactly to web checkout
  const { subtotal, tax, delivery, platformFee, total } = useMemo(() => {
    let cartSubtotal = 0
    let cartTax = 0
    ;(cartData.items || []).forEach(item => {
      const price = Number(item.price) || 0
      const qty = Number(item.quantity) || 1
      const gst = Number((item as any).gst_percent || 0)
      cartSubtotal += price * qty
      cartTax += (price * qty * gst) / 100
    })
    const deliveryCharge = Number(chargesMap.delivery_charge || 0)
    const platformCharge = Number(chargesMap.platform_fee || 0)
    const freeLimit = Number(chargesMap.free_delivery_limit || 499)
    const finalDelivery = cartSubtotal >= freeLimit ? 0 : deliveryCharge
    const finalTotal = cartSubtotal + cartTax + finalDelivery + platformCharge
    return {
      subtotal: +cartSubtotal.toFixed(2),
      tax: +cartTax.toFixed(2),
      delivery: +finalDelivery.toFixed(2),
      platformFee: +platformCharge.toFixed(2),
      total: +finalTotal.toFixed(2),
    }
  }, [cartData, chargesMap])

  const placeOrder = async () => {
    if (!selectedAddr) { Alert.alert('Required', 'Select a delivery address'); return }
    if (processing) return
    setProcessing(true)
    try {
      const shipping = {
        name: user?.name || '',
        phone: user?.phone || '',
        address: `${selectedAddr.street}, ${selectedAddr.city}, ${selectedAddr.state} - ${selectedAddr.pincode}`,
      }
      const res = await api.post('/orders/create', {
        shipping,
        addressId: selectedAddr.id,
        paymentMethod: payMethod,
        pricing: { subtotal, tax, delivery, platformFee, total },
      })

      if (!res.data?.success) throw new Error(res.data?.message || 'Order failed')

      const orderId = res.data.orderId

      if (payMethod === 'cod') {
        setPaidAmount(total)
        setOrderNo('ORD' + orderId)
        setStep(3)
        // clear cart
        setCartData({ items: [], subtotal: 0, totalItems: 0 })
        return
      }

      // Online — Razorpay
      // NOTE: Razorpay WebView integration requires expo-web-browser or react-native-razorpay
      // For now we show alert with payment info — integrate RN Razorpay SDK per your setup
      const razorpay = res.data.razorpay
      Alert.alert(
        'Online Payment',
        `Order created! Razorpay Order ID: ${razorpay?.id}\nAmount: ₹${(razorpay?.amount || 0) / 100}\n\nIntegrate Razorpay SDK to complete payment.`,
        [{ text: 'OK' }]
      )

    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Something went wrong'
      Alert.alert('Error', msg)
    } finally { setProcessing(false) }
  }

  if (loadingInit) return (
    <View style={{ flex: 1, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={Colors.forest} size="large" />
    </View>
  )

  // ── SUCCESS STATE ──────────────────────────────────────────────────────────
  if (step === 3) return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0a1f14', Colors.forest]} style={{ paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: 20 }}>
        <Text style={{ color: '#fff', fontFamily: Fonts.displayBold, fontSize: 22 }}>Order Placed!</Text>
      </LinearGradient>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Animated.View entering={FadeIn.delay(100)} style={ss.successOrb}>
          <Text style={{ fontSize: 48 }}>✅</Text>
        </Animated.View>

        <Animated.Text entering={FadeInDown.delay(200)} style={ss.successTitle}>Order Confirmed</Animated.Text>
        <Animated.View entering={FadeInDown.delay(280)} style={ss.orderBadge}>
          <Text style={{ fontSize: 14 }}>📦</Text>
          <Text style={ss.orderBadgeText}>#{orderNo}</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(360)} style={ss.paidBox}>
          <Text style={ss.paidLabel}>TOTAL PAID</Text>
          <Text style={ss.paidAmount}>₹{paidAmount.toFixed(2)}</Text>
        </Animated.View>

        <Animated.Text entering={FadeInDown.delay(440)} style={ss.successSub}>
          Your Ayurvedic essentials are being lovingly prepared and will arrive soon.
        </Animated.Text>

        <Animated.View entering={FadeInDown.delay(520)} style={{ width: '100%', gap: 10 }}>
          <TouchableOpacity onPress={() => router.replace('/')} style={{ borderRadius: 14, overflow: 'hidden' }}>
            <LinearGradient colors={[Colors.gold, '#a07830']} style={ss.successBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={ss.successBtnText}>✨  Continue Shopping</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/account')} style={ss.ordersBtn}>
            <Text style={ss.ordersBtnText}>View My Orders</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

        {/* Header */}
        <LinearGradient colors={['#0a1f14', Colors.forest]} style={[ss.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={() => step === 1 ? router.back() : setStep(s => (s - 1) as Step)} style={ss.backBtn}>
            <Text style={{ color: '#fff', fontSize: 18 }}>←</Text>
          </TouchableOpacity>
          <Text style={ss.headerTitle}>Checkout</Text>
          <Text style={ss.headerSub}>Secure Payment</Text>

          {/* Progress */}
          <View style={ss.progressRow}>
            {[1, 2].map(s => (
              <React.Fragment key={s}>
                <View style={[ss.progressStep, step >= s && ss.progressStepActive]}>
                  <Text style={[ss.progressStepText, step >= s && ss.progressStepTextActive]}>
                    {step > s ? '✓' : s}
                  </Text>
                </View>
                {s < 2 && <View style={[ss.progressLine, step > s && ss.progressLineActive]} />}
              </React.Fragment>
            ))}
          </View>
          <View style={ss.progressLabels}>
            <Text style={ss.progressLabel}>Delivery</Text>
            <View style={{ flex: 1 }} />
            <Text style={ss.progressLabel}>Payment</Text>
          </View>
        </LinearGradient>

        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

          {/* ── STEP 1: ADDRESS ── */}
          {step === 1 && (
            <Animated.View entering={FadeInDown.duration(400)}>
              <Text style={ss.stepTitle}>Select Delivery Address</Text>

              {addresses.length === 0 ? (
                <View style={ss.noAddrBox}>
                  <Text style={{ fontSize: 32, marginBottom: 10 }}>📍</Text>
                  <Text style={ss.noAddrTitle}>No address found</Text>
                  <Text style={ss.noAddrSub}>Please add one from your account</Text>
                  <TouchableOpacity onPress={() => router.push('/account')} style={{ marginTop: 14, borderRadius: 11, overflow: 'hidden' }}>
                    <LinearGradient colors={[Colors.forest, Colors.moss]} style={{ paddingHorizontal: 24, paddingVertical: 12 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                      <Text style={{ color: '#fff', fontFamily: Fonts.bold }}>Add Address</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              ) : (
                addresses.map(addr => (
                  <TouchableOpacity key={addr.id} onPress={() => setSelectedAddr(addr)}
                    style={[ss.addrCard, selectedAddr?.id === addr.id && ss.addrCardActive]}>
                    <View style={[ss.addrRadio, selectedAddr?.id === addr.id && ss.addrRadioActive]}>
                      {selectedAddr?.id === addr.id && <View style={ss.addrRadioDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      {addr.isDefault && <View style={ss.defaultBadge}><Text style={ss.defaultBadgeText}>⭐ Default</Text></View>}
                      <Text style={ss.addrText}>{addr.street}</Text>
                      <Text style={ss.addrText}>{addr.city}, {addr.state} — {addr.pincode}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}

              {/* Order summary card */}
              <View style={ss.summaryCard}>
                <Text style={ss.summaryCardTitle}>Order Summary</Text>
                {cartData.items.map((item, i) => (
                  <View key={i} style={ss.summaryItem}>
                    <View style={ss.summaryItemDot} />
                    <Text style={ss.summaryItemName} numberOfLines={1}>{item.name}</Text>
                    <Text style={ss.summaryItemQty}>×{item.quantity}</Text>
                    <Text style={ss.summaryItemPrice}>₹{item.price}</Text>
                  </View>
                ))}
                <View style={ss.summaryDivider} />
                <SummaryRow label="Subtotal" val={`₹${subtotal}`} />
                {tax > 0 && <SummaryRow label="GST" val={`₹${tax.toFixed(2)}`} />}
                {platformFee > 0 && <SummaryRow label="Platform Fee" val={`₹${platformFee}`} />}
                <SummaryRow label="Delivery" val={delivery === 0 ? 'FREE' : `₹${delivery}`} valColor={delivery === 0 ? Colors.sage : undefined} />
                <View style={ss.summaryDivider} />
                <SummaryRow label="Total" val={`₹${total}`} bold />
              </View>

              <TouchableOpacity onPress={() => { if (!selectedAddr) { Alert.alert('Required', 'Select address'); return }; setStep(2) }}
                disabled={addresses.length === 0} style={{ borderRadius: 14, overflow: 'hidden', marginTop: 8 }}>
                <LinearGradient colors={[Colors.forest, Colors.moss]} style={ss.nextBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                  <Text style={ss.nextBtnText}>Continue to Payment →</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* ── STEP 2: PAYMENT ── */}
          {step === 2 && (
            <Animated.View entering={SlideInRight.duration(350)}>
              {/* Selected address chip */}
              {selectedAddr && (
                <View style={ss.selectedAddrChip}>
                  <Text style={{ fontSize: 16 }}>📍</Text>
                  <Text style={ss.selectedAddrText} numberOfLines={1}>
                    {selectedAddr.street}, {selectedAddr.city} — {selectedAddr.pincode}
                  </Text>
                  <TouchableOpacity onPress={() => setStep(1)}>
                    <Text style={{ color: Colors.gold, fontFamily: Fonts.bold, fontSize: 12 }}>Edit</Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={ss.stepTitle}>Choose Payment Method</Text>

              {/* Payment options */}
              <View style={{ gap: 12, marginBottom: 20 }}>
                {[
                  { key: 'cod', emoji: '💵', title: 'Cash on Delivery', sub: 'Pay when it arrives' },
                  { key: 'online', emoji: '💳', title: 'Online Payment', sub: 'UPI, Cards, NetBanking via Razorpay' },
                ].map(opt => (
                  <TouchableOpacity key={opt.key} onPress={() => setPayMethod(opt.key as PayMethod)}
                    style={[ss.payOption, payMethod === opt.key && ss.payOptionActive]}>
                    <View style={[ss.payRadio, payMethod === opt.key && ss.payRadioActive]}>
                      {payMethod === opt.key && <View style={ss.payRadioDot} />}
                    </View>
                    <Text style={{ fontSize: 28 }}>{opt.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={ss.payTitle}>{opt.title}</Text>
                      <Text style={ss.paySub}>{opt.sub}</Text>
                    </View>
                    {payMethod === opt.key && <Text style={{ color: Colors.sage, fontSize: 18 }}>✓</Text>}
                  </TouchableOpacity>
                ))}
              </View>

              {/* Final amount */}
              <View style={ss.finalBox}>
                <LinearGradient colors={['#0d120d', '#111711']} style={ss.finalBoxInner}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={ss.finalLabel}>Total to Pay</Text>
                    <Text style={ss.finalAmount}>₹{total.toFixed(2)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 14, marginTop: 14 }}>
                    {['🔒 SSL Secure', '🛡️ Protected', '🌿 Organic'].map(b => (
                      <Text key={b} style={ss.finalBadge}>{b}</Text>
                    ))}
                  </View>
                </LinearGradient>
              </View>

              <TouchableOpacity onPress={placeOrder} disabled={processing} style={{ borderRadius: 14, overflow: 'hidden', marginTop: 4 }}>
                <LinearGradient
                  colors={payMethod === 'cod' ? [Colors.forest, Colors.moss] : [Colors.gold, '#a07830']}
                  style={ss.nextBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                >
                  {processing ? <ActivityIndicator color="#fff" /> :
                    <Text style={ss.nextBtnText}>
                      {payMethod === 'cod' ? '📦  Place Order' : '🔒  Pay Securely'}
                    </Text>
                  }
                </LinearGradient>
              </TouchableOpacity>

              <View style={ss.secureRow}>
                <Text style={ss.secureText}>🔒 256-bit SSL encrypted · Your data is safe</Text>
              </View>
            </Animated.View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

function SummaryRow({ label, val, bold, valColor }: { label: string; val: string; bold?: boolean; valColor?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
      <Text style={{ fontFamily: bold ? Fonts.bold : Fonts.regular, fontSize: bold ? 15 : 13, color: bold ? Colors.forest : Colors.textDim }}>{label}</Text>
      <Text style={{ fontFamily: bold ? Fonts.bold : Fonts.medium, fontSize: bold ? 17 : 13, color: valColor || (bold ? Colors.gold : Colors.forest) }}>{val}</Text>
    </View>
  )
}

const ss = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 16 },
  backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  headerTitle: { color: '#fff', fontFamily: Fonts.bold, fontSize: 22 },
  headerSub: { color: 'rgba(255,255,255,0.45)', fontFamily: Fonts.regular, fontSize: 12, marginBottom: 16 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  progressStep: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  progressStepActive: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  progressStepText: { color: 'rgba(255,255,255,0.5)', fontFamily: Fonts.bold, fontSize: 14 },
  progressStepTextActive: { color: Colors.forest },
  progressLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.15)' },
  progressLineActive: { backgroundColor: Colors.gold },
  progressLabels: { flexDirection: 'row', marginTop: 6 },
  progressLabel: { color: 'rgba(255,255,255,0.5)', fontFamily: Fonts.medium, fontSize: 10 },
  stepTitle: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.forest, marginBottom: 16 },
  noAddrBox: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', marginBottom: 20, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  noAddrTitle: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.forest },
  noAddrSub: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDim, marginTop: 4 },
  addrCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.07)' },
  addrCardActive: { borderColor: Colors.forest, backgroundColor: Colors.mint },
  addrRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.textDim, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  addrRadioActive: { borderColor: Colors.forest },
  addrRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.forest },
  defaultBadge: { backgroundColor: Colors.mint, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start', marginBottom: 4 },
  defaultBadgeText: { fontFamily: Fonts.bold, fontSize: 9, color: Colors.sage },
  addrText: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.forest, lineHeight: 20 },
  summaryCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)', marginTop: 16 },
  summaryCardTitle: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.forest, marginBottom: 12, letterSpacing: 0.3 },
  summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  summaryItemDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.gold },
  summaryItemName: { flex: 1, fontFamily: Fonts.regular, fontSize: 12, color: Colors.forest },
  summaryItemQty: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  summaryItemPrice: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.forest },
  summaryDivider: { height: 0.5, backgroundColor: 'rgba(0,0,0,0.08)', marginVertical: 10 },
  nextBtn: { paddingVertical: 15, borderRadius: 14, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  nextBtnText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 15 },
  selectedAddrChip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: Colors.mint, borderRadius: 12, padding: 12, marginBottom: 20, borderWidth: 0.5, borderColor: '#bbf7d0' },
  selectedAddrText: { flex: 1, fontFamily: Fonts.medium, fontSize: 12, color: Colors.forest },
  payOption: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.08)' },
  payOptionActive: { borderColor: Colors.forest, backgroundColor: Colors.mint },
  payRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: Colors.textDim, alignItems: 'center', justifyContent: 'center' },
  payRadioActive: { borderColor: Colors.forest },
  payRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.forest },
  payTitle: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.forest },
  paySub: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.textDim, marginTop: 2 },
  finalBox: { borderRadius: 18, overflow: 'hidden', marginBottom: 16 },
  finalBoxInner: { padding: 16 },
  finalLabel: { color: 'rgba(255,255,255,0.5)', fontFamily: Fonts.medium, fontSize: 13 },
  finalAmount: { color: Colors.gold, fontFamily: Fonts.displayBold, fontSize: 28 },
  finalBadge: { color: 'rgba(255,255,255,0.4)', fontFamily: Fonts.regular, fontSize: 10 },
  secureRow: { alignItems: 'center', marginTop: 12 },
  secureText: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.textDim },
  // Success
  successOrb: { width: 110, height: 110, borderRadius: 55, backgroundColor: Colors.mint, alignItems: 'center', justifyContent: 'center', marginBottom: 20, borderWidth: 2, borderColor: Colors.sage },
  successTitle: { fontFamily: Fonts.displayBold, fontSize: 32, color: Colors.forest, marginBottom: 10, textAlign: 'center' },
  orderBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.mint, borderRadius: 99, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 0.5, borderColor: '#bbf7d0', marginBottom: 20 },
  orderBadgeText: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.forest },
  paidBox: { backgroundColor: Colors.dark, borderRadius: 18, padding: 20, alignItems: 'center', marginBottom: 20, width: '100%' },
  paidLabel: { color: 'rgba(255,255,255,0.4)', fontFamily: Fonts.bold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 6 },
  paidAmount: { color: Colors.gold, fontFamily: Fonts.displayBold, fontSize: 40 },
  successSub: { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDim, textAlign: 'center', lineHeight: 21, marginBottom: 28 },
  successBtn: { paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  successBtnText: { color: Colors.forest, fontFamily: Fonts.bold, fontSize: 15 },
  ordersBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(26,46,30,0.2)' },
  ordersBtnText: { color: Colors.forest, fontFamily: Fonts.bold, fontSize: 14 },
})