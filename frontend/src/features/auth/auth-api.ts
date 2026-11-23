import { apiClient, type ApiResponse } from '../../api/client'
import type { AuthSession, AuthUser } from './auth-session'

type LoginInput = {
  email: string
  password: string
}

type LoginResult = AuthSession & {
  permissions: string[]
}

type RefreshResult = {
  accessToken: string
  user: AuthUser
}

export const login = async (input: LoginInput): Promise<LoginResult> => {
  const response = await apiClient.post<ApiResponse<LoginResult>>('/auth/login', input)
  return response.data.data
}

export const refreshSession = async (): Promise<RefreshResult> => {
  const response = await apiClient.post<ApiResponse<RefreshResult>>('/auth/refresh')
  return response.data.data
}

export const logout = async () => {
  await apiClient.post<ApiResponse<null>>('/auth/logout')
}
