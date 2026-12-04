import { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '../services/endpoints'
import { TOKEN_KEY } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY))
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const initialize = async () => {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        const { data } = await authApi.me()
        if (active) setUser(data)
      } catch {
        if (active) {
          localStorage.removeItem(TOKEN_KEY)
          setToken(null)
          setUser(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    initialize()
    return () => {
      active = false
    }
  }, [token])

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null)
      setUser(null)
    }
    window.addEventListener('ponnusamy:unauthorized', handleUnauthorized)
    return () =>
      window.removeEventListener('ponnusamy:unauthorized', handleUnauthorized)
  }, [])

  const acceptSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.access_token)
    setToken(data.access_token)
    setUser(data.user)
    return data.user
  }

  const login = async (email, password) => {
    const { data } = await authApi.login(email, password)
    return acceptSession(data)
  }

  const setup = async (payload) => {
    const { data } = await authApi.setup(payload)
    return acceptSession(data)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        setup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
