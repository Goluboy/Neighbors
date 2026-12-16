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
  login: (email: string, password: string) => Promise<void>
  register: (email: string, code: string, password: string, name?: string) => Promise<void>
  sendCode: (email: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function profileAsUser(profile: UserProfile): UserPublic {
  return {
    id: profile.id,
    name: profile.name,
    avatar_url: profile.avatar_url ?? null,
    rating: profile.rating,
    reviews_count: profile.reviews_count,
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

  const applyTokens = useCallback((tokens: TokenResponse) => {
    setTokens(tokens.access_token, tokens.refresh_token)
    setUser(tokens.user)
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      if (isMockAuth()) {
        applyTokens(mockLogin(email, password))
        return
      }
      applyTokens(await authApi.login(email, password))
    },
    [applyTokens],
  )

  const register = useCallback(
    async (email: string, code: string, password: string, name?: string) => {
      if (isMockAuth()) {
        applyTokens(mockLogin(email, code))
        return
      }
      applyTokens(await authApi.register(email, code, password, name))
    },
    [applyTokens],
  )

  const sendCode = useCallback(async (email: string) => {
    if (isMockAuth()) {
      return
    }
    await authApi.sendCode(email)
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
      register,
      sendCode,
      logout,
    }),
    [user, isLoading, login, register, sendCode, logout],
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
