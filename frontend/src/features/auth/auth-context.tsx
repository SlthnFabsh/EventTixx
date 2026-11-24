import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { login, logout, register, type RegisterInput } from './auth-api'
import { AuthContext } from './auth-context-value'
import {
  authSessionEvent,
  clearAuthSession,
  getStoredUser,
  persistAuthSession,
  persistAuthUser,
  type AuthUser,
} from './auth-session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser())

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser())
    window.addEventListener(authSessionEvent, syncUser)
    return () => window.removeEventListener(authSessionEvent, syncUser)
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await login({ email, password })
    const authenticatedUser = { ...session.user, permissions: session.permissions }
    persistAuthSession({ ...session, user: authenticatedUser })
    setUser(authenticatedUser)
  }, [])

  const signUp = useCallback(async (input: RegisterInput) => {
    const session = await register(input)
    const authenticatedUser = { ...session.user, permissions: session.permissions }
    persistAuthSession({ ...session, user: authenticatedUser })
    setUser(authenticatedUser)
    return session
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logout()
    } finally {
      clearAuthSession()
      setUser(null)
    }
  }, [])

  const updateUser = useCallback((nextUser: AuthUser) => {
    const updatedUser = {
      ...nextUser,
      permissions: nextUser.permissions ?? user?.permissions,
    }
    persistAuthUser(updatedUser)
    setUser(updatedUser)
  }, [user])

  return (
    <AuthContext.Provider value={{ user, signIn, signUp, signOut, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}
