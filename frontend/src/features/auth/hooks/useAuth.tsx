import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, authEvents, getAccessToken, login as apiLogin, logout as apiLogout, request, setAccessToken } from '../../../lib/api'
import type { User } from '../../../lib/types'

interface AuthCtx {
  user: User | null
  loading: boolean
  login: (u: string, p: string) => Promise<User>
  completeLogin: (access: string, user: User) => void
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Silent bootstrap: access token is in memory only, so on every page load we
  // exchange the httpOnly refresh cookie for a fresh access token.
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const data = await request<{ access: string }>('/auth/refresh/', { method: 'POST' }, false)
        setAccessToken(data.access)
        const me = await api.get<User>('/auth/me/')
        if (alive) setUser(me)
      } catch {
        setAccessToken(null)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const onLogout = () => setUser(null)
    authEvents.addEventListener('logout', onLogout)
    return () => authEvents.removeEventListener('logout', onLogout)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const u = await apiLogin(username, password)
    setUser(u)
    return u
  }, [])

  const completeLogin = useCallback((access: string, authenticatedUser: User) => {
    setAccessToken(access)
    setUser(authenticatedUser)
  }, [])

  const logout = useCallback(async () => {
    await apiLogout()
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) return
    const me = await api.get<User>('/auth/me/')
    setUser(me)
  }, [])

  const value = useMemo(() => ({ user, loading, login, completeLogin, logout, refreshUser }), [user, loading, login, completeLogin, logout, refreshUser])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export const canAssign = (u: User | null) => !!u && (u.position === 'leader' || u.position === 'ceo' || !!u.is_superuser)
export const canManageTeams = (u: User | null) => !!u && (u.position === 'ceo' || u.position === 'hr' || !!u.is_superuser)
export const isHigherUp = (u: User | null) => !!u && (u.position === 'leader' || u.position === 'ceo' || u.position === 'hr' || !!u.is_superuser)
