import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  completeRegistration,
  getAuthProfile,
  login,
  logout,
  type AuthProfile,
  type CompleteRegistrationInput,
} from './auth-api'
import { AuthContext } from './auth-context-value'
import {
  authSessionEvent,
  clearAuthSession,
  getStoredAccessToken,
  getStoredUser,
  persistAccessToken,
  persistAuthSession,
  persistAuthUser,
  type AuthUser,
} from './auth-session'

const buildSyncedUser = (profile: AuthProfile): AuthUser => {
  const currentUser = getStoredUser()
  return {
    ...(currentUser ?? profile.user),
    permissions: profile.permissions,
    organizer: profile.organizer,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser())

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser())
    window.addEventListener(authSessionEvent, syncUser)
    return () => window.removeEventListener(authSessionEvent, syncUser)
  }, [])

  const syncProfile = useCallback(async () => {
    if (!getStoredAccessToken()) return
    const syncedUser = buildSyncedUser(await getAuthProfile())
    persistAuthUser(syncedUser)
    setUser(syncedUser)
  }, [])

  useEffect(() => {
    if (!getStoredAccessToken()) return
    let active = true
    getAuthProfile()
      .then((profile) => {
        if (!active) return
        const syncedUser = buildSyncedUser(profile)
        persistAuthUser(syncedUser)
        setUser(syncedUser)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await login({ email, password })
    persistAccessToken(session.accessToken)
    const profile = await getAuthProfile().catch(() => null)
    const authenticatedUser: AuthUser = {
      ...session.user,
      permissions: profile?.permissions ?? session.permissions,
      organizer: profile?.organizer ?? null,
    }
    persistAuthSession({ ...session, user: authenticatedUser, organizer: authenticatedUser.organizer ?? null })
    setUser(authenticatedUser)
  }, [])

  const completeSignUp = useCallback(async (input: CompleteRegistrationInput) => {
    const session = await completeRegistration(input)
    const authenticatedUser = { ...session.user, permissions: session.permissions, organizer: null }
    persistAuthSession({ ...session, user: authenticatedUser, organizer: null })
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
    <AuthContext.Provider value={{ user, signIn, completeRegistration: completeSignUp, signOut, updateUser, syncProfile }}>
      {children}
    </AuthContext.Provider>
  )
}
