import { createContext } from 'react'
import type { RegisterInput, RegisterOrganizerInput, RegistrationResult } from './auth-api'
import type { AuthUser } from './auth-session'

export type AuthContextValue = {
  user: AuthUser | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: RegisterInput) => Promise<RegistrationResult>
  signUpOrganizer: (input: RegisterOrganizerInput) => Promise<RegistrationResult>
  signOut: () => Promise<void>
  updateUser: (user: AuthUser) => void
  syncProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
