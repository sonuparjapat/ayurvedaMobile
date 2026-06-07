

import React, { useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  Alert, Dimensions, KeyboardAvoidingView, Platform, ScrollView,
  StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import api from '../../api/axios'
import { useStore } from '../../store'
import { Colors, Fonts } from '../../constants/theme'

type Mode = 'login' | 'register' | 'otp' | 'mobileOtp' | 'forgot' | 'verifySent'

export default function AuthScreen() {
  const insets = useSafeAreaInsets()
  const { setUser, setAuthOpen, setCartData } = useStore()

  const [mode, setMode] = useState<Mode>('login')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [otpTimer, setOtpTimer] = useState(0)
  const [otpSent, setOtpSent] = useState(false)
  const [mobileOtpSent, setMobileOtpSent] = useState(false)

  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [regForm, setRegForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [otpForm, setOtpForm] = useState({ identifier: '', otp: '' })
  const [mobileForm, setMobileForm] = useState({ phone: '', otp: '' })
  const [forgotEmail, setForgotEmail] = useState('')

  useEffect(() => {
    if (otpTimer <= 0) return
    const t = setInterval(() => setOtpTimer((p) => p - 1), 1000)
    return () => clearInterval(t)
  }, [otpTimer])

  // ── Called after any successful login/OTP verification ────────────────────
  // Key points:
  // 1. If backend returns sessionToken in body → store it manually as cookie
  //    (most reliable on RN — bypasses Set-Cookie header stripping)
  // 2. Set user in Zustand
  // 3. Immediately fetch cart so cartCount badge shows correctly everywhere
  // 4. Navigate back
const afterLogin = async (
  user: any,
  responseData?: any
) => {
  try {
    setUser(user)
    setAuthOpen(false)

    const sessionId =
      await AsyncStorage.getItem(
        'guest_session_id'
      )

    if (
      sessionId &&
      user?.role === 3
    ) {
      try {
        await api.post(
          '/cart/merge',
          { sessionId }
        )

        await AsyncStorage.removeItem(
          'guest_session_id'
        )

      } catch (err) {
        console.log(
          'Cart merge failed',
          err
        )
      }
    }

    const cartRes =
      await api.get('/cart')

    const items =
      cartRes.data?.items || []

    setCartData({
      items,
      subtotal:
        cartRes.data?.subtotal || 0,
      totalItems: items.length,
    })

  } catch (err) {
    console.log(err)
  }

  router.back()
}

  const handleLogin = async () => {
    if (!loginForm.email || !loginForm.password) {
      Alert.alert('Required', 'Fill all fields'); return
    }
   
    setLoading(true)
 
    try {
          console.log("HIIIIIIIIIII2")
     const res = await api.post('/users/login', loginForm)
console.log(res,"loggggggggggggggggin")
if (res.data?.token) {
  await AsyncStorage.setItem(
    'auth_token',
    res.data.token
  )
}

await afterLogin(res.data.user, res.data)
    } catch (e: any) {
      console.log(e?.response?.data,"HIIIIIIIIIIIIIIIIIII")
      Alert.alert('Login Failed', e?.response?.data?.message || 'Invalid credentials')
    } finally { setLoading(false) }
  }

  const handleRegister = async () => {
    if (!regForm.name || !regForm.email || !regForm.password) {
      Alert.alert('Required', 'Fill all fields'); return
    }
    setLoading(true)
    try {
      await api.post('/users/register', regForm)
      setMode('verifySent')
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Registration failed')
    } finally { setLoading(false) }
  }

  const sendOtp = async () => {
    if (!otpForm.identifier) { Alert.alert('Required', 'Enter email'); return }
    setLoading(true)
    try {
      await api.post('/users/send-login-otp', { identifier: otpForm.identifier })
      setOtpSent(true); setOtpTimer(30)
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed to send OTP')
    } finally { setLoading(false) }
  }

  const verifyOtp = async () => {
    setLoading(true)
    try {
      const res = await api.post('/users/verify-login-otp', otpForm)
      console.log(res,"resssssssssssssssssssssssssverify")
      await afterLogin(res.data.user, res.data)
      if (res.data?.token) {
  await AsyncStorage.setItem(
    'auth_token',
    res.data.token
  )
}
    } catch (e: any) {
      Alert.alert('Invalid OTP', e?.response?.data?.message || 'Try again')
    } finally { setLoading(false) }
  }

  const sendMobileOtp = async () => {
    if (!mobileForm.phone) { Alert.alert('Required', 'Enter phone'); return }
    setLoading(true)
    try {
      await api.post('/users/send-mobile-otp', { phone: mobileForm.phone })
      setMobileOtpSent(true); setOtpTimer(30)
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed')
    } finally { setLoading(false) }
  }

  const verifyMobileOtp = async () => {
    setLoading(true)
    try {
      const res = await api.post('/users/verify-mobile-otp', mobileForm)
         console.log(res,"resssssssssssssssssssssssssverify")
      await afterLogin(res.data.user, res.data)
    } catch (e: any) {
      Alert.alert('Invalid OTP', e?.response?.data?.message || 'Try again')
    } finally { setLoading(false) }
  }

  const sendForgot = async () => {
    if (!forgotEmail) { Alert.alert('Required', 'Enter email'); return }
    setLoading(true)
    try {
      const res = await api.post('/users/forgot-password', { email: forgotEmail })
         console.log(res,"forgoooooot")
      Alert.alert('Sent!', res.data?.message || 'Reset link sent to your email')
      if (res.data?.token) {
  await AsyncStorage.setItem(
    'auth_token',
    res.data.token
  )
}
      setMode('login')

    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.message || 'Failed')
    } finally { setLoading(false) }
  }

  const TAB_MODES: { key: Mode; label: string; emoji: string }[] = [
    { key: 'login',     label: 'Login',      emoji: '🔑' },
    { key: 'register',  label: 'Register',   emoji: '✨' },
    { key: 'otp',       label: 'Email OTP',  emoji: '📧' },
    { key: 'mobileOtp', label: 'Mobile OTP', emoji: '📱' },
  ]

  return (
    <View style={{ flex: 1, backgroundColor: Colors.cream }}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* Header */}
          <LinearGradient
            colors={['#0a1f14', Colors.forest, '#1a3a2a']}
            style={[ss.header, { paddingTop: insets.top + 10 }]}
          >
            <View style={ss.heroBlob1} />
            <View style={ss.heroBlob2} />

            <TouchableOpacity onPress={() => router.back()} style={ss.closeBtn}>
              <Text style={{ color: '#fff', fontSize: 18 }}>✕</Text>
            </TouchableOpacity>

            <Animated.View entering={FadeIn.delay(100)} style={ss.brandRow}>
              <View style={ss.brandIcon}>
                <Text style={{ fontSize: 22 }}>🌿</Text>
              </View>
              <View>
                <Text style={ss.brandName}>Oroganix</Text>
                <Text style={ss.brandTag}>Pure · Natural · Ayurvedic</Text>
              </View>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(150)} style={{ marginBottom: 20 }}>
              <Text style={ss.heading}>
                {mode === 'login'      && 'Welcome back 👋'}
                {mode === 'register'   && 'Join the journey ✨'}
                {mode === 'otp'        && 'OTP Login 📧'}
                {mode === 'mobileOtp'  && 'Mobile Login 📱'}
                {mode === 'forgot'     && 'Reset Password 🔒'}
                {mode === 'verifySent' && 'Check Inbox 📬'}
              </Text>
              <Text style={ss.subheading}>
                {mode === 'login'      && 'Sign in to your wellness journey'}
                {mode === 'register'   && 'Create your organic account'}
                {mode === 'otp'        && 'Passwordless sign in via email'}
                {mode === 'mobileOtp'  && 'Sign in with your phone number'}
                {mode === 'forgot'     && "We'll send a secure reset link"}
                {mode === 'verifySent' && 'Verification email has been sent'}
              </Text>
            </Animated.View>

            {!['forgot', 'verifySent'].includes(mode) && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingBottom: 4 }}
              >
                {TAB_MODES.map((t) => (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => { setMode(t.key); setOtpSent(false); setMobileOtpSent(false) }}
                    style={[ss.tab, mode === t.key && ss.tabActive]}
                  >
                    <Text style={{ fontSize: 12 }}>{t.emoji}</Text>
                    <Text style={[ss.tabText, mode === t.key && ss.tabTextActive]}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </LinearGradient>

          {/* Form body */}
          <Animated.View
            entering={FadeInDown.delay(200)}
            style={[ss.formBody, { paddingBottom: insets.bottom + 32 }]}
          >

            {/* ── LOGIN ── */}
            {mode === 'login' && (
              <>
                <Field
                  label="Email" placeholder="you@example.com" emoji="📧"
                  value={loginForm.email} keyboardType="email-address"
                  onChangeText={(t: string) => setLoginForm((p) => ({ ...p, email: t }))}
                />
                <Field
                  label="Password" placeholder="Your password" emoji="🔒"
                  value={loginForm.password} secureTextEntry={!showPass}
                  onChangeText={(t: string) => setLoginForm((p) => ({ ...p, password: t }))}
                  rightSlot={
                    <TouchableOpacity onPress={() => setShowPass((s) => !s)}>
                      <Text style={{ fontSize: 14 }}>{showPass ? '🙈' : '👁️'}</Text>
                    </TouchableOpacity>
                  }
                />
                <TouchableOpacity onPress={() => setMode('forgot')} style={{ alignSelf: 'flex-end', marginBottom: 16 }}>
                  <Text style={ss.forgotText}>Forgot password?</Text>
                </TouchableOpacity>
                <PrimaryBtn label={loading ? 'Signing in...' : 'Sign in'} onPress={handleLogin} disabled={loading} />
                <View style={ss.divider}>
                  <View style={ss.dividerLine} />
                  <Text style={ss.dividerText}>or</Text>
                  <View style={ss.dividerLine} />
                </View>
                <SecondaryBtn label="Create new account" onPress={() => setMode('register')} />
                <View style={ss.trustRow}>
                  {['🌿 100% Organic', '✨ Ayurvedic', '🛡️ Lab Tested'].map((b) => (
                    <View key={b} style={ss.trustBadge}>
                      <Text style={ss.trustBadgeText}>{b}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* ── REGISTER ── */}
            {mode === 'register' && (
              <>
                <Field label="Full Name" placeholder="Your full name" emoji="👤"
                  value={regForm.name} onChangeText={(t: string) => setRegForm((p) => ({ ...p, name: t }))} />
                <Field label="Email" placeholder="you@example.com" emoji="📧"
                  value={regForm.email} keyboardType="email-address"
                  onChangeText={(t: string) => setRegForm((p) => ({ ...p, email: t }))} />
                <Field label="Phone" placeholder="+91 98765 43210" emoji="📱"
                  value={regForm.phone} keyboardType="phone-pad"
                  onChangeText={(t: string) => setRegForm((p) => ({ ...p, phone: t }))} />
                <Field label="Password" placeholder="Create a strong password" emoji="🔒"
                  value={regForm.password} secureTextEntry
                  onChangeText={(t: string) => setRegForm((p) => ({ ...p, password: t }))} />
                <PrimaryBtn label={loading ? 'Creating...' : 'Create Account'} onPress={handleRegister} disabled={loading} />
                <SecondaryBtn label="Already have an account? Login" onPress={() => setMode('login')} />
              </>
            )}

            {/* ── EMAIL OTP ── */}
            {mode === 'otp' && (
              <>
                <View style={ss.infoBox}>
                  <Text style={ss.infoBoxText}>💡 Enter your email to receive a one-time code. No password needed.</Text>
                </View>
                <Field label="Email" placeholder="you@example.com" emoji="📧"
                  value={otpForm.identifier} keyboardType="email-address"
                  onChangeText={(t: string) => setOtpForm((p) => ({ ...p, identifier: t }))} />
                {otpSent && (
                  <Field label="OTP Code" placeholder="6-digit code" emoji="🔐"
                    value={otpForm.otp} keyboardType="number-pad"
                    onChangeText={(t: string) => setOtpForm((p) => ({ ...p, otp: t }))} />
                )}
                {!otpSent
                  ? <PrimaryBtn label={loading ? 'Sending...' : 'Send OTP'} onPress={sendOtp} disabled={loading} />
                  : <>
                      <PrimaryBtn label={loading ? 'Verifying...' : 'Verify & Sign In'} onPress={verifyOtp} disabled={loading} />
                      <SecondaryBtn
                        label={otpTimer > 0 ? `Resend in ${otpTimer}s` : 'Resend Code'}
                        onPress={sendOtp} disabled={otpTimer > 0}
                      />
                    </>
                }
              </>
            )}

            {/* ── MOBILE OTP ── */}
            {mode === 'mobileOtp' && (
              <>
                <View style={ss.infoBox}>
                  <Text style={ss.infoBoxText}>📱 Enter your mobile number to receive a one-time SMS code.</Text>
                </View>
                <Field label="Mobile Number" placeholder="+91 98765 43210" emoji="📱"
                  value={mobileForm.phone} keyboardType="phone-pad"
                  onChangeText={(t: string) => setMobileForm((p) => ({ ...p, phone: t }))} />
                {mobileOtpSent && (
                  <Field label="SMS Code" placeholder="6-digit code" emoji="🔐"
                    value={mobileForm.otp} keyboardType="number-pad"
                    onChangeText={(t: string) => setMobileForm((p) => ({ ...p, otp: t }))} />
                )}
                {!mobileOtpSent
                  ? <PrimaryBtn label={loading ? 'Sending...' : 'Send SMS'} onPress={sendMobileOtp} disabled={loading} />
                  : <>
                      <PrimaryBtn label={loading ? 'Verifying...' : 'Verify & Sign In'} onPress={verifyMobileOtp} disabled={loading} />
                      <SecondaryBtn
                        label={otpTimer > 0 ? `Resend in ${otpTimer}s` : 'Resend SMS'}
                        onPress={sendMobileOtp} disabled={otpTimer > 0}
                      />
                    </>
                }
              </>
            )}

            {/* ── FORGOT ── */}
            {mode === 'forgot' && (
              <>
                <View style={ss.infoBox}>
                  <Text style={ss.infoBoxText}>🔒 Enter your account email and we'll send a secure reset link.</Text>
                </View>
                <Field label="Email" placeholder="you@example.com" emoji="📧"
                  value={forgotEmail} keyboardType="email-address"
                  onChangeText={setForgotEmail} />
                <PrimaryBtn label={loading ? 'Sending...' : 'Send Reset Link'} onPress={sendForgot} disabled={loading} />
                <SecondaryBtn label="← Back to Login" onPress={() => setMode('login')} />
              </>
            )}

            {/* ── VERIFY SENT ── */}
            {mode === 'verifySent' && (
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <Text style={{ fontSize: 64, marginBottom: 16 }}>📬</Text>
                <Text style={ss.successTitle}>Check your inbox</Text>
                <Text style={ss.successSub}>
                  We've sent a verification link to your email. Click it to activate your account.
                </Text>
                <PrimaryBtn label="Go to Login" onPress={() => setMode('login')} />
                <SecondaryBtn label="Use different email" onPress={() => setMode('register')} />
              </View>
            )}

          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

function Field({ label, emoji, rightSlot, ...props }: any) {
  return (
    <View style={fs.wrap}>
      <Text style={fs.label}>· {label}</Text>
      <View style={fs.inputRow}>
        <Text style={{ fontSize: 16 }}>{emoji}</Text>
        <TextInput style={fs.input} placeholderTextColor={Colors.textDim} autoCapitalize="none" {...props} />
        {rightSlot}
      </View>
    </View>
  )
}

function PrimaryBtn({ label, onPress, disabled }: any) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={{ marginBottom: 10, borderRadius: 13, overflow: 'hidden' }}>
      <LinearGradient colors={[Colors.forest, Colors.moss]} style={fs.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
        <Text style={fs.primaryText}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  )
}

function SecondaryBtn({ label, onPress, disabled }: any) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={[fs.secondaryBtn, disabled && { opacity: 0.4 }]}>
      <Text style={fs.secondaryText}>{label}</Text>
    </TouchableOpacity>
  )
}

const fs = StyleSheet.create({
  wrap:          { marginBottom: 14 },
  label:         { fontFamily: Fonts.bold, fontSize: 10, color: Colors.sage, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 },
  inputRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#f0f4f0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(26,46,30,0.1)' },
  input:         { flex: 1, fontFamily: Fonts.regular, fontSize: 14, color: Colors.forest },
  primaryBtn:    { paddingVertical: 15, borderRadius: 13, alignItems: 'center' },
  primaryText:   { color: '#fff', fontFamily: Fonts.bold, fontSize: 15 },
  secondaryBtn:  { paddingVertical: 13, borderRadius: 13, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(26,46,30,0.18)', marginBottom: 10 },
  secondaryText: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.forest },
})

const ss = StyleSheet.create({
  header:         { paddingHorizontal: 20, paddingBottom: 24, position: 'relative', overflow: 'hidden' },
  heroBlob1:      { position: 'absolute', top: -60, right: -60, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(16,185,129,0.1)' },
  heroBlob2:      { position: 'absolute', bottom: -40, left: -40, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(201,168,76,0.07)' },
  closeBtn:       { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end', marginBottom: 16 },
  brandRow:       { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  brandIcon:      { width: 44, height: 44, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  brandName:      { color: '#fff', fontFamily: Fonts.bold, fontSize: 16 },
  brandTag:       { color: 'rgba(255,255,255,0.45)', fontFamily: Fonts.regular, fontSize: 10, letterSpacing: 0.5 },
  heading:        { color: '#fff', fontFamily: Fonts.displayBold, fontSize: 28, marginBottom: 4 },
  subheading:     { color: 'rgba(255,255,255,0.5)', fontFamily: Fonts.regular, fontSize: 13 },
  tab:            { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.12)' },
  tabActive:      { backgroundColor: '#fff' },
  tabText:        { color: 'rgba(255,255,255,0.65)', fontFamily: Fonts.medium, fontSize: 12 },
  tabTextActive:  { color: Colors.forest },
  formBody:       { padding: 20 },
  forgotText:     { fontFamily: Fonts.medium, fontSize: 12, color: Colors.sage },
  divider:        { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  dividerLine:    { flex: 1, height: 0.5, backgroundColor: 'rgba(26,46,30,0.15)' },
  dividerText:    { fontFamily: Fonts.regular, fontSize: 12, color: Colors.textDim },
  trustRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  trustBadge:     { backgroundColor: Colors.mint, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 0.5, borderColor: '#bbf7d0' },
  trustBadgeText: { fontFamily: Fonts.medium, fontSize: 10, color: Colors.sage },
  infoBox:        { backgroundColor: Colors.mint, borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 0.5, borderColor: '#bbf7d0' },
  infoBoxText:    { fontFamily: Fonts.regular, fontSize: 13, color: Colors.sage, lineHeight: 19 },
  successTitle:   { fontFamily: Fonts.displayBold, fontSize: 24, color: Colors.forest, marginBottom: 8 },
  successSub:     { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textDim, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
})