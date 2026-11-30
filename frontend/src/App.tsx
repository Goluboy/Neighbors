import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { setUnauthorizedHandler } from './api/client'
import { useAuth } from './auth/AuthContext'
import Layout from './components/Layout/Layout'
import CatalogPage from './pages/catalog/CatalogPage'
import ChatsPage from './pages/chats/ChatsPage'
import ChatPage from './pages/chats/ChatPage'
import ItemDetailPage from './pages/item/ItemDetailPage'
import LoginPage from './pages/auth/LoginPage'
import MyItemsPage from './pages/my-items/MyItemsPage'
import NewItemPage from './pages/item/NewItemPage'
import ProfilePage from './pages/profile/ProfilePage'
import VerifyPage from './pages/auth/VerifyPage'

/** Защищённый маршрут: неавторизованных отправляет на /login. */
export function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return <p role="status">Loading…</p>
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <Outlet />
}

/**
 * Мост между api-клиентом и роутером: при 401 клиент очищает токены,
 * здесь дополнительно сбрасываем пользователя и переходим на /login.
 */
function UnauthorizedBridge() {
  const navigate = useNavigate()
  const { logout } = useAuth()

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout()
      navigate('/login', { replace: true })
    })
    return () => setUnauthorizedHandler(undefined)
  }, [logout, navigate])

  return null
}

/** Маршруты приложения. Без обёртки в роутер — чтобы тесты могли использовать MemoryRouter. */
export function AppRoutes() {
  return (
    <Routes>
      {/* Публичные маршруты — без хедера Layout. */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/verify" element={<VerifyPage />} />

      {/* Защищённые маршруты — внутри Layout (хедер + контент). */}
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/items/new" element={<NewItemPage />} />
          <Route path="/items/:id" element={<ItemDetailPage />} />
          <Route path="/chats" element={<ChatsPage />} />
          <Route path="/chats/:bookingId" element={<ChatPage />} />
          <Route path="/my-items" element={<MyItemsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/catalog" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}

/** Точка входа приложения: роутер + мост 401 + маршруты. */
export default function App() {
  return (
    <BrowserRouter>
      <UnauthorizedBridge />
      <AppRoutes />
    </BrowserRouter>
  )
}
