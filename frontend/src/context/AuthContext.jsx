import React, { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '@/services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('spareiq_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState(() => localStorage.getItem('spareiq_token'))
  const [loading, setLoading] = useState(Boolean(token))

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    authApi
      .me()
      .then((u) => {
        setUser(u)
        localStorage.setItem('spareiq_user', JSON.stringify(u))
      })
      .catch(() => {
        logout()
      })
      .finally(() => setLoading(false))
  }, [token])

  const login = async (credentials) => {
    const res = await authApi.login(credentials)
    localStorage.setItem('spareiq_token', res.token)
    localStorage.setItem('spareiq_user', JSON.stringify(res.user))
    setToken(res.token)
    setUser(res.user)
    return res
  }

  const register = async (payload) => {
    const res = await authApi.register(payload)
    localStorage.setItem('spareiq_token', res.token)
    localStorage.setItem('spareiq_user', JSON.stringify(res.user))
    setToken(res.token)
    setUser(res.user)
    return res
  }

  const logout = () => {
    localStorage.removeItem('spareiq_token')
    localStorage.removeItem('spareiq_user')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, isAuthenticated: Boolean(token && user), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
