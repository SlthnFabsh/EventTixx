import { apiClient, type ApiResponse } from '../../api/client'
import type { AuthSession, AuthUser } from './auth-session'

type LoginInput = {
  email: string
  password: string
}

export type RegisterInput = {
  name: string
  email: string
  phone?: string
  password: string
}

type LoginResult = AuthSession & {
  permissions: string[]
}

export type RegistrationResult = LoginResult & {
  emailVerificationSent: boolean
}

type RefreshResult = {
  accessToken: string
  user: AuthUser
}

export type VerifyEmailResult = {
  emailVerified: boolean
  claimedOrders: number
}

export type ResendVerificationResult = {
  sent: boolean
  attempts: number
}

export const register = async (input: RegisterInput): Promise<RegistrationResult> => {
  const response = await apiClient.post<ApiResponse<RegistrationResult>>('/auth/register', input)
  return response.data.data
}

export const login = async (input: LoginInput): Promise<LoginResult> => {
  const response = await apiClient.post<ApiResponse<LoginResult>>('/auth/login', input)
  return response.data.data
}

export const verifyEmail = async (token: string): Promise<VerifyEmailResult> => {
  const response = await apiClient.post<ApiResponse<VerifyEmailResult>>('/auth/verify-email', { token })
  return response.data.data
}

export const resendVerificationEmail = async (): Promise<ResendVerificationResult> => {
  const response = await apiClient.post<ApiResponse<ResendVerificationResult>>('/auth/resend-verification')
  return response.data.data
}

export const refreshSession = async (): Promise<RefreshResult> => {
  const response = await apiClient.post<ApiResponse<RefreshResult>>('/auth/refresh')
  return response.data.data
}

export const logout = async () => {
  await apiClient.post<ApiResponse<null>>('/auth/logout')
}
