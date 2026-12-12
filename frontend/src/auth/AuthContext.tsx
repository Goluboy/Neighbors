import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { authApi, usersApi } from '../api/endpoints'
import type { TokenResponse, UserProfile, UserPublic } from '../api/types'
import { clearTokens, getAccessToken, setTokens } from './storage'
import { MOCK_ACCESS_TOKEN, MOCK_USER, isMockAuth, mockLogin } from './mockAuth'

interface AuthContextValue {
  user: UserPublic | null
  isAuthenticated: boolean
  /** Идёт начальная загрузка профиля по сохранённому токену. */
  isLoading: boolean
  login: (phone: string, code: string) => Promise<void>
  sendCode: (phone: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function profileAsUser(profile: UserProfile): UserPublic {
  return {
    id: profile.id,
    name: profile.name,
    avatar_url: profile.avatar_url,
    rating: profile.rating,
    reviews_count: profile.reviews_count,
    distance_m: null,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // В мок-режиме (VITE_MOCK_AUTH=1) сети нет: сохранённый токен-заглушка
  // означает авторизованность без загрузки профиля.
  const [user, setUser] = useState<UserPublic | null>(() =>
    isMockAuth() && getAccessToken() === MOCK_ACCESS_TOKEN ? MOCK_USER : null,
  )
  const [isLoading, setIsLoading] = useState<boolean>(() => !isMockAuth() && getAccessToken() !== null)

  // При старте: если есть токен — пробуем загрузить профиль.
  useEffect(() => {
    let cancelled = false
    if (isMockAuth() || !getAccessToken()) {
      return
    }
    usersApi.me()
      .then((profile) => {
        if (!cancelled) setUser(profileAsUser(profile))
      })
      .catch(() => {
        // Токен недействителен — request уже очистил токены (401) или сеть недоступна.
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (phone: string, code: string) => {
    if (isMockAuth()) {
      const tokens = mockLogin(phone, code)
      setTokens(tokens.access_token, tokens.refresh_token)
      setUser(tokens.user)
      return
    }
    const tokens: TokenResponse = await authApi.verify(phone, code)
    setTokens(tokens.access_token, tokens.refresh_token)
    setUser(tokens.user)
  }, [])

  const sendCode = useCallback(async (phone: string) => {
    if (isMockAuth()) {
      return
    }
    await authApi.sendCode(phone)
  }, [])

  const logout = useCallback(() => {
    clearTokens()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      login,
      sendCode,
      logout,
    }),
    [user, isLoading, login, sendCode, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth должен вызываться внутри AuthProvider')
  }
  return context
}
