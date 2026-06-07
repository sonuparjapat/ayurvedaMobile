// src/hooks/useBootstrap.ts
import { useEffect, useState } from 'react'
import api from '../api/axios'
import { useStore } from '../store'
import { getGuestSession } from '../utils/guestSession'
export function useBootstrap() {
  const { setUser, setCategories, setCompanyData, setBootstrapped } = useStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => { run() }, [])

  const run = async () => {
    try {
await getGuestSession()

      const [userRes, catRes, companyRes] = await Promise.allSettled([
        api.get('/users/me'),
        api.get('/shop/categories/public'),
        api.get('/company'),
      ])

      if (userRes.status === 'fulfilled') {
  const u = userRes.value.data?.user

  setUser(u || null)

  await fetchCart()
} else {
        setUser(null)
      }

      if (catRes.status === 'fulfilled') {
        const rows =
          catRes.value.data?.data?.rows ||
          catRes.value.data?.rows ||
          catRes.value.data?.data ||
          []
        setCategories(Array.isArray(rows) ? rows : [])
      }

      if (companyRes.status === 'fulfilled') {
        setCompanyData(companyRes.value.data?.data || [])
      }
    } catch (e) {
      console.log('[Bootstrap error]', e)
    } finally {
      setLoading(false)
      setBootstrapped(true)
    }
  }

  const fetchCart = async () => {
    try {
      const res = await api.get('/cart')
      const items = res.data?.items || []
      useStore.getState().setCartData({
        items,
        subtotal: res.data?.subtotal || 0,
        totalItems: items.length,
      })
    } catch (e) {
      console.log('[Bootstrap cart error]', e)
    }
  }

  return { loading }
}