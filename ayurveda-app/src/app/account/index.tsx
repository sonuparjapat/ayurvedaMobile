

import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator, Alert, Modal, Pressable, ScrollView,
  StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import api from '../../api/axios'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useStore } from '../../store'
import { Colors, Fonts } from '../../constants/theme'

interface Order {
  id: number
  invoice_no?: string
  status: number
  total_amount: string
  created_at: string
  items: { name: string; quantity: number; price: string; image?: string }[]
}

interface Address {
  id: number
  street: string
  city: string
  state: string
  pincode: string
  isDefault?: boolean
}

const ORDER_STATUS: Record<number, { label: string; color: string; emoji: string }> = {
  0: { label: 'Pending',           color: '#f59e0b', emoji: '🕐' },
  1: { label: 'Confirmed',         color: '#3b82f6', emoji: '✅' },
  2: { label: 'Processing',        color: '#8b5cf6', emoji: '⚙️' },
  3: { label: 'Shipped',           color: '#06b6d4', emoji: '🚢' },
  4: { label: 'Out for Delivery',  color: '#f97316', emoji: '🚚' },
  5: { label: 'Delivered',         color: '#10b981', emoji: '📦' },
  6: { label: 'Cancelled',         color: '#ef4444', emoji: '❌' },
  7: { label: 'Return Requested',  color: '#f59e0b', emoji: '↩️' },
  8: { label: 'Refund',            color: '#8b5cf6', emoji: '💰' },
  9: { label: 'Refunded',          color: '#10b981', emoji: '✔️' },
}

const TABS = ['Profile', 'Orders', 'Addresses']

