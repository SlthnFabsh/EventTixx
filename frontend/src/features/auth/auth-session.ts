export type AuthUser = {
  id: string
  name: string
  email: string
  phone: string | null
  role: string
}

export type AuthSession = {
  accessToken: string
  user: AuthUser
}

const ACCESS_TOKEN_KEY = 'eventtixx.accessToken'
const AUTH_USER_KEY = 'eventtixx.user'
const AUTH_SESSION_EVENT = 'eventtixx:auth-session'

export const getStoredAccessToken = () => sessionStorage.getItem(ACCESS_TOKEN_KEY)

export const getStoredUser = (): AuthUser | null => {
  const rawUser = sessionStorage.getItem(AUTH_USER_KEY)
  if (!rawUser) return null

  try {
    return JSON.parse(rawUser) as AuthUser
  } catch {
    clearAuthSession()
    return null
  }
}

export const persistAuthSession = (session: AuthSession) => {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, session.accessToken)
  sessionStorage.setItem(AUTH_USER_KEY, JSON.stringify(session.user))
  window.dispatchEvent(new Event(AUTH_SESSION_EVENT))
}

export const clearAuthSession = () => {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  sessionStorage.removeItem(AUTH_USER_KEY)
  window.dispatchEvent(new Event(AUTH_SESSION_EVENT))
}

export const authSessionEvent = AUTH_SESSION_EVENT
