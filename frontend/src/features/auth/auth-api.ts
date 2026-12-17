import { apiClient, type ApiResponse } from '../../api/client'
import type { AuthSession, AuthUser, OrganizerSummary } from './auth-session'

type LoginInput = {
  email: string
  password: string
}

export type CompleteRegistrationInput = {
  registrationToken: string
  accountType: 'CUSTOMER' | 'EVENT_ORGANIZER'
  name: string
  phone?: string
  password: string
}

export type RequestOtpResult = {
  sent: boolean
  expiresInSeconds: number
  resendCooldownSeconds: number
}

export type VerifyOtpResult = {
  registrationToken: string
  expiresInSeconds: number
}

export type ApplyOrganizerInput = {
  name: string
  phone?: string
  acceptedTerms: true
}

export type ApplyOrganizerResult = {
  organizer: {
    id: string
    name: string
    slug: string
    status: 'PENDING' | 'VERIFIED' | 'SUSPENDED'
  }
  emailSent: boolean
}

type LoginResult = AuthSession & {
  permissions: string[]
}

export type RegistrationResult = LoginResult

export type AuthProfile = {
  user: AuthUser
  permissions: string[]
  organizer: OrganizerSummary | null
}

type RefreshResult = {
  accessToken: string
  user: AuthUser
  permissions: string[]
}

export type VerifyEmailResult = {
  emailVerified: boolean
  claimedOrders: number
}

export type ResendVerificationResult = {
  sent: boolean
  attempts: number
}

export type AccountProfile = AuthUser & {
  status: string
  pointBalance: number
  emailVerifiedAt: string | null
  createdAt: string
}

export type UpdateAccountInput = {
  name?: string
  phone?: string | null
  oldPassword?: string
  newPassword?: string
}

export const requestRegistrationOtp = async (email: string): Promise<RequestOtpResult> => {
  const response = await apiClient.post<ApiResponse<RequestOtpResult>>('/auth/register/request-otp', { email })
  return response.data.data
}

export const verifyRegistrationOtp = async (email: string, code: string): Promise<VerifyOtpResult> => {
  const response = await apiClient.post<ApiResponse<VerifyOtpResult>>('/auth/register/verify-otp', { email, code })
  return response.data.data
}

export const completeRegistration = async (input: CompleteRegistrationInput): Promise<RegistrationResult> => {
  const response = await apiClient.post<ApiResponse<RegistrationResult>>('/auth/register/complete', input)
  return response.data.data
}

export const applyOrganizer = async (input: ApplyOrganizerInput): Promise<ApplyOrganizerResult> => {
  const response = await apiClient.post<ApiResponse<ApplyOrganizerResult>>('/organizers/apply', input)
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

export const getAuthProfile = async (): Promise<AuthProfile> => {
  const response = await apiClient.get<ApiResponse<AuthProfile>>('/auth/me')
  return response.data.data
}

export const getAccountProfile = async (): Promise<AccountProfile> => {
  const response = await apiClient.get<ApiResponse<{ user: AccountProfile }>>('/auth/me')
  return response.data.data.user
}

export const updateAccountProfile = async (input: UpdateAccountInput): Promise<AuthUser> => {
  const response = await apiClient.patch<ApiResponse<AuthUser>>('/auth/me', input)
  return response.data.data
}

export const refreshSession = async (): Promise<RefreshResult> => {
  const response = await apiClient.post<ApiResponse<RefreshResult>>('/auth/refresh')
  return response.data.data
}

export const logout = async () => {
  await apiClient.post<ApiResponse<null>>('/auth/logout')
}