export default function AccountScreen() {
  const insets = useSafeAreaInsets()
  // ── Read cartCount from top-level store key, NOT cartData.cartCount ─────────
  const user      = useStore((s) => s.user)
  const cartCount = useStore((s) => s.cartCount)
  const { setUser, setAuthOpen, setCartData } = useStore()

  const [activeTab, setActiveTab] = useState('Profile')
  const [orders, setOrders] = useState<Order[]>([])
  const [addresses, setAddresses] = useState<Address[]>([])
  const [loading, setLoading] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [showAddAddr, setShowAddAddr] = useState(false)
  const [addrForm, setAddrForm] = useState({ street: '', city: '', state: '', pincode: '',email:"" })
  const [savingAddr, setSavingAddr] = useState(false)

  useEffect(() => {
    if (!user) return
    if (activeTab === 'Orders')    fetchOrders()
    if (activeTab === 'Addresses') fetchAddresses()
  }, [activeTab, user])
useEffect(() => {
  if (user?.email) {
    setAddrForm((prev:any) => ({
      ...prev,
      email: prev.email || user.email,
    }))
  }
}, [user])
  const fetchOrders = async () => {
    setLoading(true)
    try {
      const res = await api.get('/orders/my-orders')
      setOrders(res.data?.data || [])
    } catch {} finally { setLoading(false) }
  }

  const fetchAddresses = async () => {
    setLoading(true)
    try {
      const res = await api.get('/users/address')
      setAddresses(res.data?.data || [])
    } catch {} finally { setLoading(false) }
  }

  const addAddress = async () => {
    console.log(addrForm,"comingsssssssss")
   if (
  !addrForm.street ||
  !addrForm.city ||
  !addrForm.state ||
  !addrForm.pincode ||
  !addrForm.email
) {
      Alert.alert('Required', 'Fill all fields'); return
    }
    setSavingAddr(true)
    try {
   const res=   await api.post('/users/address', addrForm)
      console.log(res,'response')
      setShowAddAddr(false)
      setAddrForm({ street: '', city: '', state: '', pincode: '' })
      fetchAddresses()
    } catch (e: any) {
      console.log(e?.response?.data,"dataaaaaa")
      Alert.alert('Error', e?.response?.data?.message || 'Failed')
    } finally { setSavingAddr(false) }
  }

  const deleteAddress = (id: number) => {
    Alert.alert('Delete', 'Remove this address?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/users/address/${id}`)
            fetchAddresses()
          } catch {}
        },
      },
    ])
  }

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout', style: 'destructive',
        onPress: async () => {
          setLoggingOut(true)
          try {
            await api.post('/users/logout')
          } catch {}
          // ── Clear session cookie from AsyncStorage ──────────────────────────
  await AsyncStorage.removeItem('auth_token')
  await AsyncStorage.removeItem('user')
          setUser(null)
          // Clear cart in store
          setCartData({ items: [], subtotal: 0, totalItems: 0 })
          setLoggingOut(false)
          router.replace('/')
        },
      },
    ])
  }

  if (!user) return (
    <View style={{ flex: 1, backgroundColor: Colors.cream, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
      <Text style={{ fontSize: 64, marginBottom: 16 }}>👤</Text>
      <Text style={{ fontFamily: Fonts.bold, fontSize: 22, color: Colors.forest, marginBottom: 8 }}>Sign in to your account</Text>
      <Text style={{ fontFamily: Fonts.regular, fontSize: 14, color: Colors.textDim, textAlign: 'center', marginBottom: 24 }}>
        Access orders, wishlist, and more
      </Text>
      <TouchableOpacity onPress={() => router.push('/auth')} style={{ borderRadius: 13, overflow: 'hidden' }}>
        <LinearGradient colors={[Colors.forest, Colors.moss]} style={{ paddingHorizontal: 40, paddingVertical: 15 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <Text style={{ color: '#fff', fontFamily: Fonts.bold, fontSize: 15 }}>Sign In / Register</Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  )

  const initials = user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <LinearGradient colors={['#0a1f14', Colors.forest]} style={[ss.header, { paddingTop: insets.top + 8 }]}>
        <View style={ss.headerBlob} />

        <Animated.View entering={FadeIn.delay(100)} style={ss.avatarRow}>
          <LinearGradient colors={[Colors.sage, Colors.gold]} style={ss.avatar}>
            <Text style={ss.avatarText}>{initials}</Text>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={ss.userName}>{user.name}</Text>
            <Text style={ss.userEmail}>{user.email}</Text>
            {user.phone && <Text style={ss.userPhone}>📱 {user.phone}</Text>}
          </View>
          {/* Cart icon — uses cartCount from store top-level */}
          <TouchableOpacity onPress={() => router.push('/cart')} style={ss.cartIcon}>
            <Text style={{ fontSize: 20 }}>🛍️</Text>
            {cartCount > 0 && (
              <View style={ss.cartBadge}>
                <Text style={{ fontSize: 8, fontFamily: Fonts.bold, color: Colors.forest }}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)} style={ss.statsRow}>
          {[
            { label: 'Orders',    val: orders.length || '—',    emoji: '📦' },
            { label: 'Addresses', val: addresses.length || '—', emoji: '📍' },
            { label: 'Wishlist',  val: '❤️',                   emoji: '' },
          ].map((s, i) => (
            <View key={i} style={ss.statItem}>
              <Text style={ss.statVal}>{s.emoji} {s.val}</Text>
              <Text style={ss.statLabel}>{s.label}</Text>
            </View>
          ))}
        </Animated.View>

        <View style={ss.tabRow}>
          {TABS.map((t) => (
            <TouchableOpacity key={t} onPress={() => setActiveTab(t)} style={[ss.tab, activeTab === t && ss.tabActive]}>
              <Text style={[ss.tabText, activeTab === t && ss.tabTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

        {/* ── PROFILE ── */}
        {activeTab === 'Profile' && (
          <Animated.View entering={FadeInDown.duration(400)} style={ss.tabContent}>
            {[
              { emoji: '👤', label: 'Full Name',      value: user.name },
              { emoji: '📧', label: 'Email',           value: user.email },
              { emoji: '📱', label: 'Phone',           value: user.phone || 'Not set' },
              { emoji: '🔐', label: 'Account Status',  value: user.is_verified ? '✓ Verified' : '⚠️ Not Verified' },
            ].map((row, i) => (
              <View key={i} style={ss.infoRow}>
                <Text style={ss.infoEmoji}>{row.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={ss.infoLabel}>{row.label}</Text>
                  <Text style={ss.infoValue}>{row.value}</Text>
                </View>
              </View>
            ))}

            <Text style={ss.sectionTitle}>Quick Links</Text>
            {[
              { emoji: '📦', label: 'My Orders',         onPress: () => setActiveTab('Orders') },
              { emoji: '❤️', label: 'My Wishlist',       onPress: () => router.push('/wishlist') },
              { emoji: '🛍️', label: 'My Cart',           onPress: () => router.push('/cart') },
              { emoji: '📍', label: 'Manage Addresses',  onPress: () => setActiveTab('Addresses') },
            ].map((l, i) => (
              <TouchableOpacity key={i} onPress={l.onPress} style={ss.linkRow}>
                <Text style={{ fontSize: 20 }}>{l.emoji}</Text>
                <Text style={ss.linkLabel}>{l.label}</Text>
                <Text style={{ color: Colors.textDim, fontSize: 16 }}>›</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity onPress={handleLogout} disabled={loggingOut} style={ss.logoutBtn}>
              <Text style={ss.logoutText}>{loggingOut ? 'Logging out...' : '🚪 Logout'}</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* ── ORDERS ── */}
        {activeTab === 'Orders' && (
          <Animated.View entering={FadeInDown.duration(400)} style={ss.tabContent}>
            {loading ? (
              <ActivityIndicator color={Colors.forest} style={{ marginTop: 40 }} />
            ) : orders.length === 0 ? (
              <View style={ss.emptyState}>
                <Text style={{ fontSize: 48, marginBottom: 12 }}>📦</Text>
                <Text style={ss.emptyTitle}>No orders yet</Text>
                <Text style={ss.emptySub}>Your orders will appear here</Text>
                <TouchableOpacity onPress={() => router.push('/products')} style={{ marginTop: 20, borderRadius: 13, overflow: 'hidden' }}>
                  <LinearGradient colors={[Colors.forest, Colors.moss]} style={{ paddingHorizontal: 28, paddingVertical: 13 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={{ color: '#fff', fontFamily: Fonts.bold, fontSize: 14 }}>Shop Now</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : orders.map((order, i) => {
              const status = ORDER_STATUS[order.status] ?? ORDER_STATUS[0]
              return (
                <Animated.View key={order.id} entering={FadeInDown.delay(i * 60)} style={ss.orderCard}>
                  <View style={ss.orderHeader}>
                    <View>
                      <Text style={ss.orderNo}>#{order.invoice_no || `ORD-${order.id}`}</Text>
                      <Text style={ss.orderDate}>
                        {new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </Text>
                    </View>
                    <View style={[ss.statusBadge, { backgroundColor: status.color + '22', borderColor: status.color + '44' }]}>
                      <Text style={{ fontSize: 12 }}>{status.emoji}</Text>
                      <Text style={[ss.statusText, { color: status.color }]}>{status.label}</Text>
                    </View>
                  </View>

                  {order.items.slice(0, 2).map((item, j) => (
                    <View key={j} style={ss.orderItem}>
                      <View style={ss.orderItemDot} />
                      <Text style={ss.orderItemName} numberOfLines={1}>{item.name}</Text>
                      <Text style={ss.orderItemQty}>×{item.quantity}</Text>
                      <Text style={ss.orderItemPrice}>₹{item.price}</Text>
                    </View>
                  ))}
                  {order.items.length > 2 && (
                    <Text style={ss.moreItems}>+{order.items.length - 2} more items</Text>
                  )}

                  <View style={ss.orderFooter}>
                    <Text style={ss.orderTotalLabel}>Total Paid</Text>
                    <Text style={ss.orderTotal}>₹{parseFloat(order.total_amount).toFixed(2)}</Text>
                  </View>
                </Animated.View>
              )
            })}
          </Animated.View>
        )}

        {/* ── ADDRESSES ── */}
        {activeTab === 'Addresses' && (
          <Animated.View entering={FadeInDown.duration(400)} style={ss.tabContent}>
            <TouchableOpacity onPress={() => setShowAddAddr(true)} style={ss.addAddrBtn}>
              <LinearGradient colors={[Colors.forest, Colors.moss]} style={ss.addAddrGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={{ fontSize: 16, color: '#fff' }}>+</Text>
                <Text style={ss.addAddrText}>Add New Address</Text>
              </LinearGradient>
            </TouchableOpacity>

            {loading ? (
              <ActivityIndicator color={Colors.forest} style={{ marginTop: 30 }} />
            ) : addresses.length === 0 ? (
              <View style={ss.emptyState}>
                <Text style={{ fontSize: 48, marginBottom: 12 }}>📍</Text>
                <Text style={ss.emptyTitle}>No addresses saved</Text>
                <Text style={ss.emptySub}>Add your delivery address</Text>
              </View>
            ) : addresses.map((addr, i) => (
              <Animated.View key={addr.id} entering={FadeInDown.delay(i * 60)} style={ss.addrCard}>
                <View style={{ flex: 1 }}>
                  {addr.isDefault && (
                    <View style={ss.defaultBadge}>
                      <Text style={ss.defaultBadgeText}>⭐ Default</Text>
                    </View>
                  )}
                  <Text style={ss.addrText}>{addr.street}</Text>
                  <Text style={ss.addrText}>{addr.city}, {addr.state} — {addr.pincode}</Text>
                </View>
                <TouchableOpacity onPress={() => deleteAddress(addr.id)} hitSlop={8} style={{ padding: 4 }}>
                  <Text style={{ fontSize: 18 }}>🗑️</Text>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </Animated.View>
        )}
      </ScrollView>

      {/* Add Address Modal */}
      <Modal visible={showAddAddr} animationType="slide" transparent>
        <Pressable style={ss.modalBg} onPress={() => setShowAddAddr(false)} />
        <View style={[ss.modalSheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={ss.modalHandle} />
          <Text style={ss.modalTitle}>Add New Address</Text>

          {[
  { label: 'Street / House No.', key: 'street', placeholder: 'e.g. 12A, MG Road', multi: true },
  { label: 'City', key: 'city', placeholder: 'e.g. Mumbai' },
  { label: 'State', key: 'state', placeholder: 'e.g. Maharashtra' },
  {
    label: 'Email',
    key: 'email',
    placeholder: 'e.g. abc@gmail.com',
    keyboard: 'email-address',
  },
  { label: 'PIN Code', key: 'pincode', placeholder: 'e.g. 400001', keyboard: 'numeric' },
]?.map((f) => (
            <View key={f.key} style={{ marginBottom: 12 }}>
              <Text style={ss.addrFieldLabel}>{f.label}</Text>
              <TextInput
                style={[ss.addrField, f.multi && { height: 60, textAlignVertical: 'top' }]}
                placeholder={f.placeholder}
                placeholderTextColor={Colors.textDim}
                value={(addrForm as any)[f.key]}
                onChangeText={(t) => setAddrForm((prev) => ({ ...prev, [f.key]: t }))}
                keyboardType={(f as any).keyboard || 'default'}
                multiline={f.multi}
              />
            </View>
          ))}

          <TouchableOpacity onPress={addAddress} disabled={savingAddr} style={{ borderRadius: 13, overflow: 'hidden', marginTop: 8 }}>
            <LinearGradient colors={[Colors.forest, Colors.moss]} style={{ paddingVertical: 15, alignItems: 'center' }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={{ color: '#fff', fontFamily: Fonts.bold, fontSize: 15 }}>{savingAddr ? 'Saving...' : 'Save Address'}</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  )
}

const ss = StyleSheet.create({
  header:           { paddingHorizontal: 16, paddingBottom: 0, position: 'relative', overflow: 'hidden' },
  headerBlob:       { position: 'absolute', top: -60, right: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(16,185,129,0.1)' },
  avatarRow:        { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  avatar:           { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  avatarText:       { color: '#fff', fontFamily: Fonts.bold, fontSize: 20 },
  userName:         { color: '#fff', fontFamily: Fonts.bold, fontSize: 17 },
  userEmail:        { color: 'rgba(255,255,255,0.55)', fontFamily: Fonts.regular, fontSize: 12, marginTop: 1 },
  userPhone:        { color: 'rgba(255,255,255,0.45)', fontFamily: Fonts.regular, fontSize: 11, marginTop: 1 },
  cartIcon:         { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  cartBadge:        { position: 'absolute', top: -3, right: -3, backgroundColor: Colors.gold, borderRadius: 8, width: 15, height: 15, alignItems: 'center', justifyContent: 'center' },
  statsRow:         { flexDirection: 'row', marginBottom: 20, borderTopWidth: 0.5, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 16 },
  statItem:         { flex: 1, alignItems: 'center' },
  statVal:          { color: '#fff', fontFamily: Fonts.bold, fontSize: 16 },
  statLabel:        { color: 'rgba(255,255,255,0.45)', fontFamily: Fonts.regular, fontSize: 10, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  tabRow:           { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, padding: 4, marginBottom: 4 },
  tab:              { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  tabActive:        { backgroundColor: '#fff' },
  tabText:          { color: 'rgba(255,255,255,0.55)', fontFamily: Fonts.medium, fontSize: 13 },
  tabTextActive:    { color: Colors.forest, fontFamily: Fonts.bold },
  tabContent:       { padding: 16 },
  infoRow:          { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  infoEmoji:        { fontSize: 22 },
  infoLabel:        { fontFamily: Fonts.medium, fontSize: 11, color: Colors.textDim, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  infoValue:        { fontFamily: Fonts.bold, fontSize: 14, color: Colors.forest },
  sectionTitle:     { fontFamily: Fonts.bold, fontSize: 14, color: Colors.forest, marginTop: 10, marginBottom: 10, letterSpacing: 0.3 },
  linkRow:          { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 8, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)' },
  linkLabel:        { flex: 1, fontFamily: Fonts.medium, fontSize: 14, color: Colors.forest },
  logoutBtn:        { marginTop: 20, backgroundColor: '#fee2e2', borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 0.5, borderColor: '#fca5a5' },
  logoutText:       { color: '#ef4444', fontFamily: Fonts.bold, fontSize: 15 },
  emptyState:       { alignItems: 'center', paddingVertical: 40 },
  emptyTitle:       { fontFamily: Fonts.bold, fontSize: 18, color: Colors.forest, marginBottom: 6 },
  emptySub:         { fontFamily: Fonts.regular, fontSize: 13, color: Colors.textDim },
  orderCard:        { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2 },
  orderHeader:      { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12, paddingBottom: 12, borderBottomWidth: 0.5, borderBottomColor: 'rgba(0,0,0,0.06)' },
  orderNo:          { fontFamily: Fonts.bold, fontSize: 14, color: Colors.forest },
  orderDate:        { fontFamily: Fonts.regular, fontSize: 11, color: Colors.textDim, marginTop: 2 },
  statusBadge:      { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 0.5 },
  statusText:       { fontFamily: Fonts.bold, fontSize: 10 },
  orderItem:        { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  orderItemDot:     { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.sage },
  orderItemName:    { flex: 1, fontFamily: Fonts.regular, fontSize: 12, color: Colors.forest },
  orderItemQty:     { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  orderItemPrice:   { fontFamily: Fonts.bold, fontSize: 12, color: Colors.forest },
  moreItems:        { fontFamily: Fonts.regular, fontSize: 11, color: Colors.textDim, paddingLeft: 13, paddingTop: 4 },
  orderFooter:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 12, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.06)' },
  orderTotalLabel:  { fontFamily: Fonts.medium, fontSize: 12, color: Colors.textDim },
  orderTotal:       { fontFamily: Fonts.displayBold, fontSize: 20, color: Colors.forest },
  addAddrBtn:       { borderRadius: 13, overflow: 'hidden', marginBottom: 16 },
  addAddrGrad:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13 },
  addAddrText:      { color: '#fff', fontFamily: Fonts.bold, fontSize: 14 },
  addrCard:         { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.06)', gap: 10 },
  defaultBadge:     { backgroundColor: Colors.mint, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start', marginBottom: 4 },
  defaultBadgeText: { fontFamily: Fonts.bold, fontSize: 9, color: Colors.sage },
  addrText:         { fontFamily: Fonts.regular, fontSize: 13, color: Colors.forest, lineHeight: 20 },
  modalBg:          { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet:       { backgroundColor: Colors.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalHandle:      { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(0,0,0,0.15)', alignSelf: 'center', marginBottom: 16 },
  modalTitle:       { fontFamily: Fonts.bold, fontSize: 18, color: Colors.forest, marginBottom: 20 },
  addrFieldLabel:   { fontFamily: Fonts.bold, fontSize: 10, color: Colors.sage, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 },
  addrField:        { backgroundColor: '#fff', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, fontFamily: Fonts.regular, fontSize: 14, color: Colors.forest, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
})