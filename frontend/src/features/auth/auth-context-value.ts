import { createContext } from 'react'
import type { AuthUser } from './auth-session'

export type AuthContextValue = {
  user: AuthUser | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
