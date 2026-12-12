import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  getAuthProfile,
  login,
  logout,
  register,
  registerOrganizer,
  type RegisterInput,
  type RegisterOrganizerInput,
} from './auth-api'
import { AuthContext } from './auth-context-value'
import {
  authSessionEvent,
  clearAuthSession,
  getStoredAccessToken,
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

  const syncProfile = useCallback(async () => {
    if (!getStoredAccessToken()) return
    const profile = await getAuthProfile()
    const currentUser = getStoredUser()
    const syncedUser: AuthUser = {
      ...(currentUser ?? profile.user),
      permissions: profile.permissions,
      organizer: profile.organizer,
    }
    persistAuthUser(syncedUser)
    setUser(syncedUser)
  }, [])

  useEffect(() => {
    void syncProfile().catch(() => undefined)
  }, [syncProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await login({ email, password })
    const baseUser: AuthUser = {
      ...session.user,
      permissions: session.permissions,
      organizer: null,
    }
    persistAuthSession({ ...session, user: baseUser, organizer: null })
    setUser(baseUser)

    const profile = await getAuthProfile().catch(() => null)
    if (!profile) return

    const authenticatedUser: AuthUser = {
      ...baseUser,
      permissions: profile.permissions,
      organizer: profile.organizer,
    }
    persistAuthSession({ ...session, user: authenticatedUser, organizer: profile.organizer })
    setUser(authenticatedUser)
  }, [])

  const signUp = useCallback(async (input: RegisterInput) => {
    const session = await register(input)
    const authenticatedUser = { ...session.user, permissions: session.permissions, organizer: null }
    persistAuthSession({ ...session, user: authenticatedUser, organizer: null })
    setUser(authenticatedUser)
    return session
  }, [])

  const signUpOrganizer = useCallback(async (input: RegisterOrganizerInput) => {
    const session = await registerOrganizer(input)
    const authenticatedUser = {
      ...session.user,
      permissions: session.permissions,
      organizer: session.organizer ?? null,
    }
    persistAuthSession({ ...session, user: authenticatedUser, organizer: authenticatedUser.organizer })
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
      organizer: nextUser.organizer ?? user?.organizer ?? null,
    }
    persistAuthUser(updatedUser)
    setUser(updatedUser)
  }, [user])

  return (
    <AuthContext.Provider value={{ user, signIn, signUp, signUpOrganizer, signOut, updateUser, syncProfile }}>
      {children}
    </AuthContext.Provider>
  )
}
